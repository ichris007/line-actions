import type { EditorView } from "@codemirror/view";
import { setIcon } from "obsidian";
import { calloutLinesWithType } from "./blockText";
import { t } from "./i18n";

/**
 * 命令触发的轻量输入浮层：
 * - 插入标注块 → 展开 Obsidian 内置 callout 类型列表，点选后直接插入
 * - 插入外部链接 → 输入/预填链接文本与 URL，校验后插入 Markdown 链接
 *
 * 浮层是 fixed 定位的独立 DOM，不进 CodeMirror gutter；所有写操作都按
 * 打开时快照下来的 from/to 执行，输入过程中编辑器失焦也不会选错位置。
 */

interface CalloutTypeDef {
  id: string;
  icon: string;
}

/** Obsidian 内置 callout 类型（docs.obsidian.md/Editing+and+formatting/Callouts） */
const CALLOUT_TYPES: CalloutTypeDef[] = [
  { id: "note", icon: "pencil" },
  { id: "abstract", icon: "clipboard-list" },
  { id: "info", icon: "info" },
  { id: "todo", icon: "circle-check" },
  { id: "tip", icon: "flame" },
  { id: "success", icon: "check" },
  { id: "question", icon: "help-circle" },
  { id: "warning", icon: "alert-triangle" },
  { id: "failure", icon: "x" },
  { id: "danger", icon: "zap" },
  { id: "bug", icon: "bug" },
  { id: "example", icon: "list" },
  { id: "quote", icon: "quote" },
];

let activePopup: HTMLElement | null = null;
let outsideHandler: ((event: PointerEvent) => void) | null = null;
let keyHandler: ((event: KeyboardEvent) => void) | null = null;

function closePopup(): void {
  if (outsideHandler) {
    document.removeEventListener("pointerdown", outsideHandler, true);
    outsideHandler = null;
  }
  if (keyHandler) {
    document.removeEventListener("keydown", keyHandler, true);
    keyHandler = null;
  }
  activePopup?.remove();
  activePopup = null;
}

/** ESC / 点击外部取消时，把光标放回打开浮层时的位置 */
function restoreCursor(view: EditorView, pos: number): void {
  const anchor = Math.max(0, Math.min(pos, view.state.doc.length));
  view.dispatch({ selection: { anchor } });
  view.focus();
}

/** 浮层贴在光标下方；空间不足时向上/向左夹紧，始终留在视口内 */
function placePopup(popup: HTMLElement, view: EditorView, pos: number): void {
  let coords: { left: number; bottom: number } | null = null;
  try {
    coords = view.coordsAtPos(Math.max(0, Math.min(pos, view.state.doc.length)));
  } catch {
    coords = null;
  }
  popup.style.visibility = "hidden";
  popup.style.left = "0px";
  popup.style.top = "0px";
  const box = popup.getBoundingClientRect();
  const anchorX = coords?.left ?? window.innerWidth / 2;
  const anchorY = coords?.bottom ?? window.innerHeight / 2;
  const left = Math.max(4, Math.min(anchorX, window.innerWidth - box.width - 8));
  const top = Math.max(4, Math.min(anchorY + 6, window.innerHeight - box.height - 8));
  popup.style.left = `${left}px`;
  popup.style.top = `${top}px`;
  popup.style.visibility = "";
}

function showPopup(
  view: EditorView,
  pos: number,
  build: (popup: HTMLElement) => void,
): HTMLElement {
  closePopup();
  const popup = activeDocument.createElement("div");
  popup.className = "line-actions-popover";
  popup.setAttribute("role", "dialog");
  build(popup);
  activeDocument.body.appendChild(popup);
  activePopup = popup;
  placePopup(popup, view, pos);

  // capture 阶段监听：点击浮层之外（包括编辑器）即取消；浮层内部点击放行
  outsideHandler = (event) => {
    if (activePopup?.contains(event.target as Node)) return;
    closePopup();
    restoreCursor(view, pos);
  };
  document.addEventListener("pointerdown", outsideHandler, true);

  keyHandler = (event) => {
    if (event.key !== "Escape") return;
    event.preventDefault();
    event.stopPropagation();
    closePopup();
    restoreCursor(view, pos);
  };
  document.addEventListener("keydown", keyHandler, true);
  return popup;
}

