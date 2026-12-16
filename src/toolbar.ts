import type { EditorView } from "@codemirror/view";
import { Notice, setIcon } from "obsidian";
import { renderCommandIcon } from "./icon";
import type LineActionsPlugin from "./main";
import { executeCommand } from "./actions";
import { t, resolveCommandTitle, resolveCategoryLabel } from "./i18n";
import type { CommandCategory, CustomCommand, ToolbarPosition } from "./settings";
import { DEFAULT_TOOLBAR_GAP, shouldShowInsertDivider } from "./settings";

let activeToolbar: HTMLElement | null = null;
let activeCleanup: (() => void) | null = null;
let hoverCloseTimer: number | null = null;
let hoverLineFrom: number | null = null;
// 双行模式记忆当前选中的分类 id（跨多次打开保留，与选区面板一致）
let activeToolbarCategoryId: string | null = null;
// 用户点击分类进入二级菜单后锁定，避免二级区域小、鼠标滑出导致菜单快速消失
let hoverLocked = false;

export function isHoverToolbarOpenFor(from: number): boolean {
  return activeToolbar !== null && hoverLineFrom === from;
}

export function closeToolbar(): void {
  if (hoverCloseTimer !== null) {
    window.clearTimeout(hoverCloseTimer);
    hoverCloseTimer = null;
  }
  if (activeCleanup) {
    activeCleanup();
    activeCleanup = null;
  }
  if (activeToolbar) {
    activeToolbar.remove();
    activeToolbar = null;
  }
  hoverLineFrom = null;
  hoverLocked = false;
}

function scheduleHoverClose(delay: number): void {
  if (hoverCloseTimer !== null) window.clearTimeout(hoverCloseTimer);
  hoverCloseTimer = window.setTimeout(() => {
    hoverCloseTimer = null;
    closeToolbar();
  }, delay);
}

function cancelHoverClose(): void {
  if (hoverCloseTimer !== null) {
    window.clearTimeout(hoverCloseTimer);
    hoverCloseTimer = null;
  }
}

/** 以当前行的可视上下边界为锚点；取不到时用鼠标位置兜底（避免工具条压住正文） */
function lineAnchorBounds(
  view: EditorView,
  from: number,
  event: MouseEvent,
): { top: number; bottom: number } {
  try {
    const coords = view.coordsAtPos(from);
    if (
      coords &&
      Number.isFinite(coords.top) &&
      Number.isFinite(coords.bottom) &&
      coords.bottom > coords.top
    ) {
      return { top: coords.top, bottom: coords.bottom };
    }
  } catch {
    // 渲染块等特殊情况取不到坐标，走下面的鼠标兜底
  }
  return { top: event.clientY - 10, bottom: event.clientY + 10 };
}

function placeToolbar(
  toolbar: HTMLElement,
  event: MouseEvent,
  position: ToolbarPosition,
  view: EditorView,
  from: number,
  verticalGap: number,
): void {
  const margin = 6;
  const horizontalGap = 6;
  const rect = toolbar.getBoundingClientRect();
  // 横向：右侧放不下就翻到左侧
  let x = event.clientX + horizontalGap;
  if (x + rect.width > window.innerWidth - margin) {
    x = event.clientX - rect.width - horizontalGap;
  }
  if (x < margin) x = margin;

  // 纵向：按行的可视边界放置，空间不够时翻到另一侧
  const anchor = lineAnchorBounds(view, from, event);
  let y: number;
  if (position === "above") {
    y = anchor.top - rect.height - verticalGap;
    if (y < margin) y = anchor.bottom + verticalGap;
  } else {
    y = anchor.bottom + verticalGap;
    if (y + rect.height > window.innerHeight - margin) {
      y = anchor.top - rect.height - verticalGap;
    }
  }
  if (y < margin) y = margin;
  if (y + rect.height > window.innerHeight - margin) {
    y = window.innerHeight - rect.height - margin;
  }
  toolbar.style.left = `${x}px`;
  toolbar.style.top = `${y}px`;
}

