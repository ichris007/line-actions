import { EditorView, ViewPlugin } from "@codemirror/view";
import { Notice, setIcon } from "obsidian";
import type LineActionsPlugin from "./main";
import { executeBlockCommand, executeCommand, executeWrapCommand } from "./actions";
import { renderCommandIcon } from "./icon";
import { t, resolveCommandTitle, resolveCategoryLabel } from "./i18n";
import type { CommandCategory, CustomCommand } from "./settings";
import { shouldShowInsertDivider } from "./settings";
import { closeToolbar } from "./toolbar";

/** 选区快照：面板弹出时锁定，避免点击浮层导致编辑器失焦、选区丢失 */
interface SelectionSnapshot {
  from: number;
  to: number;
  view: EditorView;
  /** 选区所在行行首，供"文本类型"里的行级命令使用 */
  lineFrom: number;
  /** 面板定位锚点（选区末尾的屏幕坐标） */
  anchorLeft: number;
  anchorTop: number;
  anchorBottom: number;
}

let activePanel: HTMLElement | null = null;
let activeCleanup: (() => void) | null = null;
let activeSnapshot: SelectionSnapshot | null = null;
let activeView: EditorView | null = null;
/** 小按钮触发模式下的浮动按钮及其独立清理函数 */
let activeTriggerButton: HTMLElement | null = null;
let triggerCleanup: (() => void) | null = null;
/** 方案 A 二级面板当前展开的分类 id；关闭面板时清空 */
let activeSelectionCategoryId: string | null = null;

/** 面板刚弹出时忽略滚动的宽限期（拖拽选区结束常伴随惯性滚动），避免刚弹出就被关掉 */
const SCROLL_GRACE_MS = 500;

/**
 * 选区两端都滚出视口时 coordsAtPos 返回 null，这里用编辑器可视区中上部作为兜底锚点，
 * 保证面板/触发按钮依然能就近弹出，而不是静默不弹。
 */
function viewportFallback(view: EditorView): {
  left: number;
  right: number;
  top: number;
  bottom: number;
} {
  const rect = view.scrollDOM.getBoundingClientRect();
  const x = rect.left + rect.width / 2;
  const y = rect.top + Math.min(rect.height / 3, 160);
  return { left: x, right: x, top: y, bottom: y };
}

export function isSelectionPanelOpen(): boolean {
  return activePanel !== null;
}

/** 供 gutter 的 hover 逻辑调用：行首工具条打开时收起选区面板，二者不同屏 */
export function closeSelectionPanel(): void {
  if (activeCleanup) {
    activeCleanup();
    activeCleanup = null;
  }
  if (activePanel) {
    activePanel.remove();
    activePanel = null;
  }
  activeSnapshot = null;
  activeView = null;
  activeSelectionCategoryId = null;
  // 小按钮与面板互斥：关闭面板时也收起小按钮
  if (triggerCleanup) {
    triggerCleanup();
    triggerCleanup = null;
  }
  if (activeTriggerButton) {
    activeTriggerButton.remove();
    activeTriggerButton = null;
  }
}

/** 取所有含启用命令的分类（方案 A：二级列出全部一级分类） */
function enabledCategories(plugin: LineActionsPlugin): CommandCategory[] {
  return plugin.settings.categories
    .map((cat) => ({
      ...cat,
      commands: cat.commands.filter((cmd) => cmd.enabled),
    }))
    .filter((cat) => cat.commands.length > 0);
}

/** 取当前启用的选区格式命令（选区格式分类里的 wrap 命令），供一级快捷按钮用 */
function wrapCommands(plugin: LineActionsPlugin): CustomCommand[] {
  const category = plugin.settings.categories.find((cat) => cat.id === "e-wrap");
  if (!category) return [];
  return category.commands.filter((cmd) => cmd.enabled && cmd.type === "wrap");
}

/** 让选区面板执行一条包裹命令，并把选区快照更新为新范围（支持连续叠加） */
function runWrap(command: CustomCommand): void {
  const snap = activeSnapshot;
  if (!snap) return;
  const next = executeWrapCommand(snap.view, snap.from, snap.to, command);
  if (next) {
    activeSnapshot = { ...snap, from: next.from, to: next.to };
  }
  // 执行后不关闭面板：用户可连续点多个格式；选区保持在新文本上
  snap.view.focus();
}

