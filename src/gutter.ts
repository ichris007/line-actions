import { EditorView, GutterMarker, gutter, ViewPlugin, type ViewUpdate } from "@codemirror/view";
import type LineActionsPlugin from "./main";
import { appendToBody } from "./domEnv";
import { t, resolveCommandTitle } from "./i18n";
import { isHoverToolbarOpenFor, openToolbar } from "./toolbar";
import { closeSelectionPanel } from "./selection";

/**
 * 隐藏占位标记：只用来撑住 gutter 宽度，维持行号与正文的既有布局。
 * 可见的行首标记已改为 fixed 浮层（见下方 badge），不再由 CM6 按源码行渲染——
 * 表格等渲染块占多个源码行，gutter marker 无法定位到渲染块的视觉左上角，
 * 会"钻进"单元格。浮层按 DOM rect 定位，可以从根上避免该问题。
 */
class SpacerMarker extends GutterMarker {
  toDOM(): Node {
    const element = createEl("span");
    element.className = "line-actions-gutter-spacer";
    element.setAttribute("aria-hidden", "true");
    return element;
  }
}

const GUTTER_SPACER = new SpacerMarker();

/** 内置动作 id 的默认中文标题（与 settings 默认表一致），用于按当前语言解析 */
const headingTitle = (id: string, zh: string): string => resolveCommandTitle(id, zh);

interface MarkerSpec {
  label: string;
  titleFor: () => string;
  accent?: boolean;
  compact?: boolean;
}

const MARKERS: Record<string, MarkerSpec> = {
  text: { label: "T", titleFor: () => t("markerText") },
  h1: { label: "H1", titleFor: () => headingTitle("h1", "一级标题"), accent: true },
  h2: { label: "H2", titleFor: () => headingTitle("h2", "二级标题"), accent: true },
  h3: { label: "H3", titleFor: () => headingTitle("h3", "三级标题"), accent: true },
  h4: { label: "H4", titleFor: () => headingTitle("h4", "四级标题"), accent: true },
  h5: { label: "H5", titleFor: () => headingTitle("h5", "五级标题"), accent: true },
  h6: { label: "H6", titleFor: () => headingTitle("h6", "六级标题"), accent: true },
  quote: { label: ">", titleFor: () => headingTitle("quote", "引用") },
  bullet: { label: "·-", titleFor: () => headingTitle("bullet", "无序列表") },
  number: { label: "1.", titleFor: () => headingTitle("number", "有序列表") },
  todo: { label: "[ ]", titleFor: () => headingTitle("todo", "任务列表"), compact: true },
  code: { label: "</>", titleFor: () => t("markerCode"), accent: true, compact: true },
  hr: { label: "—", titleFor: () => t("markerHr") },
  table: { label: "▦", titleFor: () => t("markerTable") },
  callout: { label: "!", titleFor: () => t("markerCallout") },
};

