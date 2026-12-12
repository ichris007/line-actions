import { StateEffect, StateField } from "@codemirror/state";
import { EditorView, GutterMarker, gutter, ViewPlugin } from "@codemirror/view";
import type LineActionsPlugin from "./main";
import { t, resolveCommandTitle } from "./i18n";
import { isHoverToolbarOpenFor, openToolbar } from "./toolbar";

const setHoverLine = StateEffect.define<number | null>();

const hoverField = StateField.define<number | null>({
  create() {
    return null;
  },
  update(value, transaction) {
    for (const effect of transaction.effects) {
      if (effect.is(setHoverLine)) value = effect.value;
    }
    if (transaction.docChanged) value = null;
    return value;
  },
});

class LabelMarker extends GutterMarker {
  constructor(
    readonly label: string,
    readonly titleFor: () => string,
    readonly accent = false,
  ) {
    super();
  }

  toDOM(): Node {
    const element = activeDocument.createElement("span");
    element.className = this.accent
      ? "line-actions-button line-actions-button-accent"
      : "line-actions-button";
    element.textContent = this.label;
    const hint = t("markerHint", this.titleFor());
    element.setAttribute("aria-label", hint);
    element.title = hint;
    return element;
  }
}

/** 内置动作 id 的默认中文标题（与 settings 默认表一致），用于按当前语言解析 */
const headingTitle = (id: string, zh: string): string => resolveCommandTitle(id, zh);

const MARKERS = {
  text: new LabelMarker("T", () => t("markerText")),
  h1: new LabelMarker("H1", () => headingTitle("h1", "一级标题"), true),
  h2: new LabelMarker("H2", () => headingTitle("h2", "二级标题"), true),
  h3: new LabelMarker("H3", () => headingTitle("h3", "三级标题"), true),
  h4: new LabelMarker("H4", () => headingTitle("h4", "四级标题"), true),
  h5: new LabelMarker("H5", () => headingTitle("h5", "五级标题"), true),
  h6: new LabelMarker("H6", () => headingTitle("h6", "六级标题"), true),
  quote: new LabelMarker(">", () => headingTitle("quote", "引用")),
  bullet: new LabelMarker("·-", () => headingTitle("bullet", "无序列表")),
  number: new LabelMarker("1.", () => headingTitle("number", "有序列表")),
  todo: new LabelMarker("[ ]", () => headingTitle("todo", "任务列表")),
  code: new LabelMarker("</>", () => t("markerCode"), true),
  hr: new LabelMarker("—", () => t("markerHr")),
  table: new LabelMarker("▦", () => t("markerTable")),
  callout: new LabelMarker("!", () => t("markerCallout")),
};

function markerFor(text: string): GutterMarker {
  if (/^\s*>\s*\[!/.test(text)) return MARKERS.callout;
  if (/^\s*#{1}\s/.test(text)) return MARKERS.h1;
  if (/^\s*#{2}\s/.test(text)) return MARKERS.h2;
  if (/^\s*#{3}\s/.test(text)) return MARKERS.h3;
  if (/^\s*#{4}\s/.test(text)) return MARKERS.h4;
  if (/^\s*#{5}\s/.test(text)) return MARKERS.h5;
  if (/^\s*#{6}\s/.test(text)) return MARKERS.h6;
  if (/^\s*>\s?/.test(text)) return MARKERS.quote;
  if (/^\s*[-*+]\s+\[[ xX]\]\s/.test(text)) return MARKERS.todo;
  if (/^\s*(-{3,}|\*{3,}|_{3,})\s*$/.test(text)) return MARKERS.hr;
  if (/^\s*[-*+]\s/.test(text)) return MARKERS.bullet;
  if (/^\s*\d+\.\s/.test(text)) return MARKERS.number;
  if (/^\s*\|/.test(text)) return MARKERS.table;
  if (/^\s*`/.test(text)) return MARKERS.code;
  return MARKERS.text;
}

export function createLineActionsExtension(plugin: LineActionsPlugin) {
  const hoverTracker = ViewPlugin.fromClass(
    class {
      last: number | null = null;

      constructor(readonly view: EditorView) {}

      mousemove(event: MouseEvent): void {
        if (!plugin.settings.showOnHover) return;
        const target = event.target as HTMLElement | null;
        if (target && target.closest(".cm-gutter")) return;
        const position = this.view.posAtCoords({ x: event.clientX, y: event.clientY });
        if (position === null) return;
        const line = this.view.state.doc.lineAt(position);
        if (this.last === line.from) return;
        this.last = line.from;
        this.view.dispatch({ effects: setHoverLine.of(line.from) });
      }

      mouseleave(): void {
        this.last = null;
        this.view.dispatch({ effects: setHoverLine.of(null) });
      }
    },
    {
      eventHandlers: {
        mousemove(event: MouseEvent): void {
          this.mousemove(event);
        },
        mouseleave(): void {
          this.mouseleave();
        },
      },
    },
  );

  const actionGutter = gutter({
    class: "line-actions-gutter",
    lineMarker(view, line) {
      if (!plugin.settings.showOnHover) return null;
      const hovered = view.state.field(hoverField);
      if (hovered === null || hovered !== line.from) return null;
      return markerFor(view.state.doc.lineAt(line.from).text);
    },
    lineMarkerChange(update) {
      return (
        update.docChanged ||
        update.state.field(hoverField) !== update.startState.field(hoverField)
      );
    },
    initialSpacer: () => MARKERS.text,
    domEventHandlers: {
      mousemove(view, line, event) {
        if (!plugin.settings.showOnHover) return false;
        const hovered = view.state.field(hoverField);
        if (hovered !== line.from) {
          view.dispatch({ effects: setHoverLine.of(line.from) });
        }
        if (
          plugin.settings.triggerMode === "hover" &&
          !isHoverToolbarOpenFor(line.from)
        ) {
          openToolbar(plugin, view, line.from, event as MouseEvent, true);
        }
        return false;
      },
      mousedown(_view, _line, event) {
        event.preventDefault();
        return false;
      },
      click(view, line, event) {
        if (plugin.settings.triggerMode === "hover") return false;
        const hovered = view.state.field(hoverField);
        if (hovered === null || hovered !== line.from) return false;
        openToolbar(plugin, view, line.from, event as MouseEvent);
        return true;
      },
    },
  });

  return [hoverField, hoverTracker, actionGutter];
}