/** 把光标所在行变成指定类型的 callout，并在末尾补一个空引用行方便接着写正文 */
function insertCallout(view: EditorView, pos: number, type: string): void {
  const line = view.state.doc.lineAt(Math.max(0, Math.min(pos, view.state.doc.length)));
  const indent = line.text.match(/^\s*/)?.[0] ?? "";
  const content = line.text.slice(indent.length);
  const head = `> [!${type}]${content ? " " + content : ""}`;
  const insert = `${indent}${head}\n${indent}>\n${indent}>`;
  const anchor = line.from + indent.length + `> [!${type}] `.length + content.length;
  view.dispatch({
    changes: { from: line.from, to: line.to, insert },
    selection: { anchor },
  });
}

/** 把多行选区整块转成指定类型的 callout（行范围规则与 executeBlockCommand 一致） */
function convertRangeToCallout(view: EditorView, from: number, to: number, type: string): void {
  const doc = view.state.doc;
  const start = Math.max(0, Math.min(from, doc.length));
  const clampedTo = Math.min(to, doc.length);
  if (clampedTo <= start) return;
  const first = doc.lineAt(start);
  let last = doc.lineAt(clampedTo);
  // to 正好落在下一行行首时回退一行，避免误伤未选中的行
  if (last.from === clampedTo && clampedTo > start) last = doc.lineAt(clampedTo - 1);
  const lines: string[] = [];
  for (let n = first.number; n <= last.number; n++) {
    const line = doc.line(n);
    if (!line) break;
    lines.push(line.text);
  }
  const insert = calloutLinesWithType(lines, type);
  view.dispatch({
    changes: { from: first.from, to: last.to, insert },
    selection: { anchor: first.from, head: first.from + insert.length },
  });
}

/**
 * 展开 callout 类型列表：
 * - 只传 from（插入命令）→ 点类型后在光标行插入新 callout
 * - 传 from/to（多行块转换命令）→ 点类型后把所选内容整块转成该类型
 */
export function openCalloutPicker(view: EditorView, from: number, to?: number): void {
  const pos = Math.max(0, Math.min(from, view.state.doc.length));
  const start = pos;
  const end = to === undefined ? pos : Math.max(pos, Math.min(to, view.state.doc.length));
  const convert = end > start;
  showPopup(view, pos, (popup) => {
    popup.createDiv({ cls: "line-actions-popover-title", text: t("popoverCalloutTitle") });
    const list = popup.createDiv({ cls: "line-actions-popover-list" });
    for (const type of CALLOUT_TYPES) {
      const row = list.createDiv({ cls: "line-actions-popover-item" });
      const dot = row.createSpan({ cls: "line-actions-popover-dot" });
      dot.style.backgroundColor = `rgb(var(--callout-${type.id}, 128 128 128))`;
      setIcon(row.createSpan({ cls: "line-actions-popover-icon" }), type.icon);
      row.createSpan({
        cls: "line-actions-popover-label",
        text: t("calloutTypeLabel", type.id),
      });
      // 阻止 mousedown 把焦点抢回编辑器，保证点击落在本浮层上
      row.addEventListener("mousedown", (event) => event.preventDefault());
      row.addEventListener("click", (event) => {
        event.preventDefault();
        event.stopPropagation();
        if (convert) convertRangeToCallout(view, start, end, type.id);
        else insertCallout(view, pos, type.id);
        closePopup();
        view.focus();
      });
    }
  });
}

type UrlCheck = { ok: true } | { ok: false; message: string };