function markerSpecFor(text: string): MarkerSpec {
  if (/^\s*>\s*\[!/.test(text)) return MARKERS.callout!;
  if (/^\s*#{1}\s/.test(text)) return MARKERS.h1!;
  if (/^\s*#{2}\s/.test(text)) return MARKERS.h2!;
  if (/^\s*#{3}\s/.test(text)) return MARKERS.h3!;
  if (/^\s*#{4}\s/.test(text)) return MARKERS.h4!;
  if (/^\s*#{5}\s/.test(text)) return MARKERS.h5!;
  if (/^\s*#{6}\s/.test(text)) return MARKERS.h6!;
  if (/^\s*>\s?/.test(text)) return MARKERS.quote!;
  if (/^\s*[-*+]\s+\[[ xX]\]\s/.test(text)) return MARKERS.todo!;
  if (/^\s*(-{3,}|\*{3,}|_{3,})\s*$/.test(text)) return MARKERS.hr!;
  if (/^\s*[-*+]\s/.test(text)) return MARKERS.bullet!;
  if (/^\s*\d+\.\s/.test(text)) return MARKERS.number!;
  if (/^\s*\|/.test(text)) return MARKERS.table!;
  if (/^\s*`/.test(text)) return MARKERS.code!;
  return MARKERS.text!;
}

/**
 * 渲染块 widget：从命中元素向上找到 .cm-content 的直接子元素，且排除普通文本行。
 * 表格、代码块、embed 等实时预览块都走这条路径；posAtCoords 在 widget 内部会返回 null，
 * 因此必须逐层解析 DOM 才能拿到 widget 的可视矩形。
 */
export function topWidgetAt(content: Element, node: EventTarget | null): HTMLElement | null {
  // 跨 popout 窗口时 instanceof Element 失效，用 nodeType 鸭子类型判断
  if (!node || !("nodeType" in node) || node.nodeType !== 1) return null;
  const element = node as Element;
  if (element === content || !content.contains(element)) return null;
  if (element.closest(".cm-line")) return null;
  let current: HTMLElement | null = element as HTMLElement;
  while (current && current.parentElement !== content) current = current.parentElement;
  return current && current.parentElement === content ? current : null;
}

/** 行首标记浮层（全局单例，与 toolbar 的浮层模式一致） */
let badgeEl: HTMLElement | null = null;
let badgeDoc: Document | null = null;
let badgeView: EditorView | null = null;
let badgeFrom: number | null = null;
/** 当前所锚定行的正文实际起始 x，用于浮层与正文之间的"走廊"判定 */
let badgeAnchorLeft: number | null = null;

/** 拖拽手柄为纯装饰占位：命中它时不触发工具栏的 hover/click 行为 */
function isGripTarget(target: EventTarget | null): boolean {
  const element = target as HTMLElement | null;
  return (
    !!element &&
    typeof element.closest === "function" &&
    element.closest(".line-actions-grip") !== null
  );
}

/** 鼠标坐标是否落在手柄上（mouseenter 的 target 恒为 badge，需按坐标判断） */
function pointerOnGrip(event: MouseEvent): boolean {
  const grip = badgeEl?.querySelector(".line-actions-grip");
  if (!grip) return false;
  const rect = grip.getBoundingClientRect();
  return (
    event.clientX >= rect.left &&
    event.clientX <= rect.right &&
    event.clientY >= rect.top &&
    event.clientY <= rect.bottom
  );
}

export function hideBadge(): void {
  badgeEl?.classList.remove("is-visible");
  badgeView = null;
  badgeFrom = null;
  badgeAnchorLeft = null;
}

/**
 * 插件卸载时彻底清理行首浮层：移除 DOM 并重置所有单例引用。
 * badge 上的 click/mouseenter 监听闭包捕获了插件实例，若复用旧 DOM，
 * 热重载后会继续指向旧实例。清理后下次启用会重建全新的 badge 与监听。
 */
export function disposeBadge(): void {
  hideBadge();
  badgeEl?.remove();
  badgeEl = null;
  badgeDoc = null;
}

function ensureBadge(plugin: LineActionsPlugin, doc: Document): HTMLElement {
  // 旧徽标若挂在设置窗口等其它文档，或已随窗口关闭脱离文档，必须重建，不能复用
  if (badgeEl && (badgeDoc !== doc || !badgeEl.isConnected)) disposeBadge();
  if (badgeEl) return badgeEl;

  const badge = createEl("div");
  badge.className = "line-actions-badge";
  badge.setAttribute("aria-hidden", "true");
  const button = createEl("span");
  button.className = "line-actions-button";
  badge.appendChild(button);

  // 拖拽手柄：纯视觉占位，紧挨行首标记右侧；暂不绑定任何动作
  const grip = createEl("span");
  grip.className = "line-actions-grip";
  grip.setAttribute("aria-hidden", "true");
  badge.appendChild(grip);

  badge.addEventListener("pointerdown", (event) => event.preventDefault());
  badge.addEventListener("click", (event) => {
    if (isGripTarget(event.target)) return;
    if (badgeFrom === null || badgeView === null) return;
    event.preventDefault();
    event.stopPropagation();
    closeSelectionPanel();
    openToolbar(plugin, badgeView, badgeFrom, event);
  });
  badge.addEventListener("mouseenter", (event) => {
    if (
      pointerOnGrip(event) ||
      badgeFrom === null ||
      badgeView === null ||
      plugin.settings.triggerMode !== "hover" ||
      isHoverToolbarOpenFor(badgeFrom)
    ) {
      return;
    }
    closeSelectionPanel();
    openToolbar(plugin, badgeView, badgeFrom, event, true);
  });

  appendToBody(doc, badge);
  badgeEl = badge;
  badgeDoc = doc;
  return badge;
}

/**
 * gutter 区域的右缘（正文区左缘）。易读行宽主题会把正文起点推到视口中央，
 * 直接用 coordsAtPos().left 定位会让行首徽标飘离行首；这里以 gutter 右缘作为稳定锚点。
 * gutter 隐藏或取不到几何时返回 null，调用方回退到原锚点，避免误伤其它主题。
 */
function gutterRightEdge(view: EditorView): number | null {
  const gutters = view.dom.querySelector(".cm-gutters");
  if (!gutters || gutters.nodeType !== 1) return null;
  const rect = (gutters as HTMLElement).getBoundingClientRect();
  if (rect.width === 0 || rect.height === 0) return null;
  return rect.right;
}

function showBadge(
  plugin: LineActionsPlugin,
  view: EditorView,
  from: number,
  anchorLeft: number,
  top: number,
  height: number,
): void {
  const badge = ensureBadge(plugin, view.dom.ownerDocument);
  const button = badge.firstElementChild as HTMLElement | null;
  if (button === null) return;

  const text = view.state.doc.lineAt(from).text;
  const spec = markerSpecFor(text);
  button.textContent = spec.label;
  button.className = [
    "line-actions-button",
    spec.accent ? "line-actions-button-accent" : "",
    spec.compact ? "line-actions-button-compact" : "",
  ]
    .filter(Boolean)
    .join(" ");
  const hint = t("markerHint", spec.titleFor());
  button.setAttribute("aria-label", hint);
  button.title = hint;

  badge.classList.add("is-visible");
  badge.setAttribute("aria-hidden", "false");
  const badgeWidth = badge.offsetWidth || 30;
  const badgeHeight = badge.offsetHeight || 18;
  // 横向锚点改为"正文实际起始 x"，而不是 contentDOM 的外框左边。
  // Minimal 等主题开启"易读行宽"时会给 .cm-content 加很大的左内边距：
  // 外框左边紧贴文件浏览器边框，正文却从很远的地方才开始。
  // 若按外框定位，badge 会落到编辑区之外（文件浏览器一侧），鼠标够不到就消失。
  // 同时把 left 夹在编辑器可视范围内，确保 badge 始终处于可交互的编辑区内。
  const editorRect = view.dom.getBoundingClientRect();
  // 锚点夹到 gutter 右缘 + 少量余量以内：易读行宽下正文起点被推到视口中央，
  // 不应带着徽标一起飘走；默认主题下正文起点本就贴近 gutter，clamp 不生效。
  const gutterRight = gutterRightEdge(view);
  const effectiveAnchor =
    gutterRight === null ? anchorLeft : Math.min(anchorLeft, gutterRight + 12);
  const left = Math.max(editorRect.left + 2, effectiveAnchor - badgeWidth - 2);
  badge.style.left = `${left}px`;
  badge.style.top = `${top + Math.max(0, (height - badgeHeight) / 2)}px`;

  badgeView = view;
  badgeFrom = from;
  // 走廊判定仍用真实正文起点：夹取后的锚点只用于绘制位置，
  // 走廊要覆盖到正文，鼠标从徽标移向文字时才不会中途闪掉。
  badgeAnchorLeft = anchorLeft;
}

export function createLineActionsExtension(plugin: LineActionsPlugin) {
  const badgeViewPlugin = ViewPlugin.fromClass(
    class {
      readonly doc: Document;

      constructor(readonly view: EditorView) {
        this.doc = view.dom.ownerDocument;
        this.doc.addEventListener("pointermove", this.onPointerMove);
        this.view.scrollDOM.addEventListener("scroll", this.onScroll, { passive: true });
      }

      destroy(): void {
        this.doc.removeEventListener("pointermove", this.onPointerMove);
        this.view.scrollDOM.removeEventListener("scroll", this.onScroll);
        if (badgeView === this.view) hideBadge();
      }

      update(update: ViewUpdate): void {
        if (update.docChanged && badgeView === this.view) hideBadge();
      }

      private onScroll = (): void => {
        if (badgeView === this.view) hideBadge();
      };

      private onPointerMove = (event: PointerEvent): void => {
        const view = this.view;
        // 非活跃/未显示的编辑器不参与，避免多个编辑器实例的浮层互相抢占
        if (view.dom.offsetParent === null) {
          if (badgeView === view) hideBadge();
          return;
        }
        if (view.dom.closest(".workspace-leaf.mod-active") === null) return;
        const sourceView = view.dom.closest(".markdown-source-view");
        if (sourceView && sourceView.querySelector(".cm-editor") !== view.dom) return;

        const target = event.target as HTMLElement | null;

        // 鼠标已在标记上：保持显示；hover 模式下由这里补一次打开
        // 手柄是纯装饰，命中它不打开工具栏
        if (badgeEl && target && badgeEl.contains(target)) {
          if (isGripTarget(target)) return;
          if (
            badgeFrom !== null &&
            plugin.settings.triggerMode === "hover" &&
            !isHoverToolbarOpenFor(badgeFrom)
          ) {
            closeSelectionPanel();
            openToolbar(plugin, view, badgeFrom, event, true);
          }
          return;
        }

        // 正文与浮层之间的走廊：鼠标经过时不要闪掉标记（否则无法移上去点击）。
        // 走廊覆盖"徽标 → gutter 带 → 正文起点"整段：右边界取正文起点与 gutter 右缘的较大者，
        // 避免大左内边距主题下鼠标还在行号栏就命中 !content.contains 而隐藏，够不到徽标。
        if (badgeView === view && badgeEl && badgeEl.classList.contains("is-visible")) {
          const rect = badgeEl.getBoundingClientRect();
          const textLeft = badgeAnchorLeft ?? view.contentDOM.getBoundingClientRect().left;
          const gutterRight = gutterRightEdge(view);
          const corridorRight = Math.max(textLeft, gutterRight ?? 0) + 12;
          if (
            event.clientX >= rect.left - 8 &&
            event.clientX <= corridorRight &&
            event.clientY >= rect.top - 14 &&
            event.clientY <= rect.bottom + 14
          ) {
            return;
          }
        }

        const content = view.contentDOM;
        if (target === null || target === content || !content.contains(target)) {
          if (badgeView === view) hideBadge();
          return;
        }

        let from: number;
        let anchorLeft: number;
        let anchorTop: number;
        let anchorHeight: number;

        const widget = topWidgetAt(content, target);
        if (widget) {
          // 表格/代码块/embed：源码位置只用于确定"操作哪一块"，
          // 可视位置一律取 widget 的 DOM 矩形，才能把标记画在块外侧而非单元格里
          try {
            const pos = view.posAtDOM(widget);
            from = view.state.doc.lineAt(pos).from;
          } catch {
            if (badgeView === view) hideBadge();
            return;
          }
          const rect = widget.getBoundingClientRect();
          anchorLeft = rect.left;
          anchorTop = rect.top;
          anchorHeight = Math.min(rect.height, 40);
        } else {
          const pos = view.posAtCoords({ x: event.clientX, y: event.clientY });
          if (pos === null) {
            if (badgeView === view) hideBadge();
            return;
          }
          from = view.state.doc.lineAt(pos).from;
          const coords = view.coordsAtPos(from);
          if (coords === null) {
            if (badgeView === view) hideBadge();
            return;
          }
          anchorLeft = coords.left;
          anchorTop = coords.top;
          anchorHeight = coords.bottom - coords.top || 20;
        }

        showBadge(plugin, view, from, anchorLeft, anchorTop, anchorHeight);
      };
    },
  );

  // 只保留隐藏占位，维持此前调好的 gutter 宽度与行号布局；不再渲染可见 marker
  const actionGutter = gutter({
    class: "line-actions-gutter",
    lineMarker() {
      return null;
    },
    initialSpacer: () => GUTTER_SPACER,
  });

  return [actionGutter, badgeViewPlugin];
}