/** 让选区面板执行一条多行块命令：用快照的精确选区，执行后关闭面板 */
function runBlockCommand(plugin: LineActionsPlugin, command: CustomCommand): void {
  const snap = activeSnapshot;
  if (!snap) return;
  executeBlockCommand(snap.view, snap.from, snap.to, command);
  closeSelectionPanel();
  snap.view.focus();
}

/** 让选区面板执行一条行级命令（作用于选区所在行） */
function runLineCommand(plugin: LineActionsPlugin, command: CustomCommand): void {
  const snap = activeSnapshot;
  if (!snap) return;
  executeCommand(plugin.app, snap.view, snap.lineFrom, command);
  closeSelectionPanel();
  snap.view.focus();
}

/**
 * 面板定位：默认放在选区下方、左对齐选区起点；越界翻边。
 * 行首工具条与选区面板互斥且不会同屏，无需做几何避让。
 */
function placePanel(
  panel: HTMLElement,
  anchorLeft: number,
  anchorTop: number,
  anchorBottom: number,
): void {
  const margin = 6;
  const gap = 6;
  // 先挂到文档后再量尺寸（此时 left/top 尚未设置，getBoundingClientRect 拿宽高即可）
  const rect = panel.getBoundingClientRect();
  const width = rect.width;
  const height = rect.height;

  let x = anchorLeft;
  if (x + width > window.innerWidth - margin) x = window.innerWidth - width - margin;
  if (x < margin) x = margin;

  let y = anchorBottom + gap;
  if (y + height > window.innerHeight - margin) {
    y = anchorTop - height - gap;
  }
  if (y < margin) y = margin;

  // style.left/top 是动态计算值，非固定内联样式；与行首工具条同一套定位写法
  panel.style.left = `${x}px`;
  panel.style.top = `${y}px`;
}

/**
 * 构造一个选区命令按钮。
 * @param onRun 点击后的执行逻辑；wrap 走 runWrap（不关面板、支持叠加），其余执行后关闭
 * @param asText 是否按全局设置显示文字而非图标
 * @param cls 附加 class（一级快捷按钮 / 二级分类命令用不同样式）
 */
function makeCommandButton(
  command: CustomCommand,
  onRun: () => void,
  asText: boolean,
  cls = "line-actions-sel-item",
): HTMLButtonElement {
  const button = activeDocument.createElement("button");
  button.className = cls;
  button.type = "button";
  const title = resolveCommandTitle(command.id, command.title);
  button.setAttribute("aria-label", title);
  button.title = title;
  if (asText) {
    button.classList.add("la-text");
    button.createSpan({ text: title });
  } else {
    renderCommandIcon(button, command.icon);
  }
  button.addEventListener("mousedown", (e) => e.preventDefault());
  button.addEventListener("click", (e) => {
    e.preventDefault();
    e.stopPropagation();
    onRun();
  });
  return button;
}

/** 渲染后统一用快照锚点重新定位（面板内容变化后宽高会变） */
function relocate(): void {
  if (activePanel && activeSnapshot) {
    placePanel(
      activePanel,
      activeSnapshot.anchorLeft,
      activeSnapshot.anchorTop,
      activeSnapshot.anchorBottom,
    );
  }
}

/** 构造"更多命令"按钮：点击进入方案 A 的全分类二级面板 */
function makeMoreButton(plugin: LineActionsPlugin): HTMLButtonElement {
  const button = activeDocument.createElement("button");
  button.className = "line-actions-sel-type";
  button.type = "button";
  button.setAttribute("aria-label", t("selectionTypeTip"));
  button.title = t("selectionTypeTip");
  button.createSpan({ cls: "line-actions-sel-type-label", text: t("selectionTypeBtn") });
  const arrow = button.createSpan({ cls: "line-actions-sel-type-arrow" });
  setIcon(arrow, "chevron-down");
  button.addEventListener("mousedown", (e) => e.preventDefault());
  button.addEventListener("click", (e) => {
    e.preventDefault();
    e.stopPropagation();
    renderCategoryMenu(plugin);
  });
  return button;
}

