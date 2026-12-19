import {
  EditorSuggest,
  type EditorSuggestContext,
  type EditorSuggestTriggerInfo,
  type EditorPosition,
  type Editor,
  type TFile,
  setIcon,
} from "obsidian";
import type { EditorView } from "@codemirror/view";
import type LineActionsPlugin from "./main";
import { runCommand } from "./actions";
import { buildSlashItems, type SlashItem } from "./slashCommands";
import { t } from "./i18n";

/**
 * Slash 命令菜单。
 *
 * 采用 Obsidian 原生 EditorSuggest API（与核心斜杠命令同一机制）：
 * - 浮层定位、键盘导航（↑↓/Enter/Esc）、搜索框全部由 Obsidian 接管，
 *   因此不会出现自绘 fixed 浮层的"菜单跳到左上角"问题；
 * - `/关键词` 由 Obsidian 作为 suggest 查询文本管理，用户输入的关键词
 *   进入原生搜索框而非触发额外的文档写入；选中时由我们删除 `/关键词` 并执行。
 */
export class LineActionsSlashSuggest extends EditorSuggest<SlashItem> {
  private plugin: LineActionsPlugin;

  constructor(plugin: LineActionsPlugin) {
    super(plugin.app);
    this.plugin = plugin;
    this.limit = 50;
    this.refreshInstructions();
  }

  /** 底部按键提示跟随当前界面语言（语言切换后由插件调用刷新） */
  refreshInstructions(): void {
    this.setInstructions([
      { command: "↑↓", purpose: t("slashHintSelect") },
      { command: "↵", purpose: t("slashHintExecute") },
      { command: "esc", purpose: t("slashHintClose") },
    ]);
  }

  /** 从光标前的 token 解析斜杠查询；返回 null 表示不触发。 */
  onTrigger(
    cursor: EditorPosition,
    editor: Editor,
    _file: TFile | null,
  ): EditorSuggestTriggerInfo | null {
    const settings = this.plugin.settings;
    if (!settings.slashEnabled) return null;

    const line = editor.getLine(cursor.line);
    const before = line.slice(0, cursor.ch);

    // 取光标前最后一个「非空白 token」，斜杠必须是它的首字符。
    const tokenMatch = before.match(/(?:^|\s)(\S*)$/u);
    const token = tokenMatch?.[1];
    if (!token) return null;
    if (!token.startsWith("/")) return null;
    // token 里再次出现斜杠则不当作查询，避免误触（如 URL、路径）。
    if (token.slice(1).includes("/")) return null;

    const tokenStart = before.length - token.length;
    // "仅行首触发"：斜杠之前（含缩进）必须只有空白。
    if (settings.slashLineStartOnly && before.slice(0, tokenStart).trim().length > 0) {
      return null;
    }

    return {
      start: { line: cursor.line, ch: tokenStart },
      end: { line: cursor.line, ch: cursor.ch },
      query: token.slice(1),
    };
  }

  getSuggestions(context: EditorSuggestContext): SlashItem[] {
    return buildSlashItems(
      this.plugin.app,
      this.plugin.settings,
      context.query || "",
    ).slice(0, this.limit);
  }

  renderSuggestion(item: SlashItem, el: HTMLElement): void {
    // 给 Obsidian 的 suggest 容器打标记，便于主题片段限定样式。
    el.closest(".suggestion-container")?.classList.add("la-slash-suggestion-container");
    const row = el.createDiv({ cls: "line-actions-slash-item" });

    // 分组标签：直接画在项内（EditorSuggest 会复用 DOM，不能依赖相邻项状态）。
    if (item.section !== "all") {
      row.createSpan({
        cls: "line-actions-slash-group",
        text: item.section === "pinned" ? t("slashPinnedLabel") : t("slashRecentLabel"),
      });
    }

    const icon = row.createSpan({ cls: "line-actions-slash-icon" });
    setIcon(icon, item.command.icon || "terminal");
    row.createSpan({ cls: "line-actions-slash-title", text: item.command.title });
    if (this.plugin.settings.slashShowCategory) {
      row.createSpan({ cls: "line-actions-slash-cat", text: item.categoryLabel });
    }
    if (item.hotkey) {
      row.createSpan({ cls: "line-actions-slash-hotkey", text: item.hotkey });
    }

    // 图钉：菜单内直接收藏/取消，不执行命令。mousedown 拦截，避免触发选中。
    if (this.plugin.settings.pinEnabled) {
      const pin = row.createSpan({ cls: "line-actions-slash-pin" });
      let pinned = this.plugin.settings.pinnedCommandIds.includes(item.key);
      const paintPin = () => {
        setIcon(pin, pinned ? "pin-off" : "pin");
        pin.classList.toggle("is-pinned", pinned);
        pin.setAttribute("aria-label", pinned ? t("slashUnpinAction") : t("slashPinAction"));
      };
      paintPin();
      pin.addEventListener("mousedown", (e) => {
        e.preventDefault();
        e.stopPropagation();
      });
      pin.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        const ids = this.plugin.settings.pinnedCommandIds;
        pinned = !ids.includes(item.key);
        this.plugin.settings.pinnedCommandIds = pinned
          ? [...ids, item.key]
          : ids.filter((k) => k !== item.key);
        void this.plugin.saveSettings();
        // 立即重绘图标/颜色/提示，避免「点了没反应」的错觉
        paintPin();
      });
    }
  }

  selectSuggestion(item: SlashItem, _evt: MouseEvent | KeyboardEvent): void {
    const ctx = this.context;
    if (!ctx) return;
    const editor = ctx.editor;

    // 主动关闭浮层：原生 EditorSuggest 依赖"选中返回后再 close"，但下方删除 token
    // 与执行命令都会产生 CM 事务，与该自动关闭存在时序竞争——标题等 builtin 命令
    // 的整行替换+选区映射事务更重，浮层会遗留在屏幕上遮挡后续输入。
    // close() 会清空 this.context，故上面的 ctx/editor 引用须先抓取；commit 关闭后
    // Obsidian 随后的自动 close 是幂等的，不会重复出问题。
    this.close();

    // 删除触发文本 `/关键词`，并把光标放回斜杠起点。
    editor.replaceRange("", ctx.start, ctx.end);
    editor.setCursor(ctx.start);

    // 拿到底层 CM6 view，复用统一执行入口（含"成功才记"）。
    const cm = (editor as unknown as { cm?: EditorView }).cm;
    if (!cm) {
      editor.focus();
      return;
    }
    const from = editor.posToOffset(ctx.start);
    runCommand(this.plugin.app, cm, from, item.command, this.plugin);
    cm.focus();
  }
}

/** 保留导出以兼容 main.ts 的 onunload；EditorSuggest 无常驻 DOM 状态。 */
export function closeSlashMenu(): void {
  // no-op
}

/** 供其它模块避让；EditorSuggest 由 Obsidian 管理生命周期。 */
export function isSlashMenuOpen(): boolean {
  return false;
}
