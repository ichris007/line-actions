import { type App, type Editor, MarkdownView, type Menu } from "obsidian";
import { EditLinkModal } from "./editLinkModal";
import { t } from "./i18n";
import type LineActionsPlugin from "./main";
import type { ParsedLink } from "./quickInputs";

/** 单行匹配：整段选区恰好是一条链接/图片 */
const LINK_RE =
  /^(!?)\[((?:\\.|[^\]\n])*)\]\(((?:\\.|[^\s()\\]|\([^()\s]*\))+)(?:\s+["']([^"'\n]*)["'])?\)$/;
/** 全局扫描：从任意文字中找出链接（全选一行、光标落在链接内时用） */
const LINK_SCAN_RE =
  /(!?)\[((?:\\.|[^\]\n])*)\]\(((?:\\.|[^\s()\\]|\([^()\s]*\))+)(?:\s+["']([^"'\n]*)["'])?\)/g;

/** 解析时去掉反斜杠转义，提交时由 quickInputs 统一重新转义 */
function unescapeMarkdown(value: string): string {
  return value.replace(/\\([\\()[\]])/g, "$1");
}

/** 把一条匹配文本解析为链接（失败返回 null） */
function parseOne(raw: string): ParsedLink | null {
  const match = LINK_RE.exec(raw);
  if (!match) return null;
  const bang = match[1] ?? "";
  const rawText = match[2];
  const rawUrl = match[3];
  const rawTitle = match[4];
  if (rawText === undefined || rawUrl === undefined) return null;

  let text = unescapeMarkdown(rawText);
  let size: string | undefined;
  const sized = /^(.*)\|(\d+(?:x\d+)?)$/i.exec(text);
  if (sized?.[1] !== undefined && sized[2] !== undefined) {
    text = sized[1];
    size = sized[2];
  }
  return {
    embed: bang === "!",
    text,
    url: unescapeMarkdown(rawUrl),
    ...(rawTitle ? { title: unescapeMarkdown(rawTitle) } : {}),
    ...(size ? { size } : {}),
  };
}

/** 选区恰好是一条完整 Markdown 链接/图片时返回解析结果（导出供其它模块用） */
export function parseMarkdownLink(selection: string): ParsedLink | null {
  return parseOne(selection);
}

/** 一条链接及其在文档中的绝对位置 */
interface LinkTarget {
  link: ParsedLink;
  from: number;
  to: number;
}

/** 在编辑器中定位要编辑的链接：整段选区恰好是链接，或无选区且光标落在链接内 */
function findLinkTarget(editor: Editor): LinkTarget | null {
  const selection = editor.getSelection();
  const fromPos = editor.getCursor("from");
  const toPos = editor.getCursor("to");
  const from = editor.posToOffset(fromPos);
  const to = editor.posToOffset(toPos);

  if (selection) {
    // 仅当整段选区恰好是一条链接时才处理。选区内含多条链接时不猜「第一条」，
    // 避免与 url-menu 重复添加菜单项。
    const whole = parseOne(selection);
    return whole ? { link: whole, from, to } : null;
  }

  // 无选区：扫描光标所在行，找出光标落在其中的链接
  const lineText = editor.getLine(fromPos.line);
  const lineFrom = editor.posToOffset({ line: fromPos.line, ch: 0 });
  LINK_SCAN_RE.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = LINK_SCAN_RE.exec(lineText)) !== null) {
    const start = match.index;
    const end = start + match[0].length;
    if (fromPos.ch >= start && fromPos.ch <= end) {
      const link = parseOne(match[0]);
      if (link) return { link, from: lineFrom + start, to: lineFrom + end };
    }
  }
  return null;
}

/** 把「找到链接 → 打开 Modal」抽出来，editor-menu 与 url-menu 共用 */
function addEditLinkItem(menu: Menu, app: App, editor: Editor, target: LinkTarget): void {
  menu.addItem((item) => {
    item.setTitle(t("menuEditLink")).setIcon("link").onClick(() => {
      new EditLinkModal(app, editor, target.from, target.to, target.link).open();
    });
  });
}

/** 编辑器右键：选区恰好是链接、或光标在链接内 → 加「编辑链接」菜单项 */
function registerEditorMenu(plugin: LineActionsPlugin): void {
  plugin.registerEvent(
    plugin.app.workspace.on("editor-menu", (menu: Menu, editor: Editor) => {
      const target = findLinkTarget(editor);
      if (!target) return;
      addEditLinkItem(menu, plugin.app, editor, target);
    }),
  );
}

/**
 * 外部链接右键（阅读视图/实时预览中渲染出的链接）：Obsidian 触发 url-menu。
 * 用回调给出的 url 在当前笔记源码里定位同一条链接，再交给同一个 Modal 编辑。
 */
function registerUrlMenu(plugin: LineActionsPlugin): void {
  plugin.registerEvent(
    plugin.app.workspace.on("url-menu", (menu: Menu, url: string) => {
      const view = plugin.app.workspace.getActiveViewOfType(MarkdownView);
      const editor = view?.editor;
      if (!editor || !url) return;
      const content = editor.getValue();
      LINK_SCAN_RE.lastIndex = 0;
      let match: RegExpExecArray | null;
      while ((match = LINK_SCAN_RE.exec(content)) !== null) {
        const link = parseOne(match[0]);
        if (!link) continue;
        // 精确匹配或仅差一个末尾斜杠/URL 编码，避免误伤相似地址
        const normalize = (value: string): string => {
          try {
            return decodeURIComponent(value.trim().replace(/\/$/, ""));
          } catch {
            return value.trim().replace(/\/$/, "");
          }
        };
        if (normalize(link.url) !== normalize(url)) continue;
        addEditLinkItem(menu, plugin.app, editor, {
          link,
          from: match.index,
          to: match.index + match[0].length,
        });
        break;
      }
    }),
  );
}

export function registerEditorContextMenu(plugin: LineActionsPlugin): void {
  registerEditorMenu(plugin);
  registerUrlMenu(plugin);
}
