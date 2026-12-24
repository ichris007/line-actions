import type { EditorView } from "@codemirror/view";
import { setIcon } from "obsidian";
import { calloutLinesWithType } from "./blockText";
import { t } from "./i18n";
import { appendToBody, viewEnv } from "./domEnv";

/**
 * 命令触发的轻量输入浮层：
 * - 插入标注块 → 展开 Obsidian 内置 callout 类型列表，点选后直接插入
 * - 插入外部链接 → 输入/预填链接文本与 URL，校验后插入 Markdown 链接
 * - 编辑链接（编辑器右键菜单）→ 复用同一表单，预填原链接并整条替换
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
let popupDoc: Document | null = null;
let outsideHandler: ((event: PointerEvent) => void) | null = null;
let keyHandler: ((event: KeyboardEvent) => void) | null = null;

function closePopup(): void {
  const doc = popupDoc ?? activePopup?.ownerDocument ?? null;
  if (outsideHandler && doc) {
    doc.removeEventListener("pointerdown", outsideHandler, true);
    outsideHandler = null;
  }
  if (keyHandler && doc) {
    doc.removeEventListener("keydown", keyHandler, true);
    keyHandler = null;
  }
  activePopup?.remove();
  activePopup = null;
  popupDoc = null;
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
  // 用 Obsidian 的 setCssStyles 而非直接写 style.*，避免静态样式赋值告警
  popup.setCssStyles({ visibility: "hidden", left: "0px", top: "0px" });
  const box = popup.getBoundingClientRect();
  const { win } = viewEnv(view);
  const anchorX = coords?.left ?? win.innerWidth / 2;
  const anchorY = coords?.bottom ?? win.innerHeight / 2;
  const left = Math.max(4, Math.min(anchorX, win.innerWidth - box.width - 8));
  const top = Math.max(4, Math.min(anchorY + 6, win.innerHeight - box.height - 8));
  popup.setCssStyles({ left: `${left}px`, top: `${top}px`, visibility: "visible" });
}

function showPopup(
  view: EditorView,
  pos: number,
  build: (popup: HTMLElement) => void,
  onKey?: (event: KeyboardEvent) => boolean,
  onCancel?: () => void,
): HTMLElement {
  // 编辑模式取消时恢复原选区，而不是只把光标放回起点
  const cancel = (): void => {
    if (onCancel) onCancel();
    else restoreCursor(view, pos);
  };
  closePopup();
  const { doc } = viewEnv(view);
  const popup = createEl("div");
  popup.className = "line-actions-popover";
  popup.setAttribute("role", "dialog");
  build(popup);
  appendToBody(doc, popup);
  activePopup = popup;
  popupDoc = doc;
  placePopup(popup, view, pos);

  // 刚打开的极短时间内忽略外部点击：右键菜单关闭、焦点回收会产生残余
  // pointerdown，否则浮层会在打开的同一瞬间被自己关掉（从右键菜单打开时尤为明显）
  const openedAt = Date.now();
  // capture 阶段监听：点击浮层之外（包括编辑器）即取消；浮层内部点击放行
  outsideHandler = (event) => {
    if (Date.now() - openedAt < 120) return;
    if (activePopup?.contains(event.target as Node)) return;
    closePopup();
    cancel();
  };
  doc.addEventListener("pointerdown", outsideHandler, true);

  keyHandler = (event) => {
    // 输入法组合过程中不拦截（Esc 先交给输入法）
    if (event.isComposing) return;
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      closePopup();
      cancel();
      return;
    }
    // 浮层自定义按键：返回 true 表示已处理，吞掉事件避免编辑器/全局快捷键响应
    if (onKey?.(event)) {
      event.preventDefault();
      event.stopPropagation();
    }
  };
  doc.addEventListener("keydown", keyHandler, true);
  return popup;
}

/** 把光标所在行变成指定类型的 callout，并在其下留一个空引用行供直接输入正文 */
function insertCallout(view: EditorView, pos: number, type: string): void {
  const line = view.state.doc.lineAt(Math.max(0, Math.min(pos, view.state.doc.length)));
  const indent = line.text.match(/^\s*/)?.[0] ?? "";
  const content = line.text.slice(indent.length);
  const head = `> [!${type}]${content ? " " + content : ""}`;
  // 结构：标题行 + 一个空引用行 `>`
  const insert = `${indent}${head}\n${indent}>`;
  // 光标落在空引用行 `>` 之后（引用块内），插入后可直接输入正文
  const anchor = line.from + insert.length;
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
 * - 只传 from（插入命令）→ 选类型后在光标行插入新 callout
 * - 传 from/to（多行块转换命令）→ 选类型后把所选内容整块转成该类型
 * 支持纯键盘：↑↓←→ 移动高亮（首尾循环）、Enter 确认、Esc 取消。
 */
export function openCalloutPicker(view: EditorView, from: number, to?: number): void {
  const pos = Math.max(0, Math.min(from, view.state.doc.length));
  const start = pos;
  const end = to === undefined ? pos : Math.max(pos, Math.min(to, view.state.doc.length));
  const convert = end > start;

  const rows: HTMLElement[] = [];
  let active = 0;

  const pick = (type: string): void => {
    if (convert) convertRangeToCallout(view, start, end, type);
    else insertCallout(view, pos, type);
    closePopup();
    view.focus();
  };

  const setActive = (index: number): void => {
    if (rows.length === 0) return;
    const next = ((index % rows.length) + rows.length) % rows.length;
    const prev = rows[active];
    if (prev) {
      prev.classList.remove("is-active");
      prev.setAttribute("aria-selected", "false");
    }
    active = next;
    const row = rows[active];
    if (!row) return;
    row.classList.add("is-active");
    row.setAttribute("aria-selected", "true");
    if (row.isConnected) row.scrollIntoView({ block: "nearest" });
  };

  showPopup(
    view,
    pos,
    (popup) => {
      popup.createDiv({ cls: "line-actions-popover-title", text: t("popoverCalloutTitle") });
      const list = popup.createDiv({
        cls: "line-actions-popover-list",
        attr: { role: "listbox" },
      });
      CALLOUT_TYPES.forEach((type, index) => {
        const row = list.createDiv({
          cls: "line-actions-popover-item",
          attr: { role: "option", "aria-selected": "false" },
        });
        setIcon(row.createSpan({ cls: "line-actions-popover-icon" }), type.icon);
        row.createSpan({
          cls: "line-actions-popover-label",
          text: t("calloutTypeLabel", type.id),
        });
        // 阻止 mousedown 把焦点抢回编辑器，保证点击落在本浮层上
        row.addEventListener("mousedown", (event) => event.preventDefault());
        row.addEventListener("mouseenter", () => setActive(index));
        row.addEventListener("click", (event) => {
          event.preventDefault();
          event.stopPropagation();
          pick(type.id);
        });
        rows.push(row);
      });
      popup.createDiv({ cls: "line-actions-popover-hint is-nav", text: t("popoverNavHint") });
      setActive(0);
    },
    (event) => {
      // 带修饰键的组合（⌘/Ctrl/Alt）不拦截，留给系统与 Obsidian 快捷键
      if (event.metaKey || event.ctrlKey || event.altKey) return false;
      switch (event.key) {
        case "ArrowDown":
        case "ArrowRight":
          setActive(active + 1);
          return true;
        case "ArrowUp":
        case "ArrowLeft":
          setActive(active - 1);
          return true;
        case "Home":
          setActive(0);
          return true;
        case "End":
          setActive(rows.length - 1);
          return true;
        case "Enter": {
          // 长按 Enter 产生的重复事件直接吞掉，避免打开瞬间就确认
          if (event.repeat) return true;
          const type = CALLOUT_TYPES[active];
          if (type) pick(type.id);
          return true;
        }
        default:
          return false;
      }
    },
  );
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

/** 解析后的 Markdown 链接，供右键菜单的编辑模式使用 */
export interface ParsedLink {
  embed: boolean;
  text: string;
  url: string;
  title?: string;
  size?: string;
}

interface LinkFormOptions {
  title: string;
  confirmLabel: string;
  initialText: string;
  initialUrl: string;
  prefillFromClipboard: boolean;
  /** 传入即为编辑模式：保留原链接的 !、title、size，提交时整条替换 */
  link?: ParsedLink;
  /** 取消/点击外部时恢复光标或原选区 */
  restore: () => void;
}

/** 编辑模式放宽协议校验：原链接可能是 zotero:// 等协议，只需非空且无空格 */
export function checkEditedUrl(value: string): UrlCheck {
  if (!value) return { ok: false, message: t("popoverLinkUrlRequired") };
  if (/\s/.test(value)) return { ok: false, message: t("popoverLinkInvalidChars") };
  return { ok: true };
}

/** 表单值拼回 Markdown；编辑模式保留图片标记、尺寸与 title，转义统一在此处理 */
export function buildLinkMarkdown(label: string, url: string, link?: ParsedLink): string {
  const text = label.replace(/([[\]])/g, "\\$1");
  const target = url.replace(/([()])/g, "\\$1");
  if (!link) return `[${text}](${target})`;
  const size = link.size ? `|${link.size}` : "";
  const title = link.title ? ` "${link.title.replace(/"/g, '\\"')}"` : "";
  return `${link.embed ? "!" : ""}[${text}${size}](${target}${title})`;
}

/** 链接输入浮层的共用实现：插入与编辑共用同一表单、校验与回写 */
function openLinkForm(view: EditorView, start: number, end: number, opts: LinkFormOptions): void {
  const validate = opts.link ? checkEditedUrl : checkUrl;
  const popup = showPopup(
    view,
    start,
    (el) => {
      el.addClass("line-actions-link-popover");
      el.createDiv({ cls: "line-actions-popover-title", text: opts.title });
      const form = el.createDiv({ cls: "line-actions-popover-form" });

      const textRow = form.createDiv({ cls: "line-actions-popover-row" });
      textRow.createSpan({ cls: "line-actions-popover-field-label", text: t("popoverLinkText") });
      const textInput = textRow.createEl("input", {
        cls: "line-actions-popover-input",
        attr: {
          type: "text",
          value: opts.initialText,
          placeholder: t("popoverLinkTextPh"),
        },
      });

      const urlRow = form.createDiv({ cls: "line-actions-popover-row" });
      urlRow.createSpan({ cls: "line-actions-popover-field-label", text: t("popoverLinkUrl") });
      const urlInput = urlRow.createEl("input", {
        cls: "line-actions-popover-input",
        attr: { type: "text", value: opts.initialUrl, placeholder: t("popoverLinkUrlPh") },
      });

      const hint = form.createDiv({ cls: "line-actions-popover-hint", text: t("popoverLinkHint") });
      const error = form.createDiv({ cls: "line-actions-popover-error" });

      const submit = (): void => {
        const url = urlInput.value.trim();
        const check = validate(url);
        if (!check.ok) {
          error.textContent = check.message;
          error.classList.add("is-visible");
          urlInput.focus();
          return;
        }
        const label = textInput.value.trim() || url;
        const markdown = buildLinkMarkdown(label, url, opts.link);
        view.dispatch({
          changes: { from: start, to: end, insert: markdown },
          selection: { anchor: start + markdown.length },
        });
        closePopup();
        view.focus();
      };

      const foot = form.createDiv({ cls: "line-actions-popover-foot" });
      const cancelBtn = foot.createEl("button", {
        cls: "line-actions-popover-btn",
        text: t("popoverCancel"),
        attr: { type: "button" },
      });
      cancelBtn.addEventListener("click", (event) => {
        event.preventDefault();
        closePopup();
        opts.restore();
      });
      const confirm = foot.createEl("button", {
        cls: "line-actions-popover-btn is-primary",
        text: opts.confirmLabel,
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

      // 剪贴板里是 URL 时自动填入（仅插入模式）；权限被拒或内容不是链接则静默跳过
      if (!opts.prefillFromClipboard) return;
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
    },
    undefined,
    opts.restore,
  );
}

/** 插入外部链接：有选区时预填选区文本，无选区时文本与 URL 都可以输入 */
export function openLinkPrompt(view: EditorView, from: number, to: number): void {
  const start = Math.max(0, Math.min(from, view.state.doc.length));
  const end = Math.max(start, Math.min(to, view.state.doc.length));
  const selected = end > start ? view.state.doc.sliceString(start, end) : "";
  openLinkForm(view, start, end, {
    title: t("popoverLinkTitle"),
    confirmLabel: t("popoverInsert"),
    initialText: selected.split("\n")[0] ?? "",
    initialUrl: "",
    prefillFromClipboard: true,
    restore: () => restoreCursor(view, start),
  });
}

/** 编辑链接：由编辑器右键菜单调用，预填原链接并整条替换；取消时恢复原选区 */
export function openLinkEditor(view: EditorView, from: number, to: number, link: ParsedLink): void {
  const start = Math.max(0, Math.min(from, view.state.doc.length));
  const end = Math.max(start, Math.min(to, view.state.doc.length));
  openLinkForm(view, start, end, {
    title: t("popoverEditLinkTitle"),
    confirmLabel: t("popoverUpdate"),
    initialText: link.text,
    initialUrl: link.url,
    prefillFromClipboard: false,
    link,
    restore: () => {
      view.dispatch({ selection: { anchor: start, head: end } });
      view.focus();
    },
  });
}