export function openToolbar(
  plugin: LineActionsPlugin,
  view: EditorView,
  from: number,
  event: MouseEvent,
  hoverMode = false,
): void {
  closeToolbar();
  if (hoverMode) hoverLineFrom = from;

  const groups: { category: CommandCategory; actions: CustomCommand[] }[] = [];
  for (const category of plugin.settings.categories) {
    const actions = category.commands.filter((command) => command.enabled);
    if (actions.length > 0) groups.push({ category, actions });
  }
  if (groups.length === 0) {
    new Notice(t("noticeNoEnabled"));
    return;
  }

  const toolbar = activeDocument.createElement("div");
  toolbar.className = "line-actions-toolbar";
  toolbar.setAttribute("role", "toolbar");
  toolbar.setAttribute("aria-label", t("toolbarAria"));

  let buttons: HTMLButtonElement[] = [];
  let initialRender = true;
  let submenuHoverTimer: number | null = null;
  // 返回一级时记下鼠标位置：只有鼠标几乎没动（DOM 重建回弹）才忽略一次进入，
  // 用户真实移动到别的分类时坐标变化，正常展开二级
  let returnPoint: { x: number; y: number } | null = null;
  // 返回后延迟展开：给鼠标一段反应时间，停留够才展开目标分类
  let returnExpandTimer: number | null = null;
  let returnMoveHandler: ((event: MouseEvent) => void) | null = null;

  const cancelReturnExpand = (): void => {
    if (returnExpandTimer !== null) {
      window.clearTimeout(returnExpandTimer);
      returnExpandTimer = null;
    }
    if (returnMoveHandler) {
      document.removeEventListener("mousemove", returnMoveHandler, true);
      returnMoveHandler = null;
    }
  };

  const makeActionButton = (
    action: CustomCommand,
    variant: "toolbar" | "sel" = "toolbar",
  ): HTMLButtonElement => {
    const button = activeDocument.createElement("button");
    button.className = variant === "sel" ? "line-actions-sel-type-item" : "line-actions-toolbar-item";
    button.type = "button";
    const title = resolveCommandTitle(action.id, action.title);
    button.setAttribute("aria-label", title);
    button.setAttribute("data-tip", title);
    if (plugin.settings.commandDisplayMode === "text") {
      // 文字模式：显示命令标题；无障碍名称与悬浮提示仍是同一标题
      button.classList.add("la-text");
      if (variant === "sel") button.createSpan({ text: title });
      else button.createSpan({ cls: "line-actions-toolbar-item-label", text: title });
    } else {
      renderCommandIcon(button, action.icon);
    }
    button.addEventListener("click", (clickEvent) => {
      clickEvent.preventDefault();
      clickEvent.stopPropagation();
      executeCommand(plugin.app, view, from, action);
      closeToolbar();
      view.focus();
    });
    return button;
  };

  /** 设置按钮：一级、二级菜单末尾都显示，鼠标进入时取消任何待展开计时，避免"路过"被二级菜单打断 */
  const makeSettingsButton = (variant: "toolbar" | "sel" = "toolbar"): HTMLButtonElement => {
    const button = activeDocument.createElement("button");
    button.className = variant === "sel" ? "line-actions-sel-settings" : "line-actions-toolbar-settings";
    button.type = "button";
    button.setAttribute("aria-label", t("settingsAria"));
    setIcon(button, "settings");
    button.addEventListener("mouseenter", () => {
      if (submenuHoverTimer !== null) {
        window.clearTimeout(submenuHoverTimer);
        submenuHoverTimer = null;
      }
      cancelReturnExpand();
    });
    button.addEventListener("click", (clickEvent) => {
      clickEvent.preventDefault();
      clickEvent.stopPropagation();
      closeToolbar();
      plugin.openSettings();
    });
    return button;
  };

  const enterGroup = (group: (typeof groups)[number]): void => {
    cancelReturnExpand();
    if (submenuHoverTimer !== null) {
      window.clearTimeout(submenuHoverTimer);
      submenuHoverTimer = null;
    }
    if (hoverMode) {
      hoverLocked = true;
      cancelHoverClose();
    }
    renderGroup(group);
  };

  const renderRoot = (): void => {
    toolbar.empty();
    buttons = [];
    groups.forEach((group) => {
      const label = resolveCategoryLabel(group.category.id, group.category.label);
      const button = activeDocument.createElement("button");
      button.className = "line-actions-toolbar-category";
      button.type = "button";
      button.textContent = label;
      button.setAttribute("aria-label", t("categoryAria", label, group.actions.length));
      button.addEventListener("click", (clickEvent) => {
        clickEvent.preventDefault();
        clickEvent.stopPropagation();
        enterGroup(group);
      });
      if (plugin.settings.submenuMode === "hover") {
        // 停留时间来自设置（默认 450ms），太短会导致鼠标"路过"时误展开二级菜单
        const HOVER_DWELL = plugin.settings.hoverExpandDelay;
        // 位移超过 3px 即视为"仍在移动"，持续重置计时，只有真正停下才展开
        const MOVE_EPS_SQ = 9;
        let lastX = 0;
        let lastY = 0;
        const armExpand = (): void => {
          if (submenuHoverTimer !== null) window.clearTimeout(submenuHoverTimer);
          submenuHoverTimer = window.setTimeout(() => {
            submenuHoverTimer = null;
            enterGroup(group);
          }, HOVER_DWELL);
        };
        button.addEventListener("mouseenter", (enterEvent) => {
          if (returnPoint) {
            const dx = enterEvent.clientX - returnPoint.x;
            const dy = enterEvent.clientY - returnPoint.y;
            // 鼠标基本没动：这是返回后 DOM 重建在原位触发的进入，忽略，
            // 避免刚返回就弹回刚才那组；鼠标一旦真的移动就放行
            if (dx * dx + dy * dy < 16) return;
            returnPoint = null;
          }
          lastX = enterEvent.clientX;
          lastY = enterEvent.clientY;
          armExpand();
        });
        // hover intent：鼠标仍在移动（典型的"路过，要去点最右的设置"）时
        // 不断重置计时，只有真正停在分类上才展开二级菜单
        button.addEventListener("mousemove", (moveEvent) => {
          if (submenuHoverTimer === null) return;
          const dx = moveEvent.clientX - lastX;
          const dy = moveEvent.clientY - lastY;
          if (dx * dx + dy * dy > MOVE_EPS_SQ) {
            lastX = moveEvent.clientX;
            lastY = moveEvent.clientY;
            armExpand();
          }
        });
        button.addEventListener("mouseleave", () => {
          if (submenuHoverTimer !== null) {
            window.clearTimeout(submenuHoverTimer);
            submenuHoverTimer = null;
          }
        });
      }
      buttons.push(button);
      toolbar.appendChild(button);
    });

    // 末尾固定一个设置按钮，直接打开本插件设置
    const settingsBtn = makeSettingsButton();
    buttons.push(settingsBtn);
    toolbar.appendChild(settingsBtn);

    placeToolbar(
      toolbar,
      event,
      plugin.settings.toolbarPosition,
      view,
      from,
      plugin.settings.toolbarGap ?? DEFAULT_TOOLBAR_GAP,
    );
    if (!hoverMode || !initialRender) buttons[0]?.focus();
    initialRender = false;
  };

  const renderGroup = (group: (typeof groups)[number]): void => {
    toolbar.empty();
    buttons = [];

    const back = activeDocument.createElement("button");
    back.className = "line-actions-toolbar-back";
    back.type = "button";
    back.textContent = "‹";
    back.setAttribute("aria-label", t("backAria"));
    back.setAttribute("aria-label", t("backTip"));
    back.addEventListener("click", (clickEvent) => {
      clickEvent.preventDefault();
      clickEvent.stopPropagation();
      hoverLocked = false;
      const x = clickEvent.clientX;
      const y = clickEvent.clientY;
      // 记下返回瞬间的鼠标位置，用来区分"原地回弹"和"用户主动移向别的分类"
      returnPoint = { x, y };
      renderRoot();
      // 悬停模式下，二级的 ‹ 与一级第一个分类位置重叠，返回后鼠标常正停在某个分类上，
      // 而静止鼠标在 DOM 重建后不会产生新的 mouseenter，导致该分类无法悬停展开。
      // 主动展开鼠标下方的分类，免去"移开再移回"；但若下方正是刚退出的那一组则不展开，
      // 避免"点返回又立刻弹回"的误操作。
      if (plugin.settings.submenuMode === "hover") {
        const under = document.elementFromPoint(x, y) as HTMLElement | null;
        const category = under?.closest?.(
          ".line-actions-toolbar-category",
        ) as HTMLButtonElement | null;
        const idx = category ? buttons.indexOf(category) : -1;
        const target = idx >= 0 ? groups[idx] : undefined;
        if (target && target !== group) {
          // 不立即展开，留一段反应时间：期间鼠标移开目标分类就取消，
          // 停留到时才展开。这样用户从二级返回后若想改点别的分类，不会被强行弹回。
          cancelReturnExpand();
          const dwellMs = 550;
          const targetIndex = idx;
          returnMoveHandler = (moveEvent: MouseEvent): void => {
            const underNow = document.elementFromPoint(
              moveEvent.clientX,
              moveEvent.clientY,
            ) as HTMLElement | null;
            const catNow = underNow?.closest?.(
              ".line-actions-toolbar-category",
            ) as HTMLButtonElement | null;
            const nowIdx = catNow ? buttons.indexOf(catNow) : -1;
            // 鼠标离开了目标分类（移到别的分类或工具条外）→ 取消延迟展开，
            // 让正常的 hover / 点击逻辑接管
            if (nowIdx !== targetIndex) cancelReturnExpand();
          };
          document.addEventListener("mousemove", returnMoveHandler, true);
          returnExpandTimer = window.setTimeout(() => {
            cancelReturnExpand();
            // 到期时再次确认鼠标仍停在目标分类上，避免期间已移走却误展开
            const underNow = document.elementFromPoint(x, y) as HTMLElement | null;
            const catNow = underNow?.closest?.(
              ".line-actions-toolbar-category",
            ) as HTMLButtonElement | null;
            const nowIdx = catNow ? buttons.indexOf(catNow) : -1;
            if (nowIdx === targetIndex) enterGroup(target);
          }, dwellMs);
        }
      }
    });
    buttons.push(back);
    toolbar.appendChild(back);

    group.actions.forEach((action, index) => {
      if (shouldShowInsertDivider(group.category.id, group.actions, index)) {
        const divider = activeDocument.createElement("span");
        divider.className = "line-actions-group-divider";
        toolbar.appendChild(divider);
      }
      const button = makeActionButton(action);
      buttons.push(button);
      toolbar.appendChild(button);
    });
    // 二级菜单末尾同样放设置按钮：即使鼠标"路过"误展开了二级，也能直接点到设置
    const settingsBtn = makeSettingsButton();
    buttons.push(settingsBtn);
    toolbar.appendChild(settingsBtn);

    placeToolbar(
      toolbar,
      event,
      plugin.settings.toolbarPosition,
      view,
      from,
      plugin.settings.toolbarGap ?? DEFAULT_TOOLBAR_GAP,
    );
    buttons[0]?.focus();
  };

  /** 双行模式：填充当前分类的命令到第二行（含插入分类的竖分隔线） */
  const fillTwoRowCommands = (group: (typeof groups)[number]): void => {
    const row = toolbar.querySelector<HTMLElement>("#line-actions-toolbar-commands-row");
    if (!row) return;
    row.empty();
    group.actions.forEach((action, index) => {
      if (shouldShowInsertDivider(group.category.id, group.actions, index)) {
        const divider = activeDocument.createElement("span");
        divider.className = "line-actions-group-divider";
        row.appendChild(divider);
      }
      const button = makeActionButton(action, "sel");
      buttons.push(button);
      row.appendChild(button);
    });
  };

  /**
   * 双行模式：上排全部启用分类的标签（点击切换），下排当前分类的命令。
   * 与选区面板 renderCategoryMenu 同构；切换分类时整体重绘，buttons 数组随之重建。
   */
  const renderTwoRow = (): void => {
    toolbar.empty();
    buttons = [];
    const current = groups.find((g) => g.category.id === activeToolbarCategoryId) ?? groups[0]!;
    activeToolbarCategoryId = current.category.id;

    // 第一行：分类标签 + 末尾设置入口
    const tabsRow = activeDocument.createElement("div");
    tabsRow.className = "line-actions-sel-tabs";
    for (const group of groups) {
      const tab = activeDocument.createElement("button");
      tab.className = "line-actions-sel-tab";
      tab.type = "button";
      const label = resolveCategoryLabel(group.category.id, group.category.label);
      tab.textContent = label;
      tab.setAttribute("aria-label", label);
      if (group.category.id === current.category.id) tab.classList.add("is-active");
      tab.addEventListener("click", (clickEvent) => {
        clickEvent.preventDefault();
        clickEvent.stopPropagation();
        activeToolbarCategoryId = group.category.id;
        renderTwoRow();
      });
      buttons.push(tab);
      tabsRow.appendChild(tab);
    }
    const settingsBtn = makeSettingsButton("sel");
    buttons.push(settingsBtn);
    tabsRow.appendChild(settingsBtn);
    toolbar.appendChild(tabsRow);

    // 第二行：当前分类的命令
    const commandsRow = activeDocument.createElement("div");
    commandsRow.className = "line-actions-sel-commands";
    commandsRow.id = "line-actions-toolbar-commands-row";
    toolbar.appendChild(commandsRow);
    fillTwoRowCommands(current);

    placeToolbar(
      toolbar,
      event,
      plugin.settings.toolbarPosition,
      view,
      from,
      plugin.settings.toolbarGap ?? DEFAULT_TOOLBAR_GAP,
    );
    if (!hoverMode || !initialRender) buttons[0]?.focus();
    initialRender = false;
  };

  document.body.appendChild(toolbar);
  activeToolbar = toolbar;
  if (plugin.settings.toolbarLayout === "double") renderTwoRow();
  else renderRoot();

  const onDocMouseDown = (downEvent: MouseEvent): void => {
    if (!toolbar.contains(downEvent.target as Node)) closeToolbar();
  };
  const onKeyDown = (keyEvent: KeyboardEvent): void => {
    if (keyEvent.key === "Escape") {
      keyEvent.preventDefault();
      closeToolbar();
      view.focus();
      return;
    }
    if (keyEvent.key === "ArrowRight" || keyEvent.key === "ArrowLeft") {
      if (!toolbar.contains(document.activeElement)) return;
      keyEvent.preventDefault();
      const current = buttons.indexOf(document.activeElement as HTMLButtonElement);
      const step = keyEvent.key === "ArrowRight" ? 1 : -1;
      const next = (current + step + buttons.length) % buttons.length;
      buttons[next]?.focus();
    }
  };
  const onScroll = (): void => closeToolbar();
  const onResize = (): void => closeToolbar();

  // 悬停模式：鼠标在工具条上或 T 图标上时保持，移开后延迟关闭
  const onToolbarEnter = (): void => cancelHoverClose();
  // 二级锁定后用较长兜底延迟给足点击时间；一级仍用较短延迟，移开即收起
  const hoverLeaveDelay = (): number =>
    plugin.settings.toolbarLayout === "double" ? 600 : hoverLocked ? 2500 : 350;
  const onToolbarLeave = (): void => scheduleHoverClose(hoverLeaveDelay());
  const gutterMarker = (event.target as HTMLElement | null)?.closest?.(
    ".cm-gutterElement",
  ) as HTMLElement | null;
  const onMarkerEnter = (): void => cancelHoverClose();
  const onMarkerLeave = (): void => scheduleHoverClose(hoverLeaveDelay());

  // 延迟绑定，避免本次事件触发时立刻把浮层关掉
  window.setTimeout(() => {
    document.addEventListener("mousedown", onDocMouseDown, true);
    document.addEventListener("keydown", onKeyDown, true);
    window.addEventListener("resize", onResize);
    view.scrollDOM.addEventListener("scroll", onScroll, true);
    if (hoverMode) {
      toolbar.addEventListener("mouseenter", onToolbarEnter);
      toolbar.addEventListener("mouseleave", onToolbarLeave);
      gutterMarker?.addEventListener("mouseenter", onMarkerEnter);
      gutterMarker?.addEventListener("mouseleave", onMarkerLeave);
    }
  }, 0);

  activeCleanup = () => {
    document.removeEventListener("mousedown", onDocMouseDown, true);
    document.removeEventListener("keydown", onKeyDown, true);
    window.removeEventListener("resize", onResize);
    view.scrollDOM.removeEventListener("scroll", onScroll, true);
    toolbar.removeEventListener("mouseenter", onToolbarEnter);
    toolbar.removeEventListener("mouseleave", onToolbarLeave);
    gutterMarker?.removeEventListener("mouseenter", onMarkerEnter);
    gutterMarker?.removeEventListener("mouseleave", onMarkerLeave);
    if (submenuHoverTimer !== null) {
      window.clearTimeout(submenuHoverTimer);
      submenuHoverTimer = null;
    }
    cancelReturnExpand();
  };
}