/** 渲染一级：更多命令按钮 + 横排格式快捷按钮（wrap） */
function renderRoot(plugin: LineActionsPlugin): void {
  const panel = activePanel;
  if (!panel) return;
  activeSelectionCategoryId = null;
  panel.empty();

  panel.appendChild(makeMoreButton(plugin));

  const divider = activeDocument.createElement("span");
  divider.className = "line-actions-sel-divider";
  panel.appendChild(divider);

  const commands = wrapCommands(plugin);
  if (commands.length === 0) {
    panel.createSpan({ cls: "line-actions-sel-empty", text: t("noCommands") });
  }
  const asText = plugin.settings.commandDisplayMode === "text";
  for (const command of commands) {
    panel.appendChild(makeCommandButton(command, () => runWrap(command), asText));
  }

  relocate();
}

/**
 * 渲染二级（方案 A）：上排是全部启用分类的标签，下排是当前分类的命令。
 * - wrap 命令：走 runWrap，保留快照并支持连续叠加，不关闭面板；
 * - 其它命令：作用于选区所在行，执行后关闭面板。
 */
/** 构造二级面板分类行最右侧的设置按钮，点击打开插件设置 */
function makeSettingsButton(plugin: LineActionsPlugin): HTMLButtonElement {
  const button = activeDocument.createElement("button");
  button.className = "line-actions-sel-settings";
  button.type = "button";
  button.setAttribute("aria-label", t("settingsAria"));
  button.title = t("settingsAria");
  setIcon(button, "settings");
  button.addEventListener("mousedown", (e) => e.preventDefault());
  button.addEventListener("click", (e) => {
    e.preventDefault();
    e.stopPropagation();
    closeSelectionPanel();
    plugin.openSettings();
  });
  return button;
}

function renderCategoryMenu(plugin: LineActionsPlugin): void {
  const panel = activePanel;
  if (!panel) return;
  panel.empty();

  // 第一行：返回 + 分类标签
  const tabsRow = activeDocument.createElement("div");
  tabsRow.className = "line-actions-sel-tabs";

  const back = activeDocument.createElement("button");
  back.className = "line-actions-sel-back";
  back.type = "button";
  back.setAttribute("aria-label", t("selectionBackTip"));
  back.title = t("selectionBackTip");
  setIcon(back, "arrow-left");
  back.addEventListener("mousedown", (e) => e.preventDefault());
  back.addEventListener("click", (e) => {
    e.preventDefault();
    e.stopPropagation();
    renderRoot(plugin);
  });
  tabsRow.appendChild(back);

  const categories = enabledCategories(plugin);
  if (categories.length === 0) {
    tabsRow.createSpan({ cls: "line-actions-sel-empty", text: t("noCommands") });
    tabsRow.appendChild(makeSettingsButton(plugin));
    panel.appendChild(tabsRow);
    relocate();
    return;
  }

  // 记忆上次选中的分类；失效时回退到第一个（上面已确保 categories 非空）
  const current =
    categories.find((cat) => cat.id === activeSelectionCategoryId) ?? categories[0]!;
  activeSelectionCategoryId = current.id;

  const tabButtons: HTMLButtonElement[] = [];
  for (const category of categories) {
    const tab = activeDocument.createElement("button");
    tab.className = "line-actions-sel-tab";
    tab.type = "button";
    const label = resolveCategoryLabel(category.id, category.label);
    tab.textContent = label;
    tab.setAttribute("aria-label", label);
    if (category.id === current.id) tab.classList.add("is-active");
    tab.addEventListener("mousedown", (e) => e.preventDefault());
    tab.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      activeSelectionCategoryId = category.id;
      tabButtons.forEach((b) => b.classList.remove("is-active"));
      tab.classList.add("is-active");
      renderCategoryCommands(plugin, category);
      relocate();
    });
    tabButtons.push(tab);
    tabsRow.appendChild(tab);
  }
  // 分类行最右侧的设置入口（margin-left:auto 推到末端）
  tabsRow.appendChild(makeSettingsButton(plugin));
  panel.appendChild(tabsRow);

  // 第二行：当前分类的命令
  const commandsRow = activeDocument.createElement("div");
  commandsRow.className = "line-actions-sel-commands";
  commandsRow.id = "line-actions-sel-commands-row";
  panel.appendChild(commandsRow);
  fillCategoryCommands(plugin, commandsRow, current);

  relocate();
}