/** 接受常见协议；裸域名视为“不完整”并给出提示，而不是悄悄改写用户输入 */
function checkUrl(value: string): UrlCheck {
  if (!value) return { ok: false, message: t("popoverLinkUrlRequired") };
  if (/\s/.test(value)) return { ok: false, message: t("popoverLinkInvalidChars") };
  if (/^(mailto|tel):$/i.test(value)) {
    return { ok: false, message: t("popoverLinkTargetRequired") };
  }
  if (/^(https?:\/\/|ftp:\/\/|mailto:|tel:|obsidian:\/\/)[^\s./?#][^\s]*$/i.test(value)) {
    return { ok: true };
  }
  if (/^(?:[a-z0-9-]+\.)+[a-z]{2,}(?:[:/?#].*)?$/i.test(value)) {
    return { ok: false, message: t("popoverLinkMissingProtocol") };
  }
  return { ok: false, message: t("popoverLinkInvalid") };
}

/** 插入外部链接：有选区时预填选区文本，无选区时文本与 URL 都可以输入 */
export function openLinkPrompt(view: EditorView, from: number, to: number): void {
  const start = Math.max(0, Math.min(from, view.state.doc.length));
  const end = Math.max(start, Math.min(to, view.state.doc.length));
  const hasSelection = end > start;
  const selected = hasSelection ? view.state.doc.sliceString(start, end) : "";

  const popup = showPopup(view, start, (el) => {
    el.createDiv({ cls: "line-actions-popover-title", text: t("popoverLinkTitle") });
    const form = el.createDiv({ cls: "line-actions-popover-form" });

    const textRow = form.createDiv({ cls: "line-actions-popover-row" });
    textRow.createSpan({ cls: "line-actions-popover-field-label", text: t("popoverLinkText") });
    const textInput = textRow.createEl("input", {
      cls: "line-actions-popover-input",
      attr: {
        type: "text",
        value: selected.split("\n")[0] ?? "",
        placeholder: t("popoverLinkTextPh"),
      },
    }) as HTMLInputElement;

    const urlRow = form.createDiv({ cls: "line-actions-popover-row" });
    urlRow.createSpan({ cls: "line-actions-popover-field-label", text: t("popoverLinkUrl") });
    const urlInput = urlRow.createEl("input", {
      cls: "line-actions-popover-input",
      attr: { type: "text", placeholder: t("popoverLinkUrlPh") },
    }) as HTMLInputElement;

    const hint = form.createDiv({ cls: "line-actions-popover-hint", text: t("popoverLinkHint") });
    const error = form.createDiv({ cls: "line-actions-popover-error" });

    const submit = (): void => {
      const url = urlInput.value.trim();
      const check = checkUrl(url);
      if (!check.ok) {
        error.textContent = check.message;
        error.classList.add("is-visible");
        urlInput.focus();
        return;
      }
      const label = textInput.value.trim() || url;
      // Markdown 里 ] 与 ) 会提前闭合语法，插入前转义
      const text = label.replace(/([\[\]])/g, "\\$1");
      const target = url.replace(/([()])/g, "\\$1");
      const markdown = `[${text}](${target})`;
      view.dispatch({
        changes: { from: start, to: end, insert: markdown },
        selection: { anchor: start + markdown.length },
      });
      closePopup();
      view.focus();
    };

    const foot = form.createDiv({ cls: "line-actions-popover-foot" });
    const cancel = foot.createEl("button", {
      cls: "line-actions-popover-btn",
      text: t("popoverCancel"),
      attr: { type: "button" },
    });
    cancel.addEventListener("click", (event) => {
      event.preventDefault();
      closePopup();
      restoreCursor(view, start);
    });
    const confirm = foot.createEl("button", {
      cls: "line-actions-popover-btn is-primary",
      text: t("popoverInsert"),
      attr: { type: "button" },
    });
    confirm.addEventListener("click", (event) => {
      event.preventDefault();
      submit();
    });

    // Enter 确认；ESC 由 showPopup 的全局监听统一处理（提前 stopPropagation 避免被 Obsidian 快捷键吃掉）
    for (const input of [textInput, urlInput]) {
      input.addEventListener("keydown", (event) => {
        event.stopPropagation();
        if (event.key === "Enter") {
          event.preventDefault();
          submit();
        }
      });
    }
    urlInput.addEventListener("input", () => {
      error.textContent = "";
      error.classList.remove("is-visible");
      hint.classList.remove("is-hidden");
    });

    // 焦点延迟到同步调用方（工具条 view.focus()）之后；预填内容时光标留在末尾
    window.setTimeout(() => {
      if (activePopup !== popup) return;
      urlInput.focus();
      urlInput.setSelectionRange(urlInput.value.length, urlInput.value.length);
    }, 0);

    // 剪贴板里是 URL 时自动填入；权限被拒或内容不是链接则静默跳过
    void (async () => {
      try {
        const candidate = (await navigator.clipboard.readText()).trim();
        if (activePopup !== popup || !candidate || urlInput.value.trim()) return;
        if (!checkUrl(candidate).ok) return;
        urlInput.value = candidate;
        hint.classList.add("is-hidden");
      } catch {
        /* 无权限 / 非安全上下文：忽略 */
      }
    })();
  });
}
