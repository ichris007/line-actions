import type { EditorView } from "@codemirror/view";
import { Notice } from "obsidian";
import type { App } from "obsidian";
import { t } from "./i18n";
import type { BlockActionId, BuiltinActionId, CustomCommand, LineActionsSettings } from "./settings";
import { pushRecent } from "./settings";
import { transformBlockLines } from "./blockText";
import { openCalloutPicker, openLinkPrompt } from "./quickInputs";

type Runner = (view: EditorView, from: number) => void;

const PREFIX_RE = /^(#{1,6}\s+|>\s?|[-*+]\s+(\[[ xX]\]\s+)?|\d+\.\s+)/;

function splitLine(text: string): { indent: string; body: string } {
  const indent = text.match(/^\s*/)?.[0] ?? "";
  const body = text.slice(indent.length).replace(PREFIX_RE, "");
  return { indent, body };
}

function replaceLine(view: EditorView, from: number, insert: string): void {
  const line = view.state.doc.lineAt(from);
  const oldText = line.text;
  if (oldText === insert) return;
  const newLen = insert.length;
  const delta = newLen - oldText.length;
  // 新旧行的公共前缀 / 公共后缀长度（不重叠），中间段 = 实际改动区间
  let prefix = 0;
  while (prefix < oldText.length && prefix < newLen && oldText[prefix] === insert[prefix]) prefix++;
  let suffix = 0;
  while (
    suffix < oldText.length - prefix &&
    suffix < newLen - prefix &&
    oldText[oldText.length - 1 - suffix] === insert[newLen - 1 - suffix]
  ) {
    suffix++;
  }
  const oldMidEnd = oldText.length - suffix;
  const blankLine = oldText.trim().length === 0;
  // 改动段末尾落在新文本中时，跨过紧跟的空格（`##` + ` ` → 光标到正文前）
  const midTarget = newLen - suffix + (/^\s*/.exec(insert.slice(newLen - suffix))?.[0].length ?? 0);
  // 映射选区：行内位置落在被改写的中间段（含边界）时贴到新段末尾，
  // 否则前缀段原样保留、后缀段整体平移。这样在空行/行首执行「二级标题」等命令后，
  // 光标落在 `## ` 之后，而不是跑到行首标记前面。
  const mapPos = (pos: number): number => {
    if (pos < line.from) return pos;
    if (pos > line.to) return pos + delta;
    if (blankLine) return line.from + newLen;
    const off = pos - line.from;
    if (off < prefix) return pos;
    if (off > oldMidEnd) return pos + delta;
    return line.from + midTarget;
  };
  const main = view.state.selection.main;
  view.dispatch({
    changes: { from: line.from, to: line.to, insert },
    selection: { anchor: mapPos(main.anchor), head: mapPos(main.head) },
  });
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

/**
 * 内置「插入标注块」命令只插入两行（标题 + Contents）。
 * 这里在 callout 块末尾再补一个空的引用行 ">"，方便直接接着写正文。
 * 只作用于光标所在的连续引用块；若光标不在引用行内则跳过，避免插错位置。
 */
function appendCalloutTailRow(view: EditorView): void {
  const pos = view.state.selection.main.head;
  const doc = view.state.doc;
  const start = doc.lineAt(pos);
  // 守卫：光标必须落在引用行内（callout 的标题行或正文行）
  if (!/^\s*>/.test(start.text)) return;
  // 向下扫描连续的引用行，找到该 callout 的最后一行
  let tail = start;
  let n = start.number + 1;
  while (n <= doc.lines) {
    const line = doc.line(n);
    if (!/^\s*>/.test(line.text)) break;
    tail = line;
    n++;
  }
  const indent = tail.text.match(/^\s*/)?.[0] ?? "";
  view.dispatch({ changes: { from: tail.to, insert: `\n${indent}>` } });
}

function toggleInlineCode(view: EditorView, from: number): void {
  const line = view.state.doc.lineAt(from);
  const { indent, body } = splitLine(line.text);
  const converted =
    body.startsWith("`") && body.endsWith("`") ? body.slice(1, -1) : "`" + body + "`";
  replaceLine(view, from, indent + converted);
}

/**
 * 去掉整行的行内代码包裹（与「行内代码」命令对应）。
 * 仅当首尾是等长反引号串、且正文内部不含等长或更长的反引号串时才剥离，
 * 避免误伤「用 `code` 写代码」这类正文里本来就有的行内代码。
 */
function stripInlineCodeWrap(body: string): string {
  const match = body.match(/^(`+)([\s\S]*?)\1$/);
  if (!match) return body;
  const fence = match[1]!;
  const inner = match[2]!;
  const innerRuns = inner.match(/`+/g) ?? [];
  if (innerRuns.some((run) => run.length >= fence.length)) return body;
  return inner;
}

/** 转为正文：剥离行首块标记（标题/引用/列表/任务/有序）与整行行内代码包裹 */
function toPlainText(view: EditorView, from: number): void {
  const line = view.state.doc.lineAt(from);
  const { indent, body } = splitLine(line.text);
  const unwrapped = stripInlineCodeWrap(body);
  const plain = unwrapped.replace(PREFIX_RE, "");
  replaceLine(view, from, indent + plain);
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

async function writeClipboard(text: string, view: EditorView): Promise<void> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return;
    }
  } catch {
    // Fall through to the textarea approach below.
  }
  try {
    const doc = view.dom.ownerDocument;
    const area = doc.createElement("textarea");
    area.classList.add("line-actions-clipboard-helper");
    doc.body.appendChild(area);
    area.value = text;
    area.select();
    doc.execCommand("copy");
    area.remove();
  } catch (error) {
    new Notice(t("noticeCopyFail", String(error)));
  }
}

function copyLine(view: EditorView, from: number, thenDelete: boolean): void {
  const text = view.state.doc.lineAt(from).text;
  void writeClipboard(text, view).then(() => {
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
  // 脚注在光标处插入标记并跳到文末定义处，保留用户光标位置
  "editor:insert-footnote",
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
function findViewEditor(app: App, view: EditorView): {
  exec?: (cmd: "toggleFold") => void;
  undo?: () => void;
  redo?: () => void;
} | null {
  const ws = app.workspace as unknown as {
    getLeavesOfType?: (type: string) => {
      view?: {
        editor?: {
          cm?: EditorView;
          exec?: (cmd: "toggleFold") => void;
          undo?: () => void;
          redo?: () => void;
        };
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
 * 撤销/重做：用 Obsidian 公开 Editor.undo()/redo()。
 * executeCommandById("editor:undo"/"editor:redo") 依赖 editorCheckCallback 的活动编辑器检查，
 * 从浮层按钮触发时该检查常失败返回 false（表现为"命令执行失败"）。
 * 拿到 Editor 实例后直接调用公开方法可绕开该检查，作用在正确的编辑器上。
 * 返回 false 表示拿不到实例，交给调用方走 executeCommandById 兜底。
 */
function undoRedoViaEditor(app: App, view: EditorView, isUndo: boolean): boolean {
  const editor = findViewEditor(app, view);
  if (!editor) return false;
  if (isUndo) {
    if (!editor.undo) return false;
    editor.undo();
  } else {
    if (!editor.redo) return false;
    editor.redo();
  }
  return true;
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
  text: toPlainText,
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
 * ============ 选区包裹命令 ============
 * 对选中的文字套用 Markdown 标记（加粗/斜体/删除线/高亮/行内代码/链接），
 * 或清除选区两端已有的包裹标记。执行后把选区更新为"新文本"整体，
 * 便于用户连续叠加多种格式（如先加粗再斜体）。
 */

/** 已知的可剥离包裹标记，长的放前面，避免 * 先于 ** 命中 */
const WRAPPER_MARKS = ["**", "~~", "==", "__", "*", "`"];

/** 清除选区文本两端的包裹标记（含链接 [text](url) 的外壳） */
function stripWrappers(text: string): string {
  let value = text;
  // 链接外壳：把 [label](target) 收敛为 label
  const link = value.match(/^\[([^\]]*)\]\(([^)]*)\)$/);
  if (link) value = link[1] ?? "";
  // 反复剥离两端成对标记
  let changed = true;
  while (changed) {
    changed = false;
    for (const mark of WRAPPER_MARKS) {
      if (
        value.length >= mark.length * 2 &&
        value.startsWith(mark) &&
        value.endsWith(mark)
      ) {
        value = value.slice(mark.length, value.length - mark.length);
        changed = true;
        break;
      }
    }
  }
  return value;
}

/** 模板是否已"包裹"了选区文本（用于 toggle 再次点击时解除） */
function isWrappedBy(text: string, before: string, after: string): boolean {
  if (
    !(
      text.length >= before.length + after.length &&
      text.startsWith(before) &&
      text.endsWith(after)
    )
  ) {
    return false;
  }
  // 单字符标记（* / ` 等）需辨别"自己的包裹"与"别的更长标记的两端"：
  // 对 **文字** 再点斜体 * 时，字符串确实以 * 开头结尾，但去掉一层 * 后
  // 内层仍是 *文字*，说明这是粗体的星号，应叠加成 ***文字*** 而非 toggle。
  if (before === after && before.length === 1) {
    const inner = text.slice(before.length, text.length - after.length);
    if (inner.startsWith(before) && inner.endsWith(before)) return false;
  }
  return true;
}

/**
 * 执行一条包裹选区命令。
 * - from/to 是弹出面板时快照下来的选区位置，避免点击浮层导致选区丢失。
 * - template 用 {{sel}} 占位代表选中的文字；wrap-clear 走剥离逻辑。
 */
export function executeWrapCommand(
  view: EditorView,
  from: number,
  to: number,
  command: CustomCommand,
): { from: number; to: number } | null {
  const clampedTo = Math.min(to, view.state.doc.length);
  if (from < 0 || clampedTo <= from) return null;
  // 选区格式里的「链接」改为弹窗输入 URL，不再把字面量 url 塞进文档
  if (command.id === "wrap-link") {
    openLinkPrompt(view, from, clampedTo);
    return null;
  }
  const selected = view.state.doc.sliceString(from, clampedTo);
  const template = command.value;

  let insert: string;
  if (command.id === "wrap-clear" || template === "{{sel}}") {
    insert = stripWrappers(selected);
  } else {
    const parts = template.split("{{sel}}");
    const before = parts[0] ?? "";
    const after = parts.length > 1 ? (parts.slice(1).join("{{sel}}")) : "";
    // 已包裹则解除（toggle），否则套上模板
    if (before || after) {
      insert = isWrappedBy(selected, before, after)
        ? selected.slice(before.length, selected.length - after.length)
        : before + selected + after;
    } else {
      insert = selected;
    }
  }

  if (insert === selected) {
    // 没有变化也把选区恢复一下（点击面板可能让编辑器失焦）
    view.dispatch({ selection: { anchor: from, head: clampedTo } });
    return { from, to: clampedTo };
  }

  view.dispatch({
    changes: { from, to: clampedTo, insert },
    selection: { anchor: from, head: from + insert.length },
  });
  return { from, to: from + insert.length };
}

/**
 * ============ 多行块转换命令 ============
 * 作用于选区覆盖的所有行（无序/有序/任务/代码/标注/引用/清除）。
 * 与逐行 builtin 不同：即使选区只落在某行中间，也会转换该行整体；
 * 选区末尾恰好落在下一行行首时回退一行，避免误伤未选中的行。
 */

interface BlockLineRange {
  start: number;
  end: number;
  lines: string[];
}

function fullLineRange(view: EditorView, from: number, to: number): BlockLineRange | null {
  const doc = view.state.doc;
  const clampedTo = Math.min(to, doc.length);
  if (from < 0 || clampedTo <= from) return null;
  const first = doc.lineAt(from);
  let last = doc.lineAt(clampedTo);
  // to 正好是下一行的行首：说明用户实际选到上一行末尾，不应包含这一行
  if (last.from === clampedTo && clampedTo > from) last = doc.lineAt(clampedTo - 1);
  const lines: string[] = [];
  for (let n = first.number; n <= last.number; n++) {
    const line = doc.line(n);
    if (!line) break;
    lines.push(line.text);
  }
  if (lines.length === 0) return null;
  return { start: first.from, end: last.to, lines };
}

/** 执行一条多行块转换命令，执行后把选区更新为转换后的整块文本 */
export function executeBlockCommand(
  view: EditorView,
  from: number,
  to: number,
  command: CustomCommand,
): void {
  const range = fullLineRange(view, from, to);
  if (!range) return;
  // 多行「标注块」改为先展开类型列表，再按选区整块转换成所选类型
  if (command.id === "blk-callout") {
    openCalloutPicker(view, from, to);
    return;
  }
  const insert = transformBlockLines(command.value as BlockActionId, range.lines);
  const clampedTo = Math.min(to, view.state.doc.length);
  if (insert === range.lines.join("\n")) {
    // 无变化时也恢复选区，避免点击浮层后焦点丢失
    view.dispatch({ selection: { anchor: from, head: clampedTo } });
    return;
  }
  view.dispatch({
    changes: { from: range.start, to: range.end, insert },
    selection: { anchor: range.start, head: range.start + insert.length },
  });
}

/**
 * 统一命令分发器：执行一条自定义命令。
 * - builtin：查内置执行器表
 * - prefix / insert：对当前行做文本操作
 * - obsidian：执行 Obsidian 命令面板里的命令（走内部 API，带失败提示）
 * 返回是否"确认执行成功"，供上层"成功才记最近命令"使用。
 */
export function executeCommand(
  app: App,
  view: EditorView,
  from: number,
  command: CustomCommand,
): boolean {
  switch (command.type) {
    case "builtin": {
      const runner = BUILTIN_RUNNERS[command.value as BuiltinActionId];
      if (runner) {
        runner(view, from);
        return true;
      }
      new Notice(t("noticeUnknownBuiltin", command.value));
      return false;
    }
    case "prefix":
      setCustomPrefix(view, from, command.value);
      return true;
    case "insert":
      // 按命令配置选择插入位置：默认光标处，可改为悬停行行首；多行均继承所在行缩进
      if (command.insertPosition === "lineStart") {
        insertTextAtLineStart(view, from, command.value);
      } else {
        insertTextAtCursor(view, command.value);
      }
      return true;
    case "insertCode":
      // 代码块属于块操作：仍在悬停行下方插入
      insertCodeBlock(view, from, command.value, command.codeLang);
      return true;
    case "wrap":
      // 选区命令由 selection.ts 直接调用 executeWrapCommand；此处兜底取当前选区
      {
        const sel = view.state.selection.main;
        return executeWrapCommand(view, sel.from, sel.to, command) !== null;
      }
    case "block":
      // 多行块命令：选区面板用快照精确选区；行首工具条兜底用当前选区，
      // 无选区时把悬停行当作单行块处理
      {
        const sel = view.state.selection.main;
        if (sel.empty) {
          const line = view.state.doc.lineAt(from);
          executeBlockCommand(view, line.from, line.to, command);
        } else {
          executeBlockCommand(view, sel.from, sel.to, command);
        }
        return true;
      }
    case "obsidian": {
      if (!command.value) {
        new Notice(t("noticeEmptyCommandId"));
        return false;
      }
      // 插入标注块 / 外部链接：改成插件自己的浮层，不再直接执行 Obsidian 内置命令
      if (command.value === "editor:insert-callout") {
        openCalloutPicker(view, from);
        return true;
      }
      if (command.value === "editor:insert-link") {
        const sel = view.state.selection.main;
        openLinkPrompt(view, sel.from, sel.to);
        return true;
      }
      // 撤销/重做：直接走公开 Editor API，绕开 executeCommandById 的活动编辑器检查
      if (command.value === "editor:undo" || command.value === "editor:redo") {
        if (undoRedoViaEditor(app, view, command.value === "editor:undo")) return true;
        // 拿不到 Editor 实例时继续走下面的 executeCommandById 兜底
      }
      const isCursorInsert = CURSOR_INSERT_COMMANDS.has(command.value);
      // 插入当前日期/时间：用内置实现，避免 executeCommandById 的
      // 活动编辑器检查（editorCheckCallback）因焦点在浮层按钮上而返回 false；
      // 作为行内插入，落在用户光标处而非悬停行
      if (command.value === "insert-current-date") {
        insertTextAtCursor(view, currentDateText());
        return true;
      }
      if (command.value === "insert-current-time") {
        insertTextAtCursor(view, currentTimeText());
        return true;
      }
      // 折叠/展开：优先用公开 Editor.exec("toggleFold")，绕开活动编辑器检查；
      // 该命令必须作用在悬停行，本质上属于行操作而非光标处插入
      if (command.value === "editor:toggle-fold") {
        if (toggleFoldAtLine(app, view, from)) return true;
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
        return false;
      }
      try {
        const ok = commands.executeCommandById(command.value);
        if (ok === false) {
          new Notice(t("noticeExecFail", command.value));
          return false;
        }
        if (command.value === "editor:insert-callout") {
          // 内置命令插入的两行 callout 末尾再补一个空引用行 ">"
          appendCalloutTailRow(view);
        }
        return true;
      } catch (error) {
        new Notice(t("noticeExecError", String(error)));
        return false;
      }
    }
  }
}

/** 生成命令的稳定 ID：自有命令用 la:<id>，Obsidian 原生命令用 cmd:<命令ID>。
 *  只依赖命令自身，不依赖所在分类，故用户改名/移动分类后 Recent/Pin 仍然有效。 */
export function commandKey(command: CustomCommand): string {
  return command.type === "obsidian" && command.value
    ? `cmd:${command.value}`
    : `la:${command.id}`;
}

/** 记录最近命令所需的最小宿主接口（LineActionsPlugin 天然满足，避免 actions 依赖 main 造成循环）。 */
export interface RecentHost {
  settings: LineActionsSettings;
  saveSettings(): Promise<void>;
}

/**
 * 成功执行一条命令后记录到"最近命令"（成功才记），并持久化。
 * 所有入口（行首工具条 / 选区面板 / Slash）共用这一处，保证行为一致。
 */
export function recordRecent(host: RecentHost, command: CustomCommand): boolean {
  const settings = host.settings;
  if (!settings.recentEnabled) return false;
  const key = commandKey(command);
  if (!key) return false;
  const next = pushRecent(settings.recentCommandIds, key, settings.recentLimit);
  const changed = next.length !== settings.recentCommandIds.length || next.some((k, i) => k !== settings.recentCommandIds[i]);
  if (changed) {
    settings.recentCommandIds = next;
    void host.saveSettings();
  }
  return changed;
}

/**
 * 统一执行 + 成功才记的薄包装：三个入口都应调用它而非直接调 executeCommand。
 * 返回命令是否确认执行成功。
 */
export function runCommand(
  app: App,
  view: EditorView,
  from: number,
  command: CustomCommand,
  host: RecentHost,
): boolean {
  const ok = executeCommand(app, view, from, command);
  if (ok) recordRecent(host, command);
  return ok;
}

/** Obsidian 命令的轻量信息（listCommands 返回结构，运行时接口未公开） */
export interface ObsidianCommandInfo {
  id: string;
  name: string;
}

/** 读取 Obsidian 全库命令；不可用时返回空数组。 */
export function listObsidianCommands(app: App): ObsidianCommandInfo[] {
  const commands = (app as unknown as {
    commands?: { listCommands?: () => ObsidianCommandInfo[] };
  }).commands;
  try {
    return commands?.listCommands?.() ?? [];
  } catch {
    return [];
  }
}

/** 把一条 Obsidian 原生命令包装成统一命令模型（供 Slash 聚合 / 反查用）。 */
export function wrapObsidianCommand(info: ObsidianCommandInfo): CustomCommand {
  return {
    id: `obsidian:${info.id}`,
    title: info.name,
    icon: "terminal",
    type: "obsidian",
    value: info.id,
    enabled: true,
  };
}

/**
 * 按 commandKey 反查当前命令对象：la:<id> 从分类里找，cmd:<id> 从 Obsidian 全库找。
 * 找不到返回 null（命令被删/插件被禁用时 Recent/Pin 自动跳过，不会残留）。
 */
export function resolveCommand(
  key: string,
  app: App,
  settings: LineActionsSettings,
): CustomCommand | null {
  if (key.startsWith("la:")) {
    const id = key.slice(3);
    for (const cat of settings.categories) {
      const found = cat.commands.find((cmd) => cmd.id === id);
      if (found) return found;
    }
    return null;
  }
  if (key.startsWith("cmd:")) {
    const id = key.slice(4);
    const info = listObsidianCommands(app).find((c) => c.id === id);
    return info ? wrapObsidianCommand(info) : null;
  }
  return null;
}
