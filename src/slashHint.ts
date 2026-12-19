import {
  Decoration,
  ViewPlugin,
  WidgetType,
  type DecorationSet,
  type EditorView,
  type ViewUpdate,
} from "@codemirror/view";
import type LineActionsPlugin from "./main";
import { t } from "./i18n";

/**
 * 空行行首的 Slash 提示（灰色 ghost text）。
 *
 * 仅当同时满足以下条件时显示（其余情况一律不渲染，避免干扰正常编辑）：
 * - Slash 菜单与提示开关都开启；
 * - 当前编辑器持有焦点（分栏里未聚焦的编辑器不显示，避免多处同时出现）；
 * - 主选区折叠，且光标正好位于行首；
 * - 该行没有任何文字（空行或仅空白）——有内容的行若在行首叠字会遮住正文。
 *
 * 提示位于光标右侧（side: 1），输入任意字符后该行不再为空，装饰随之消失。
 */
class SlashHintWidget extends WidgetType {
  constructor(readonly text: string) {
    super();
  }

  eq(other: SlashHintWidget): boolean {
    return other.text === this.text;
  }

  toDOM(): HTMLElement {
    const span = createEl("span");
    span.className = "line-actions-slash-ghost-hint";
    span.textContent = this.text;
    span.setAttribute("aria-hidden", "true");
    return span;
  }

  ignoreEvent(): boolean {
    return true;
  }
}

function buildSlashHint(view: EditorView, plugin: LineActionsPlugin): DecorationSet {
  const settings = plugin.settings;
  if (!settings.slashEnabled || !settings.slashHintEnabled) return Decoration.none;
  if (!view.hasFocus) return Decoration.none;

  const range = view.state.selection.main;
  if (!range.empty) return Decoration.none;

  const line = view.state.doc.lineAt(range.head);
  if (range.head !== line.from || line.text.trim().length > 0) return Decoration.none;

  return Decoration.set([
    Decoration.widget({
      widget: new SlashHintWidget(t("slashHintText")),
      side: 1,
    }).range(line.from),
  ]);
}

export function createSlashHintExtension(plugin: LineActionsPlugin) {
  return ViewPlugin.fromClass(
    class {
      decorations: DecorationSet;

      constructor(view: EditorView) {
        this.decorations = buildSlashHint(view, plugin);
      }

      update(update: ViewUpdate): void {
        // 每次 update 无条件重算：本装饰只依赖光标所在的一行，
        // 开销可忽略，同时让「空事务刷新」（见下）也能生效。
        this.decorations = buildSlashHint(update.view, plugin);
      }
    },
    { decorations: (value) => value.decorations },
  );
}

/** 设置开关或界面语言变化后，主动通知已打开的笔记编辑器重算提示 */
export function refreshSlashHint(plugin: LineActionsPlugin): void {
  for (const leaf of plugin.app.workspace.getLeavesOfType("markdown")) {
    const view = leaf.view as unknown as { editor?: { cm?: EditorView } } | null;
    view?.editor?.cm?.dispatch({});
  }
}