/** 切换分类时只重建命令行，分类标签行保持不动 */
function renderCategoryCommands(plugin: LineActionsPlugin, category: CommandCategory): void {
  const commandsRow = activePanel?.querySelector("#line-actions-sel-commands-row") as HTMLElement | null;
  if (!commandsRow) return;
  commandsRow.empty();
  fillCategoryCommands(plugin, commandsRow, category);
}

/** 填充某分类的命令到命令行容器 */
function fillCategoryCommands(
  plugin: LineActionsPlugin,
  row: HTMLElement,
  category: CommandCategory,
): void {
  const asText = plugin.settings.commandDisplayMode === "text";
  category.commands.forEach((command, index) => {
    if (shouldShowInsertDivider(category.id, category.commands, index)) {
      const divider = activeDocument.createElement("span");
      divider.className = "line-actions-group-divider";
      row.appendChild(divider);
    }
    const onRun = (): void => {
      if (command.type === "wrap") {
        runWrap(command);
      } else if (command.type === "block") {
        runBlockCommand(plugin, command);
      } else {
        runLineCommand(plugin, command);
      }
    };
    row.appendChild(makeCommandButton(command, onRun, asText, "line-actions-sel-type-item"));
  });
}

/**
 * 小按钮触发模式：选中文字后在选区末尾显示一个小按钮，点一下才弹面板。
 * 小按钮同样锁定选区快照，mousedown 阻止默认行为以保住选区。
 */
function showTriggerButton(
  plugin: LineActionsPlugin,
  view: EditorView,
  from: number,
  to: number,
): void {
  const clampedTo = Math.min(to, view.state.doc.length);
  if (from < 0 || clampedTo <= from) return;
  const coords =
    view.coordsAtPos(clampedTo) ?? view.coordsAtPos(from) ?? viewportFallback(view);

  // 与面板/旧按钮互斥
  closeSelectionPanel();
  closeToolbar();

  const button = activeDocument.createElement("button");
  button.className = "line-actions-sel-trigger";
  button.type = "button";
  button.setAttribute("aria-label", t("selectionTriggerTip"));
  button.title = t("selectionTriggerTip");
  // 用基础图标确保低版本也能渲染出图形，避免只剩一个空方框
  setIcon(button, "pencil");
  button.style.left = `${Math.min(coords.right + 4, window.innerWidth - 34)}px`;
  button.style.top = `${coords.bottom + 2}px`;
  button.addEventListener("mousedown", (e) => e.preventDefault());
  button.addEventListener("click", (e) => {
    e.preventDefault();
    e.stopPropagation();
    closeSelectionPanel();
    openSelectionPanel(plugin, view, from, clampedTo);
  });
  activeDocument.body.appendChild(button);
  activeTriggerButton = button;

  window.setTimeout(() => {
    if (activeTriggerButton !== button) return;
    const onDocMouseDown = (down: MouseEvent): void => {
      if (!button.contains(down.target as Node)) closeSelectionPanel();
    };
    const onKeyDown = (key: KeyboardEvent): void => {
      if (key.key === "Escape") closeSelectionPanel();
    };
    const openedAt = Date.now();
    const onScroll = (): void => {
      if (Date.now() - openedAt < SCROLL_GRACE_MS) return;
      closeSelectionPanel();
    };
    const onResize = (): void => closeSelectionPanel();
    document.addEventListener("mousedown", onDocMouseDown, true);
    document.addEventListener("keydown", onKeyDown, true);
    window.addEventListener("resize", onResize);
    view.scrollDOM.addEventListener("scroll", onScroll, true);
    triggerCleanup = () => {
      document.removeEventListener("mousedown", onDocMouseDown, true);
      document.removeEventListener("keydown", onKeyDown, true);
      window.removeEventListener("resize", onResize);
      view.scrollDOM.removeEventListener("scroll", onScroll, true);
    };
  }, 0);
}

