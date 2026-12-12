import type { EditorView } from "@codemirror/view";
import { Notice } from "obsidian";
import type { App } from "obsidian";
import { t } from "./i18n";
import type { BuiltinActionId, CustomCommand } from "./settings";

type Runner = (view: EditorView, from: number) => void;

const PREFIX_RE = /^(#{1,6}\s+|>\s?|[-*+]\s+(\[[ xX]\]\s+)?|\d+\.\s+)/;

function splitLine(text: string): { indent: string; body: string } {
  const indent = text.match(/^\s*/)?.[0] ?? "";
  const body = text.slice(indent.length).replace(PREFIX_RE, "");
  return { indent, body };
}

function replaceLine(view: EditorView, from: number, insert: string): void {
  const line = view.state.doc.lineAt(from);
  if (line.text === insert) return;
  view.dispatch({ changes: { from: line.from, to: line.to, insert } });
}

function withPrefix(view: EditorView, from: number, prefix: string): void {
  const line = view.state.doc.lineAt(from);
  const { indent, body } = splitLine(line.text);
  replaceLine(view, from, indent + prefix + body);
}

/** 自定义"设前缀"：与内置转换不同，不剥离正文原有标记，仅在最前插入前缀 */
function setCustomPrefix(view: EditorView, from: number, prefix: string): void {
  const line = view.state.doc.lineAt(from);
  const indent = line.text.match(/^\s*/)?.[0] ?? "";
  const rest = line.text.slice(indent.length);
  replaceLine(view, from, indent + prefix + rest);
}

/**
 * 自定义"插入文本"：在编辑器当前光标处插入任意文本，支持多行。
 * 多行时，除首行外的每一行继承光标所在行的缩进；插入后光标落在文本末尾。
 * 光标位置取 CodeMirror 的真实选区（selection.main.head），
 * 从 gutter/浮层触发时选区仍保留在用户放置光标处，不受悬停行影响。
 */
function insertTextAtCursor(view: EditorView, text: string): void {
  const pos = view.state.selection.main.head;
  const line = view.state.doc.lineAt(pos);
  const indent = line.text.match(/^\s*/)?.[0] ?? "";
  const normalized = text.replace(/\n/g, "\n" + indent);
  view.dispatch({
    changes: { from: pos, insert: normalized },
    selection: { anchor: pos + normalized.length },
  });
}

/**
 * 自定义"插入文本"——行首模式：gutter 悬停行的行首（缩进之后）插入文本。
 * 多行时每一行继承该行缩进；插入后光标落在文本末尾。
 */
function insertTextAtLineStart(view: EditorView, from: number, text: string): void {
  const line = view.state.doc.lineAt(from);
  const indent = line.text.match(/^\s*/)?.[0] ?? "";
  const pos = line.from + indent.length;
  const normalized = text.replace(/\n/g, "\n" + indent);
  view.dispatch({
    changes: { from: pos, insert: normalized },
    selection: { anchor: pos + normalized.length },
  });
}

/** 自定义"插入代码块"：在当前行下方插入一个 fenced 代码块，不破坏当前行内容 */
function insertCodeBlock(view: EditorView, from: number, code: string, lang?: string): void {
  const line = view.state.doc.lineAt(from);
  const indent = line.text.match(/^\s*/)?.[0] ?? "";
  const info = (lang ?? "").trim();
  const header = "```" + info;
  // 去掉代码首尾的整行空行，保留内部空行与缩进结构
  const body = code.replace(/^\n+/, "").replace(/\n+$/, "");
  const block = `\n${indent}${header}\n${body}\n${indent}\`\`\``;
  view.dispatch({ changes: { from: line.to, insert: block } });
}

function toggleInlineCode(view: EditorView, from: number): void {
  const line = view.state.doc.lineAt(from);
  const { indent, body } = splitLine(line.text);
  const converted =
    body.startsWith("`") && body.endsWith("`") ? body.slice(1, -1) : "`" + body + "`";
  replaceLine(view, from, indent + converted);
}

function shiftIndent(view: EditorView, from: number, amount: number): void {
  const line = view.state.doc.lineAt(from);
  let insert: string;
  if (amount > 0) {
    insert = "\t" + line.text;
  } else {
    insert = line.text.replace(/^\t/, "").replace(/^ {1,4}/, "");
  }
  replaceLine(view, from, insert);
}

function swapLine(view: EditorView, from: number, direction: -1 | 1): void {
  const line = view.state.doc.lineAt(from);
  const target = line.number + direction;
  if (target < 1 || target > view.state.doc.lines) return;
  const other = view.state.doc.line(target);
  const first = direction > 0 ? line : other;
  const second = direction > 0 ? other : line;
  view.dispatch({
    changes: [
      { from: first.from, to: first.to, insert: second.text },
      { from: second.from, to: second.to, insert: first.text },
    ],
  });
}

function deleteLine(view: EditorView, from: number): void {
  const line = view.state.doc.lineAt(from);
  const isLastLine = line.number === view.state.doc.lines;
  const start = isLastLine && line.number > 1 ? line.from - 1 : line.from;
  const to = Math.min(line.to + 1, view.state.doc.length);
  view.dispatch({ changes: { from: start, to, insert: "" } });
}

async function writeClipboard(text: string): Promise<void> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return;
    }
  } catch {
    // Fall through to the textarea approach below.
  }
  try {
    const area = document.createElement("textarea");
    area.value = text;
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    document.execCommand("copy");
    area.remove();
  } catch (error) {
    new Notice(t("noticeCopyFail", String(error)));
  }
}

