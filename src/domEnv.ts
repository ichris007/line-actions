import type { EditorView } from "@codemirror/view";

/**
 * 编辑器所属窗口环境。
 *
 * Obsidian 1.13.4 起「设置」默认在新窗口打开；1.16.2 中全局 activeDocument
 * 会持续指向设置窗口的 document（即使焦点回到主窗口也不会自动切回）。
 * 把浮层宿主或全局事件绑到 activeDocument 上，会导致主窗口的行首徽标/工具栏
 * 失效，且关闭设置窗口后不自愈。所有浮层一律以编辑器自身 DOM 所在的
 * document / defaultView 为准。
 */
export interface ViewEnv {
  doc: Document;
  win: Window;
}

export function viewEnv(view: EditorView): ViewEnv {
  const doc = view.dom.ownerDocument;
  const win = doc.defaultView ?? window;
  return { doc, win };
}

/** 把浮层挂到指定文档的 body；跨 popout 窗口时显式 adopt，保证 ownerDocument 一致 */
export function appendToBody(doc: Document, el: HTMLElement): void {
  doc.adoptNode(el);
  doc.body.appendChild(el);
}