/**
 * 打开选区面板。
 * @param view 编辑器视图
 * @param from/to 选区位置快照
 */
export function openSelectionPanel(
  plugin: LineActionsPlugin,
  view: EditorView,
  from: number,
  to: number,
): void {
  if (!plugin.settings.selectionEnabled) return;
  // 选区有效性检查
  const clampedTo = Math.min(to, view.state.doc.length);
  if (from < 0 || clampedTo <= from) {
    new Notice(t("noticeEmptySelection"));
    return;
  }

  // 计算选区末尾的屏幕坐标作为定位锚点
  const endCoords =
    view.coordsAtPos(clampedTo) ?? view.coordsAtPos(from) ?? viewportFallback(view);
  const startCoords = view.coordsAtPos(from) ?? endCoords;

  closeSelectionPanel();
  // 行首工具条与选区面板互斥：打开选区面板时先收起行首工具条
  closeToolbar();

  const lineFrom = view.state.doc.lineAt(from).from;
  activeSnapshot = {
    from,
    to: clampedTo,
    view,
    lineFrom,
    anchorLeft: startCoords.left,
    anchorTop: endCoords.top,
    anchorBottom: endCoords.bottom,
  };
  activeView = view;

  const panel = activeDocument.createElement("div");
  panel.className = "line-actions-selection-panel";
  panel.setAttribute("role", "toolbar");
  panel.setAttribute("aria-label", t("cardSelection"));
  activeDocument.body.appendChild(panel);
  activePanel = panel;

  renderRoot(plugin);

  // 事件绑定：点外部 / Esc / 滚动 / 缩放时关闭。延迟绑定，避免本次 mouseup 立刻关掉。
  window.setTimeout(() => {
    if (activePanel !== panel) return;
    const onDocMouseDown = (down: MouseEvent): void => {
      if (!panel.contains(down.target as Node)) closeSelectionPanel();
    };
    const onKeyDown = (key: KeyboardEvent): void => {
      if (key.key === "Escape") {
        key.preventDefault();
        closeSelectionPanel();
        view.focus();
      }
    };
    const openedAt = Date.now();
    const onScroll = (): void => {
      if (Date.now() - openedAt < SCROLL_GRACE_MS) return;
      closeSelectionPanel();
    };
    const onResize = (): void => closeSelectionPanel();

    document.addEventListener("mousedown", onDocMouseDown, true);
    document.addEventListener("keydown", onKeyDown, true);
    window.addEventListener("resize", onResize);
    view.scrollDOM.addEventListener("scroll", onScroll, true);

    activeCleanup = () => {
      document.removeEventListener("mousedown", onDocMouseDown, true);
      document.removeEventListener("keydown", onKeyDown, true);
      window.removeEventListener("resize", onResize);
      view.scrollDOM.removeEventListener("scroll", onScroll, true);
    };
  }, 0);
}

/**
 * CM6 扩展：监听鼠标松开时的选区变化，选中文字后弹面板。
 * 只在"选完"（mouseup / keyup 方向键）时弹，拖拽过程中不弹。
 */