function copyLine(view: EditorView, from: number, thenDelete: boolean): void {
  const text = view.state.doc.lineAt(from).text;
  void writeClipboard(text).then(() => {
    if (thenDelete) deleteLine(view, from);
  });
}

/**
 * 行内插入类 Obsidian 命令：这些命令在"光标处"插入字符/标记，
 * 执行时应保留用户当前光标位置，不把光标移到 gutter 悬停行。
 * 块级插入（代码块/标注块/表格/数学块/分割线）不在此列，保持悬停行规则。
 */
const CURSOR_INSERT_COMMANDS = new Set<string>([
  "insert-current-date",
  "insert-current-time",
  "editor:insert-wikilink",
  "editor:insert-embed",
  "editor:insert-link",
  "editor:insert-tag",
  // 附件/图片选择后插入到当前光标处，不跳到悬停行
  "editor:attach-file",
]);

/** 内置动作执行器表（value = ActionId） */
/** 生成本地日期 YYYY-MM-DD（与 Obsidian 默认插入格式一致） */
function currentDateText(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/** 生成本地时间 HH:mm */
function currentTimeText(): string {
  const d = new Date();
  const h = String(d.getHours()).padStart(2, "0");
  const min = String(d.getMinutes()).padStart(2, "0");
  return `${h}:${min}`;
}

/**
 * 把目标编辑器设为 Obsidian 的活动编辑器并聚焦。
 * executeCommandById 依赖 workspace.activeEditor 做 editorCheckCallback 检查，
 * 从 gutter/浮层触发时焦点在按钮上，不先把编辑器激活会导致命令检查失败返回 false。
 */
function activateViewEditor(app: App, view: EditorView): void {
  findViewEditor(app, view);
  view.focus();
}

/**
 * 找到 CodeMirror view 对应的 Obsidian Editor 实例（公开 API）。
 * 拿到后可直接调用 editor.exec("toggleFold") 等公开命令，绕开
 * executeCommandById 的活动编辑器检查（该检查从浮层触发时常失败）。
 */
function findViewEditor(app: App, view: EditorView): { exec?: (cmd: "toggleFold") => void } | null {
  const ws = app.workspace as unknown as {
    getLeavesOfType?: (type: string) => {
      view?: {
        editor?: { cm?: EditorView; exec?: (cmd: "toggleFold") => void };
      };
    }[];
    setActiveLeaf?: (leaf: unknown, options?: { focus?: boolean }) => void;
  };
  try {
    const leaves = ws.getLeavesOfType?.("markdown") ?? [];
    for (const leaf of leaves) {
      if (leaf?.view?.editor?.cm === view) {
        ws.setActiveLeaf?.(leaf, { focus: true });
        return leaf.view.editor ?? null;
      }
    }
  } catch {
    // 内部 API 不可用时退化为 null，交给调用方兜底
  }
  return null;
}

/**
 * 折叠/展开悬停行：优先用 Obsidian 公开 Editor.exec("toggleFold")。
 * 先把光标移到目标行，再执行折叠；拿不到 Editor 实例时返回 false，由调用方用
 * executeCommandById 兜底。这样既绕开了活动编辑器检查，也作用在正确的行上。
 */
function toggleFoldAtLine(app: App, view: EditorView, from: number): boolean {
  const editor = findViewEditor(app, view);
  if (!editor?.exec) return false;
  try {
    // Obsidian Editor 用 {line, ch}，行号 0 起；CM 的 line.number 从 1 起
    const line = view.state.doc.lineAt(from).number - 1;
    const withCursor = editor as { exec: (cmd: "toggleFold") => void; setCursor?: (p: { line: number; ch: number }) => void };
    withCursor.setCursor?.({ line, ch: 0 });
    editor.exec("toggleFold");
    view.focus();
    return true;
  } catch {
    return false;
  }
}

export const BUILTIN_RUNNERS: Record<BuiltinActionId, Runner> = {
  text: (v, f) => withPrefix(v, f, ""),
  h1: (v, f) => withPrefix(v, f, "# "),
  h2: (v, f) => withPrefix(v, f, "## "),
  h3: (v, f) => withPrefix(v, f, "### "),
  h4: (v, f) => withPrefix(v, f, "#### "),
  h5: (v, f) => withPrefix(v, f, "##### "),
  h6: (v, f) => withPrefix(v, f, "###### "),
  bullet: (v, f) => withPrefix(v, f, "- "),
  number: (v, f) => withPrefix(v, f, "1. "),
  todo: (v, f) => withPrefix(v, f, "- [ ] "),
  quote: (v, f) => withPrefix(v, f, "> "),
  inlineCode: toggleInlineCode,
  indent: (v, f) => shiftIndent(v, f, 1),
  outdent: (v, f) => shiftIndent(v, f, -1),
  moveUp: (v, f) => swapLine(v, f, -1),
  moveDown: (v, f) => swapLine(v, f, 1),
  copy: (v, f) => copyLine(v, f, false),
  cut: (v, f) => copyLine(v, f, true),
  delete: deleteLine,
};

/**
 * 统一命令分发器：执行一条自定义命令。
 * - builtin：查内置执行器表
 * - prefix / insert：对当前行做文本操作
 * - obsidian：执行 Obsidian 命令面板里的命令（走内部 API，带失败提示）
 */
export function executeCommand(
  app: App,
  view: EditorView,
  from: number,
  command: CustomCommand,
): void {
  switch (command.type) {
    case "builtin": {
      const runner = BUILTIN_RUNNERS[command.value as BuiltinActionId];
      if (runner) runner(view, from);
      else new Notice(t("noticeUnknownBuiltin", command.value));
      return;
    }
    case "prefix":
      setCustomPrefix(view, from, command.value);
      return;
    case "insert":
      // 按命令配置选择插入位置：默认光标处，可改为悬停行行首；多行均继承所在行缩进
      if (command.insertPosition === "lineStart") {
        insertTextAtLineStart(view, from, command.value);
      } else {
        insertTextAtCursor(view, command.value);
      }
      return;
    case "insertCode":
      // 代码块属于块操作：仍在悬停行下方插入
      insertCodeBlock(view, from, command.value, command.codeLang);
      return;
    case "obsidian": {
      if (!command.value) {
        new Notice(t("noticeEmptyCommandId"));
        return;
      }
      const isCursorInsert = CURSOR_INSERT_COMMANDS.has(command.value);
      // 插入当前日期/时间：用内置实现，避免 executeCommandById 的
      // 活动编辑器检查（editorCheckCallback）因焦点在浮层按钮上而返回 false；
      // 作为行内插入，落在用户光标处而非悬停行
      if (command.value === "insert-current-date") {
        insertTextAtCursor(view, currentDateText());
        return;
      }
      if (command.value === "insert-current-time") {
        insertTextAtCursor(view, currentTimeText());
        return;
      }
      // 折叠/展开：优先用公开 Editor.exec("toggleFold")，绕开活动编辑器检查；
      // 该命令必须作用在悬停行，本质上属于行操作而非光标处插入
      if (command.value === "editor:toggle-fold") {
        if (toggleFoldAtLine(app, view, from)) return;
        // 拿不到 Editor 实例时继续走下面的 executeCommandById 兜底
      }
      // 先把目标编辑器设为活动并聚焦，否则 editorCheckCallback 检查不到活动编辑器
      activateViewEditor(app, view);
      // 块级命令：移动光标到悬停行再执行（保持现有规则）；
      // 行内插入命令（双链/嵌入/链接/标签）：保留用户当前光标位置，直接执行
      if (!isCursorInsert) {
        view.dispatch({ selection: { anchor: from } });
      }
      // executeCommandById 未进入公开类型定义，但社区插件普遍使用；运行时通常存在
      const commands = (app as unknown as {
        commands?: { executeCommandById?: (id: string) => boolean | void };
      }).commands;
      if (!commands?.executeCommandById) {
        new Notice(t("noticeUnsupported"));
        return;
      }
      try {
        const ok = commands.executeCommandById(command.value);
        if (ok === false) {
          new Notice(t("noticeExecFail", command.value));
        }
      } catch (error) {
        new Notice(t("noticeExecError", String(error)));
      }
      return;
    }
  }
}