export function createSelectionExtension(plugin: LineActionsPlugin) {
  return ViewPlugin.fromClass(
    class {
      /** 本次鼠标拖拽是否从本编辑器内开始（用于判断编辑器外松手是否属于选区操作） */
      private dragFromEditor = false;

      /**
       * 拖拽期间持续记录的最新选区快照。
       * 从下往上拖到编辑器外松手时，失焦会让 CM6 选区被清空、原生选区起点也落在编辑器外，
       * 两条实时路径都失效；这份在编辑器内记录的快照是最后可靠的来源。
       */
      private dragSelection: { from: number; to: number } | null = null;

      /** CM6 每次状态更新时记录拖拽中的选区（此刻选区尚未被失焦清空） */
      update(): void {
        if (!this.dragFromEditor) return;
        const sel = this.view.state.selection.main;
        if (!sel.empty) this.dragSelection = { from: sel.from, to: sel.to };
      }

      /**
       * 同步解析当前选区，优先级：
       * 1) CM6 当前选区（拖拽中 / 编辑器内松手，最新）；
       * 2) 拖拽期间快照（编辑器外松手、选区已被失焦清空）；
       * 3) 原生 DOM 选区兜底（两端点分别映射，一端落在编辑器外不致全盘失败）。
       */
      private resolveSelectionNow(): { from: number; to: number } | null {
        const sel = this.view.state.selection.main;
        if (!sel.empty) return { from: sel.from, to: sel.to };
        if (this.dragSelection) return this.dragSelection;
        try {
          const domSel = activeDocument.getSelection();
          if (domSel && domSel.rangeCount > 0 && !domSel.isCollapsed) {
            const range = domSel.getRangeAt(0);
            let from = -1;
            let to = -1;
            try {
              from = this.view.posAtDOM(range.startContainer, range.startOffset);
            } catch {
              // 起点在编辑器外，忽略该端点
            }
            try {
              to = this.view.posAtDOM(range.endContainer, range.endOffset);
            } catch {
              // 终点在编辑器外，忽略该端点
            }
            if (from >= 0 && to >= 0 && from !== to) {
              return { from: Math.min(from, to), to: Math.max(from, to) };
            }
          }
        } catch {
          // 原生选区整体不可用，忽略
        }
        return null;
      }

      /**
       * defer=false 用于编辑器外松手：立即读取选区，避免延迟一帧时被失焦清空。
       */
      private handleSelection(defer = true): void {
        if (!plugin.settings.selectionEnabled) return;
        const run = (): void => {
          if (!plugin.settings.selectionEnabled) return;
          const range = this.resolveSelectionNow();
          if (!range) return; // 没有选区不弹（清空选区交给浮层自己的关闭逻辑）
          if (plugin.settings.selectionTrigger === "button") {
            showTriggerButton(plugin, this.view, range.from, range.to);
          } else {
            openSelectionPanel(plugin, this.view, range.from, range.to);
          }
        };
        if (defer) window.setTimeout(run, 0); // 编辑器内：等 CM6 更新选区
        else run(); // 编辑器外：同步读取
      }

      /** 编辑器外松手：起点在本编辑器内则立即弹面板 */
      private readonly onWindowMouseUp = (event: MouseEvent): void => {
        const fromEditor = this.dragFromEditor;
        this.dragFromEditor = false;
        if (!fromEditor) return;
        const target = event.target as Node | null;
        // 松手落在编辑器内：交给 CM6 的 mouseup 处理，避免重复弹面板
        if (target && this.view.dom.contains(target)) {
          this.dragSelection = null;
          return;
        }
        this.handleSelection(false);
        // 快照消费后清掉，避免下次普通点击（无拖拽）误用陈旧选区
        this.dragSelection = null;
      };

      /** 记录按下起点：只有从编辑器内开始的拖拽，其编辑器外松手才当选区处理 */
      private readonly onWindowMouseDown = (event: MouseEvent): void => {
        const target = event.target as Node | null;
        this.dragFromEditor = !!(target && this.view.dom.contains(target));
        // 新一次按下即作废上一轮快照（编辑器外按下时无需保留）
        this.dragSelection = null;
      };

      constructor(readonly view: EditorView) {
        window.addEventListener("mousedown", this.onWindowMouseDown, true);
        window.addEventListener("mouseup", this.onWindowMouseUp, true);
      }

      destroy(): void {
        window.removeEventListener("mousedown", this.onWindowMouseDown, true);
        window.removeEventListener("mouseup", this.onWindowMouseUp, true);
      }

      mouseup(): void {
        this.handleSelection();
      }
    },
    {
      eventHandlers: {
        mouseup(_event: MouseEvent): void {
          this.mouseup();
        },
        keyup(event: KeyboardEvent): void {
          // Shift + 方向键的键盘选区，松开方向键时同样弹出
          if (event.shiftKey && event.key.startsWith("Arrow")) {
            this.mouseup();
          }
        },
      },
    },
  );
}

/** 让命令面板命令也能从当前选区打开面板（复用 main.ts 的 view 定位） */
export function openSelectionPanelForView(plugin: LineActionsPlugin, view: EditorView): boolean {
  const sel = view.state.selection.main;
  if (sel.empty) return false;
  openSelectionPanel(plugin, view, sel.from, sel.to);
  return true;
}
