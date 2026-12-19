import type { EditorView } from "@codemirror/view";
import {
  App,
  MarkdownView,
  Modal,
  Plugin,
  PluginSettingTab,
  Setting,
  getIconIds,
  setIcon,
  type Command,
  type Editor,
  type SliderComponent,
} from "obsidian";
import { registerEditorContextMenu } from "./contextMenu";
import { createLineActionsExtension, disposeBadge } from "./gutter";
import { LineActionsSlashSuggest, closeSlashMenu } from "./slash";
import { createSlashHintExtension, refreshSlashHint } from "./slashHint";
import { closeToolbar, openToolbar } from "./toolbar";
import {
  closeSelectionPanel,
  createSelectionExtension,
  openSelectionPanelForView,
} from "./selection";
import { BUILTIN_RUNNERS, resolveCommand } from "./actions";
import {
  t,
  setLocale,
  commandTypeLabel,
  blockActionLabel,
  resolveCommandTitle,
  resolveCategoryLabel,
  type Locale,
} from "./i18n";
import { renderCommandIcon } from "./icon";
import {
  BUILTIN_LABELS,
  BLOCK_ACTION_IDS,
  DEFAULT_SETTINGS,
  DEFAULT_HOVER_EXPAND_DELAY,
  DEFAULT_TOOLBAR_GAP,
  DEFAULT_SELECTION_TOOLBAR_LIMIT,
  RECENT_LIMIT_OPTIONS,
  DEFAULT_RECENT_LIMIT,
  HOVER_EXPAND_DELAY_MAX,
  HOVER_EXPAND_DELAY_MIN,
  SELECTION_TOOLBAR_LIMIT_MAX,
  SELECTION_TOOLBAR_LIMIT_MIN,
  TOOLBAR_GAP_MAX,
  TOOLBAR_GAP_MIN,
  migrateSettings,
  moveItem,
  restoreDefaultOrder,
  type CommandDisplayMode,
  type CommandType,
  type CustomCommand,
  type LineActionsSettings,
  type SubmenuMode,
  type ToolbarLayout,
  type ToolbarPosition,
  type TriggerMode,
} from "./settings";

export default class LineActionsPlugin extends Plugin {
  settings: LineActionsSettings = { ...DEFAULT_SETTINGS };
  private paletteCommands: { command: Command; label: () => string }[] = [];
  private slashSuggest: LineActionsSlashSuggest | null = null;

  async onload(): Promise<void> {
    await this.loadSettings();
    this.registerEditorExtension(createLineActionsExtension(this));
    this.registerEditorExtension(createSelectionExtension(this));
    this.registerEditorExtension(createSlashHintExtension(this));
    this.slashSuggest = new LineActionsSlashSuggest(this);
    this.registerEditorSuggest(this.slashSuggest);
    registerEditorContextMenu(this);
    this.addSettingTab(new LineActionsSettingTab(this.app, this));
    this.registerPaletteCommands();
    // 插件禁用/重载后，让已打开的编辑器重新应用扩展配置（含行首浮层 ViewPlugin）。
    this.app.workspace.onLayoutReady(() => this.app.workspace.updateOptions());
  }

  onunload(): void {
    closeToolbar();
    closeSelectionPanel();
    closeSlashMenu();
    disposeBadge();
  }

  async loadSettings(): Promise<void> {
    this.settings = migrateSettings(await this.loadData());
    setLocale(this.settings.locale);
  }

  async saveSettings(): Promise<void> {
    await this.saveData(this.settings);
  }

  /** 注册命令面板命令；名称通过 t() 取当前语言，默认跟随系统 */
  private registerPaletteCommands(): void {
    const openSettings = this.addCommand({
      id: "open-settings",
      name: t("paletteOpenSettings"),
      icon: "settings",
      callback: () => this.openSettings(),
    });
    const openToolbarCommand = this.addCommand({
      id: "open-current-line-toolbar",
      name: t("paletteOpenToolbar"),
      icon: "list",
      editorCheckCallback: (checking, editor, ctx) => {
        if (!(ctx instanceof MarkdownView)) return false;
        const target = this.getToolbarTarget(editor, ctx);
        if (!target) return false;
        if (!checking) {
          target.view.focus();
          openToolbar(this, target.view, target.from, target.event);
        }
        return true;
      },
    });
    const openSelectionCommand = this.addCommand({
      id: "open-selection-panel",
      name: t("paletteOpenSelection"),
      icon: "text-cursor-input",
      editorCheckCallback: (checking, editor, ctx) => {
        if (!(ctx instanceof MarkdownView)) return false;
        if (editor.getCursor("from").line === editor.getCursor("to").line &&
            editor.getCursor("from").ch === editor.getCursor("to").ch) return false;
        if (!checking) {
          const cm = (ctx.editor as unknown as { cm?: EditorView }).cm;
          if (cm) openSelectionPanelForView(this, cm);
        }
        return true;
      },
    });
    this.paletteCommands = [
      { command: openSettings, label: () => t("paletteOpenSettings") },
      { command: openToolbarCommand, label: () => t("paletteOpenToolbar") },
      { command: openSelectionCommand, label: () => t("paletteOpenSelection") },
    ];
  }

  /** 打开本插件设置页，复用工具条设置按钮与命令面板 */
  openSettings(): void {
    const appWithSetting = this.app as unknown as {
      setting?: { open: () => void; openTabById: (id: string) => void };
    };
    if (appWithSetting.setting?.open && appWithSetting.setting.openTabById) {
      appWithSetting.setting.open();
      appWithSetting.setting.openTabById(this.manifest.id);
    }
  }

  /** 从当前光标位置生成锚点事件：命令面板/快捷键触发时工具条就近弹在光标旁 */
  private getToolbarTarget(
    editor: Editor,
    view: MarkdownView,
  ): { view: EditorView; from: number; event: MouseEvent } | null {
    const cm = (view.editor as unknown as { cm?: EditorView }).cm;
    if (!cm) return null;
    const cursor = editor.getCursor("from");
    const from = editor.posToOffset({ line: cursor.line, ch: 0 });
    // 以光标实际位置为锚点（就地弹出）；拿不到时回退到行首
    const cursorOffset = editor.posToOffset(cursor);
    const anchor = cm.coordsAtPos(cursorOffset) ?? cm.coordsAtPos(from);
    if (!anchor) return null;
    return {
      view: cm,
      from,
      event: new MouseEvent("click", {
        clientX: anchor.left,
        clientY: anchor.bottom,
      }),
    };
  }

  /** 插件语言切换后同步命令面板里的命令名 */
  private refreshCommandNames(): void {
    for (const item of this.paletteCommands) {
      item.command.name = `${this.manifest.name}: ${item.label()}`;
    }
  }

  /** 切换界面语言：应用到全局并重建已打开的设置面板与工具条 */
  applyLocale(locale: Locale): void {
    this.settings.locale = locale;
    setLocale(locale);
    closeToolbar();
    closeSelectionPanel();
    this.refreshCommandNames();
    this.slashSuggest?.refreshInstructions();
    refreshSlashHint(this);
    void this.saveSettings();
  }
}

type SettingsSection = "general" | "commands" | "about";

function settingsNav(): { id: SettingsSection; label: string; icon: string }[] {
  return [
    { id: "general", label: t("navGeneral"), icon: "settings" },
    { id: "commands", label: t("navCommands"), icon: "list" },
    { id: "about", label: t("navAbout"), icon: "info" },
  ];
}

function uid(prefix: string): string {
  return prefix + "-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 7);
}

/** 交换数组两项，带越界判空（noUncheckedIndexedAccess） */
function swap<T>(arr: T[], i: number, j: number): void {
  const a = arr[i];
  const b = arr[j];
  if (a === undefined || b === undefined) return;
  arr[i] = b;
  arr[j] = a;
}

/** 拖拽排序会话：id 区分不同列表（分类/各分类命令行），index 是被拖动项在自身列表中的下标 */
let dragSessionSeq = 0;
const dragFromStore: { id: number | null; index: number | null } = { id: null, index: null };

class LineActionsSettingTab extends PluginSettingTab {
  private contentEl: HTMLElement | null = null;
  private activeSection: SettingsSection = "general";
  /** 命令分类的折叠状态；未记录的按「默认折叠」处理 */
  private groupCollapsed: Record<string, boolean> = {};

  constructor(app: App, private plugin: LineActionsPlugin) {
    super(app, plugin);
  }

  private isGroupCollapsed(groupId: string): boolean {
    return this.groupCollapsed[groupId] ?? true;
  }

  display(): void {
    this.buildUI(this.containerEl);
  }

  /** 就地重建整个面板 */
  private rebuild(): void {
    if (this.contentEl) this.buildUI(this.contentEl);
  }

  private buildUI(containerEl: HTMLElement): void {
    this.contentEl = containerEl;
    containerEl.empty();
    containerEl.addClass("line-actions-settings");
    this.renderNav(containerEl);
    const body = containerEl.createDiv({ cls: "la-settings-body" });
    if (this.activeSection === "general") this.renderGeneral(body);
    else if (this.activeSection === "commands") this.renderCommands(body);
    else this.renderAbout(body);
  }

  /** 顶部图标标签栏 */
  private renderNav(containerEl: HTMLElement): void {
    const nav = containerEl.createDiv({ cls: "la-settings-nav", attr: { role: "tablist" } });
    for (const section of settingsNav()) {
      const isActive = section.id === this.activeSection;
      const item = nav.createEl("button", {
        cls: isActive ? "la-settings-nav-item is-active" : "la-settings-nav-item",
        attr: {
          type: "button", role: "tab", title: section.label,
          "aria-selected": isActive ? "true" : "false",
        },
      });
      setIcon(item.createSpan({ cls: "la-settings-nav-icon" }), section.icon);
      item.createSpan({ cls: "la-settings-nav-label", text: section.label });
      item.addEventListener("click", () => {
        if (this.activeSection === section.id) return;
        this.activeSection = section.id;
        this.rebuild();
      });
    }
  }

  /** 常规设置 */
  private renderGeneral(body: HTMLElement): void {
    // 插件语言：单独一组，不放进行首工具栏
    const langCard = body.createDiv({ cls: "la-settings-card" });
    langCard.createDiv({ cls: "la-settings-card-caption", text: t("cardLanguage") });
    const langRows = langCard.createDiv({ cls: "la-settings-rows" });
    this.row(langRows, {
      title: t("setLocale"),
      desc: t("descLocale"),
      fill: (control) => {
        new Setting(control).addDropdown((dropdown) =>
          dropdown
            .addOption("auto", t("localeAuto"))
            .addOption("zh", t("localeZh"))
            .addOption("en", t("localeEn"))
            .setValue(this.plugin.settings.locale ?? "auto")
            .onChange((value) => {
              this.plugin.applyLocale(value as Locale);
              this.rebuild();
            }),
        );
      },
    });

    // 行首工具栏
    const card = body.createDiv({ cls: "la-settings-card" });
    card.createDiv({ cls: "la-settings-card-caption", text: t("cardToolbar") });
    const rows = card.createDiv({ cls: "la-settings-rows" });

    // 工具条显示位置
    this.row(rows, {
      title: t("setToolbarPos"),
      desc: t("descToolbarPos"),
      fill: (control) => {
        new Setting(control).addDropdown((dropdown) =>
          dropdown
            .addOption("below", t("optBelow"))
            .addOption("above", t("optAbove"))
            .setValue(this.plugin.settings.toolbarPosition)
            .onChange(async (value) => {
              this.plugin.settings.toolbarPosition = value as ToolbarPosition;
              await this.plugin.saveSettings();
            }),
        );
      },
    });
    // 工具条与文字间距（滑块 + 数字输入）
    this.row(rows, {
      title: t("setToolbarGap"),
      desc: t("descToolbarGap"),
      fill: (control) => {
        const current = (): number => {
          const value = this.plugin.settings.toolbarGap;
          return typeof value === "number" && Number.isFinite(value)
            ? Math.min(TOOLBAR_GAP_MAX, Math.max(TOOLBAR_GAP_MIN, value))
            : DEFAULT_TOOLBAR_GAP;
        };
        let sliderComponent: SliderComponent | null = null;
        const numberInput = control.createEl("input", {
          type: "number",
          cls: "la-gap-number",
        });
        numberInput.min = String(TOOLBAR_GAP_MIN);
        numberInput.max = String(TOOLBAR_GAP_MAX);
        numberInput.step = "1";
        numberInput.value = String(current());

        const apply = async (raw: number, syncSlider: boolean): Promise<void> => {
          if (!Number.isFinite(raw)) {
            numberInput.value = String(current());
            return;
          }
          const value = Math.min(TOOLBAR_GAP_MAX, Math.max(TOOLBAR_GAP_MIN, Math.round(raw)));
          this.plugin.settings.toolbarGap = value;
          numberInput.value = String(value);
          if (syncSlider) sliderComponent?.setValue(value);
          await this.plugin.saveSettings();
        };

        new Setting(control).addSlider((slider) => {
          sliderComponent = slider;
          slider
            .setLimits(TOOLBAR_GAP_MIN, TOOLBAR_GAP_MAX, 1)
            .setValue(current())
            .setDynamicTooltip()
            .onChange((value) => {
              void apply(value, false);
            });
        });
        numberInput.addEventListener("change", () => {
          void apply(Number(numberInput.value), true);
        });
      },
    });
    // 行首工具栏布局
    this.row(rows, {
      title: t("setToolbarLayout"),
      desc: t("descToolbarLayout"),
      fill: (control) => {
        new Setting(control).addDropdown((dropdown) =>
          dropdown
            .addOption("single", t("optLayoutSingle"))
            .addOption("double", t("optLayoutDouble"))
            .setValue(this.plugin.settings.toolbarLayout ?? "single")
            .onChange(async (value) => {
              this.plugin.settings.toolbarLayout = value as ToolbarLayout;
              closeToolbar();
              await this.plugin.saveSettings();
            }),
        );
      },
    });
    // 一级菜单显示方式
    this.row(rows, {
      title: t("setTriggerMode"),
      desc: t("descTriggerMode"),
      fill: (control) => {
        new Setting(control).addDropdown((dropdown) =>
          dropdown
            .addOption("click", t("optClickIcon"))
            .addOption("hover", t("optHoverIcon"))
            .setValue(this.plugin.settings.triggerMode)
            .onChange(async (value) => {
              this.plugin.settings.triggerMode = value as TriggerMode;
              await this.plugin.saveSettings();
            }),
        );
      },
    });
    // 二级菜单显示方式
    this.row(rows, {
      title: t("setSubmenuMode"),
      desc: t("descSubmenuMode"),
      fill: (control) => {
        new Setting(control).addDropdown((dropdown) =>
          dropdown
            .addOption("click", t("optClickCategory"))
            .addOption("hover", t("optHoverCategory"))
            .setValue(this.plugin.settings.submenuMode)
            .onChange(async (value) => {
              this.plugin.settings.submenuMode = value as SubmenuMode;
              await this.plugin.saveSettings();
            }),
        );
      },
    });
    // 命令显示方式
    this.row(rows, {
      title: t("setCommandDisplay"),
      desc: t("descCommandDisplay"),
      fill: (control) => {
        new Setting(control).addDropdown((dropdown) =>
          dropdown
            .addOption("icon", t("optDisplayIcon"))
            .addOption("text", t("optDisplayText"))
            .setValue(this.plugin.settings.commandDisplayMode ?? "icon")
            .onChange(async (value) => {
              this.plugin.settings.commandDisplayMode = value as CommandDisplayMode;
              closeToolbar();
              closeSelectionPanel();
              await this.plugin.saveSettings();
            }),
        );
      },
    });
    // 悬停展开延时
    this.row(rows, {
      title: t("setHoverDelay"),
      desc: t("descHoverDelay"),
      fill: (control) => {
        new Setting(control).addSlider((slider) =>
          slider
            .setLimits(HOVER_EXPAND_DELAY_MIN, HOVER_EXPAND_DELAY_MAX, 50)
            .setValue(
              this.plugin.settings.hoverExpandDelay ?? DEFAULT_HOVER_EXPAND_DELAY,
            )
            .setDynamicTooltip()
            .onChange(async (value) => {
              this.plugin.settings.hoverExpandDelay = value;
              await this.plugin.saveSettings();
            }),
        );
      },
    });

    // 选区工具栏卡片
    const selCard = body.createDiv({ cls: "la-settings-card" });
    selCard.createDiv({ cls: "la-settings-card-caption", text: t("cardSelection") });
    const selRows = selCard.createDiv({ cls: "la-settings-rows" });
    this.row(selRows, {
      title: t("setSelectionEnabled"),
      desc: t("descSelectionEnabled"),
      fill: (control) => {
        new Setting(control).addToggle((toggle) =>
          toggle.setValue(this.plugin.settings.selectionEnabled).onChange(async (value) => {
            this.plugin.settings.selectionEnabled = value;
            if (!value) closeSelectionPanel();
            await this.plugin.saveSettings();
          }),
        );
      },
    });
    this.row(selRows, {
      title: t("setSelectionTrigger"),
      desc: t("descSelectionTrigger"),
      fill: (control) => {
        new Setting(control).addDropdown((dropdown) =>
          dropdown
            .addOption("auto", t("optSelectionAuto"))
            .addOption("button", t("optSelectionButton"))
            .setValue(this.plugin.settings.selectionTrigger ?? "auto")
            .onChange(async (value) => {
              this.plugin.settings.selectionTrigger = value as "auto" | "button";
              closeSelectionPanel();
              await this.plugin.saveSettings();
            }),
        );
      },
    });
    // Shift + 方向键选区松键后弹出工具栏（默认关闭）
    this.row(selRows, {
      title: t("setKeyboardSelection"),
      desc: t("descKeyboardSelection"),
      fill: (control) => {
        new Setting(control).addToggle((toggle) =>
          toggle
            .setValue(this.plugin.settings.keyboardSelectionEnabled === true)
            .onChange(async (value) => {
              this.plugin.settings.keyboardSelectionEnabled = value;
              await this.plugin.saveSettings();
            }),
        );
      },
    });
    // 双击空白处显示当前行工具栏（双击文字仍走上面的选区设置）
    this.row(selRows, {
      title: t("setDoubleClickToolbar"),
      desc: t("descDoubleClickToolbar"),
      fill: (control) => {
        new Setting(control).addToggle((toggle) =>
          toggle.setValue(this.plugin.settings.doubleClickToolbar !== false).onChange(async (value) => {
            this.plugin.settings.doubleClickToolbar = value;
            await this.plugin.saveSettings();
          }),
        );
      },
    });
    // 选区工具条一级显示数量（滑块 + 数字输入）
    this.row(selRows, {
      title: t("setSelectionToolbarLimit"),
      desc: t("descSelectionToolbarLimit"),
      fill: (control) => {
        const current = (): number => {
          const value = this.plugin.settings.selectionToolbarLimit;
          return typeof value === "number" && Number.isFinite(value)
            ? Math.min(SELECTION_TOOLBAR_LIMIT_MAX, Math.max(SELECTION_TOOLBAR_LIMIT_MIN, value))
            : DEFAULT_SELECTION_TOOLBAR_LIMIT;
        };
        let sliderComponent: SliderComponent | null = null;
        const numberInput = control.createEl("input", {
          type: "number",
          cls: "la-gap-number",
        });
        numberInput.min = String(SELECTION_TOOLBAR_LIMIT_MIN);
        numberInput.max = String(SELECTION_TOOLBAR_LIMIT_MAX);
        numberInput.step = "1";
        numberInput.value = String(current());

        const apply = async (raw: number, syncSlider: boolean): Promise<void> => {
          if (!Number.isFinite(raw)) {
            numberInput.value = String(current());
            return;
          }
          const value = Math.min(
            SELECTION_TOOLBAR_LIMIT_MAX,
            Math.max(SELECTION_TOOLBAR_LIMIT_MIN, Math.round(raw)),
          );
          this.plugin.settings.selectionToolbarLimit = value;
          numberInput.value = String(value);
          if (syncSlider) sliderComponent?.setValue(value);
          closeSelectionPanel();
          await this.plugin.saveSettings();
        };

        new Setting(control).addSlider((slider) => {
          sliderComponent = slider;
          slider
            .setLimits(SELECTION_TOOLBAR_LIMIT_MIN, SELECTION_TOOLBAR_LIMIT_MAX, 1)
            .setValue(current())
            .setDynamicTooltip()
            .onChange((value) => {
              void apply(value, false);
            });
        });
        numberInput.addEventListener("change", () => {
          void apply(Number(numberInput.value), true);
        });
      },
    });

    // ── Slash 菜单 / 最近命令 / 固定命令 ──
    const slashCard = body.createDiv({ cls: "la-settings-card" });
    slashCard.createDiv({ cls: "la-settings-card-caption", text: t("sectionSlash") });
    const slashRows = slashCard.createDiv({ cls: "la-settings-rows" });

    this.row(slashRows, {
      title: t("slashEnabled"),
      desc: t("slashEnabledDesc"),
      fill: (control) => {
        new Setting(control).addToggle((toggle) =>
          toggle
            .setValue(this.plugin.settings.slashEnabled)
            .onChange(async (value) => {
              this.plugin.settings.slashEnabled = value;
              await this.plugin.saveSettings();
              refreshSlashHint(this.plugin);
            }),
        );
      },
    });
    this.row(slashRows, {
      title: t("slashHintEnabled"),
      desc: t("slashHintEnabledDesc"),
      fill: (control) => {
        new Setting(control).addToggle((toggle) =>
          toggle
            .setValue(this.plugin.settings.slashHintEnabled)
            .onChange(async (value) => {
              this.plugin.settings.slashHintEnabled = value;
              await this.plugin.saveSettings();
              refreshSlashHint(this.plugin);
            }),
        );
      },
    });
    this.row(slashRows, {
      title: t("slashLineStartOnly"),
      desc: t("slashLineStartOnlyDesc"),
      fill: (control) => {
        new Setting(control).addToggle((toggle) =>
          toggle
            .setValue(this.plugin.settings.slashLineStartOnly)
            .onChange(async (value) => {
              this.plugin.settings.slashLineStartOnly = value;
              await this.plugin.saveSettings();
            }),
        );
      },
    });
    this.row(slashRows, {
      title: t("slashFuzzySearch"),
      desc: t("slashFuzzySearchDesc"),
      fill: (control) => {
        new Setting(control).addToggle((toggle) =>
          toggle
            .setValue(this.plugin.settings.slashFuzzySearch)
            .onChange(async (value) => {
              this.plugin.settings.slashFuzzySearch = value;
              await this.plugin.saveSettings();
            }),
        );
      },
    });
    this.row(slashRows, {
      title: t("slashShowCategory"),
      desc: t("slashShowCategoryDesc"),
      fill: (control) => {
        new Setting(control).addToggle((toggle) =>
          toggle
            .setValue(this.plugin.settings.slashShowCategory)
            .onChange(async (value) => {
              this.plugin.settings.slashShowCategory = value;
              await this.plugin.saveSettings();
            }),
        );
      },
    });
    this.row(slashRows, {
      title: t("recentEnabled"),
      desc: t("recentEnabledDesc"),
      fill: (control) => {
        new Setting(control).addToggle((toggle) =>
          toggle
            .setValue(this.plugin.settings.recentEnabled)
            .onChange(async (value) => {
              this.plugin.settings.recentEnabled = value;
              await this.plugin.saveSettings();
            }),
        );
      },
    });
    this.row(slashRows, {
      title: t("recentLimit"),
      fill: (control) => {
        new Setting(control).addDropdown((dropdown) => {
          for (const n of RECENT_LIMIT_OPTIONS) dropdown.addOption(String(n), String(n));
          dropdown
            .setValue(String(this.plugin.settings.recentLimit ?? DEFAULT_RECENT_LIMIT))
            .onChange(async (value) => {
              this.plugin.settings.recentLimit = Number(value);
              await this.plugin.saveSettings();
            });
        });
      },
    });
    this.row(slashRows, {
      title: t("pinEnabled"),
      desc: t("pinEnabledDesc"),
      fill: (control) => {
        new Setting(control).addToggle((toggle) =>
          toggle
            .setValue(this.plugin.settings.pinEnabled)
            .onChange(async (value) => {
              this.plugin.settings.pinEnabled = value;
              await this.plugin.saveSettings();
            }),
        );
      },
    });
    this.row(slashRows, {
      title: t("pinPosition"),
      fill: (control) => {
        new Setting(control).addDropdown((dropdown) =>
          dropdown
            .addOption("above", t("pinPositionAbove"))
            .addOption("below", t("pinPositionBelow"))
            .setValue(this.plugin.settings.pinPosition)
            .onChange(async (value) => {
              this.plugin.settings.pinPosition = value as "above" | "below";
              await this.plugin.saveSettings();
            }),
        );
      },
    });
    // 固定命令列表：拖动排序 + 移除按钮（复用现有 DnD 基建）
    const pinListRow = this.row(slashRows, {
      title: t("pinList"),
      desc: t("pinListDesc"),
      fill: () => {},
    });
    const pinListHost = pinListRow.createDiv({ cls: "la-pin-list" });
    const renderPinList = (): void => {
      pinListHost.empty();
      const ids = this.plugin.settings.pinnedCommandIds;
      if (ids.length === 0) {
        pinListHost.createDiv({ cls: "la-pin-empty", text: t("pinEmpty") });
        return;
      }
      const pinRows: HTMLElement[] = [];
      ids.forEach((key) => {
        const resolved = resolveCommand(key, this.plugin.app, this.plugin.settings);
        const label = resolved ? resolved.title : key;
        const rowEl = pinListHost.createDiv({ cls: "la-pin-item" });
        this.dragGrip(rowEl, (delta) => {
          const from = ids.indexOf(key);
          const target = from + delta;
          if (target < 0 || target >= ids.length) return;
          this.plugin.settings.pinnedCommandIds = moveItem(ids, from, delta < 0 ? target : target + 1);
          void this.plugin.saveSettings();
          renderPinList();
        });
        rowEl.createSpan({ cls: "la-pin-item-title", text: label });
        const remove = rowEl.createSpan({ cls: "la-pin-item-remove" });
        setIcon(remove, "x");
        remove.addEventListener("click", () => {
          this.plugin.settings.pinnedCommandIds = ids.filter((k) => k !== key);
          void this.plugin.saveSettings();
          renderPinList();
        });
        pinRows.push(rowEl);
      });
      this.bindDragSort(pinRows, (from, insertBefore) => {
        const next = moveItem(this.plugin.settings.pinnedCommandIds, from, insertBefore);
        this.plugin.settings.pinnedCommandIds = next;
        void this.plugin.saveSettings();
        renderPinList();
      });
    };
    renderPinList();
    slashRows.createDiv({ cls: "la-settings-hint", text: t("slashCoreHint") });
  }

  /** 拖拽排序的把手：draggable=true，键盘方向键也可移动（无障碍） */
  private dragGrip(parent: HTMLElement, onMove: (delta: number) => void): HTMLElement {
    const grip = parent.createSpan({
      cls: "la-drag-grip",
      attr: { "aria-label": t("dragReorderTip"), title: t("dragReorderTip"), draggable: "true" },
    });
    setIcon(grip, "grip-vertical");
    grip.tabIndex = 0;
    grip.addEventListener("keydown", (event) => {
      if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
      event.preventDefault();
      onMove(event.key === "ArrowUp" ? -1 : 1);
    });
    return grip;
  }

  /**
   * 给一组行元素挂上 HTML5 拖拽排序：grip 是唯一拖动把手，行本身是放置目标。
   * dragover 时按鼠标在行的上/下半区切换 drop-above/drop-below 指示插入位置；
   * drop 时把 from 项移到 insertBefore 之前，moveItem 处理"向下拖下标前移"的修正。
   * 每张卡片和其内部命令行都是放置目标，故用共享 session 限定只有发起组响应，
   * 并在 drop 时阻止冒泡，避免一次拖动触发两层排序。
   */
  private bindDragSort(
    rows: HTMLElement[],
    onDrop: (from: number, insertBefore: number) => void,
  ): void {
    const sessionId = ++dragSessionSeq;
    rows.forEach((row, index) => {
      const grip = row.querySelector<HTMLElement>(".la-drag-grip");
      if (!grip) return;
      grip.addEventListener("dragstart", (event) => {
        event.stopPropagation();
        dragFromStore.id = sessionId;
        dragFromStore.index = index;
        row.addClass("is-dragging");
        if (event.dataTransfer) {
          event.dataTransfer.effectAllowed = "move";
          event.dataTransfer.setData("text/plain", `${sessionId}:${index}`);
          event.dataTransfer.setDragImage(row, 12, row.offsetHeight / 2);
        }
      });
      grip.addEventListener("dragend", () => {
        rows.forEach((item) => item.removeClass("is-dragging", "drop-above", "drop-below"));
        if (dragFromStore.id !== sessionId) return;
        dragFromStore.id = null;
        dragFromStore.index = null;
      });
      row.addEventListener("dragover", (event) => {
        if (dragFromStore.id !== sessionId) return;
        event.preventDefault();
        event.stopPropagation();
        if (event.dataTransfer) event.dataTransfer.dropEffect = "move";
        const rect = row.getBoundingClientRect();
        const below = event.clientY > rect.top + rect.height / 2;
        row.toggleClass("drop-above", !below);
        row.toggleClass("drop-below", below);
      });
      row.addEventListener("dragleave", () => row.removeClass("drop-above", "drop-below"));
      row.addEventListener("drop", (event) => {
        if (dragFromStore.id !== sessionId) return;
        event.preventDefault();
        event.stopPropagation();
        const rect = row.getBoundingClientRect();
        const below = event.clientY > rect.top + rect.height / 2;
        const from = dragFromStore.index;
        dragFromStore.id = null;
        dragFromStore.index = null;
        if (from !== null) onDrop(from, index + (below ? 1 : 0));
      });
    });
  }

  /**
   * 分类内命令 + 分隔条的统一可拖动序列。
   * 每个元素：command 指向原命令对象；divider 表示"锚定到紧随其后的命令"，
   * 用 anchor 记录当时锚点，落位后重建为 dividerBefore。
   */
  private commandDisplayItems(cat: { commands: CustomCommand[]; dividerBefore?: string[] }): (
    | { type: "command"; command: CustomCommand }
    | { type: "divider"; anchor: string }
  )[] {
    const dividers = new Set(cat.dividerBefore ?? []);
    const items: ({ type: "command"; command: CustomCommand } | { type: "divider"; anchor: string })[] = [];
    cat.commands.forEach((command) => {
      if (dividers.has(command.id)) items.push({ type: "divider", anchor: command.id });
      items.push({ type: "command", command });
    });
    return items;
  }

  /** 把拖动后的展示序列写回命令顺序 + 分隔条锚点（连续分隔条去重、结尾分隔条丢弃） */
  private applyCommandDisplayItems(
    cat: { commands: CustomCommand[]; dividerBefore?: string[] },
    items: ({ type: "command"; command: CustomCommand } | { type: "divider"; anchor: string })[],
  ): void {
    const commands: CustomCommand[] = [];
    const dividerBefore: string[] = [];
    items.forEach((item, index) => {
      if (item.type === "command") {
        commands.push(item.command);
        return;
      }
      // 分隔条锚定到紧随其后的命令；结尾没有后继则丢弃这条多余分隔条
      const next = items[index + 1];
      const anchor = next?.type === "command" ? next.command.id : undefined;
      if (anchor && !dividerBefore.includes(anchor)) dividerBefore.push(anchor);
    });
    cat.commands = commands;
    cat.dividerBefore = dividerBefore;
  }

  /** 命令 Tab：每个分类一张可折叠卡片，管理分类与命令 */
  private renderCommands(body: HTMLElement): void {
    const cats = this.plugin.settings.categories;

    // 顶部：新建分类
    const addCatRow = body.createDiv({ cls: "la-settings-addcat" });
    const addCatBtn = addCatRow.createEl("button", {
      cls: "la-settings-add-btn",
      attr: { type: "button" },
    });
    setIcon(addCatBtn.createSpan(), "plus");
    addCatBtn.createSpan({ text: t("addCategory") });
    addCatBtn.addEventListener("click", () => {
      new CategoryModal(this.app, null, async (label) => {
        cats.push({ id: uid("cat"), label, commands: [] });
        await this.plugin.saveSettings();
        this.rebuild();
      }).open();
    });

    // 恢复默认顺序：只重排不删除，自建项保留在末尾
    const resetBtn = addCatRow.createEl("button", {
      cls: "la-settings-add-btn la-reset-order",
      attr: { type: "button", title: t("resetOrderTip") },
    });
    setIcon(resetBtn.createSpan(), "rotate-ccw");
    resetBtn.createSpan({ text: t("resetOrder") });
    resetBtn.addEventListener("click", () => {
      new ConfirmModal(this.app, t("confirmResetOrder"), async () => {
        this.plugin.settings.categories = restoreDefaultOrder(this.plugin.settings.categories);
        await this.plugin.saveSettings();
        this.rebuild();
      }).open();
    });

    if (cats.length === 0) {
      body.createDiv({
        cls: "la-settings-empty",
        text: t("noCategories"),
      });
      return;
    }

    const cardRows: HTMLElement[] = [];
    cats.forEach((cat, catIndex) => {
      const collapsed = this.isGroupCollapsed(cat.id);
      const card = body.createDiv({ cls: "la-settings-card" });
      cardRows.push(card);

      // 通栏标题条：拖动把手 + chevron + 分类名 + 命令数 + 编辑/删除按钮
      const header = card.createEl("button", {
        cls: "la-group-header",
        attr: { type: "button", "aria-expanded": collapsed ? "false" : "true" },
      });
      const grip = this.dragGrip(header, (delta) => {
        const to = catIndex + delta;
        if (to < 0 || to >= cats.length) return;
        // moveItem 的 insertBefore 按拖动前的列表计：上移插到 from-1 前，下移插到 from+2 前
        this.plugin.settings.categories = moveItem(cats, catIndex, delta < 0 ? catIndex - 1 : catIndex + 2);
        void this.plugin.saveSettings().then(() => this.rebuild());
      });
      grip.addEventListener("click", (event) => event.stopPropagation());
      const chevron = header.createSpan({ cls: "la-group-chevron" });
      setIcon(chevron, collapsed ? "chevron-right" : "chevron-down");
      header.createSpan({ cls: "la-group-title", text: resolveCategoryLabel(cat.id, cat.label) });
      header.createSpan({ cls: "la-group-count", text: `${cat.commands.length} ${t("itemUnit")}` });

      // 折叠点击：忽略点在小按钮/把手上的冒泡
      header.addEventListener("click", (event) => {
        const target = event.target as HTMLElement;
        if (target.closest(".la-icon-btn") || target.closest(".la-drag-grip")) return;
        const next = !this.isGroupCollapsed(cat.id);
        this.groupCollapsed[cat.id] = next;
        content.toggleClass("is-collapsed", next);
        setIcon(chevron, next ? "chevron-right" : "chevron-down");
        header.setAttribute("aria-expanded", next ? "false" : "true");
      });

      const actions = header.createSpan({ cls: "la-group-actions" });
      actions.addEventListener("click", (event) => event.stopPropagation());
      this.iconBtn(actions, "pencil", t("editCategory"), (event) => {
        event.stopPropagation();
        new CategoryModal(this.app, cat.label, async (label) => {
          cat.label = label;
          await this.plugin.saveSettings();
          this.rebuild();
        }).open();
      });
      this.iconBtn(actions, "trash", t("deleteCategory"), (event) => {
        event.stopPropagation();
        const label = resolveCategoryLabel(cat.id, cat.label);
        new ConfirmModal(
          this.app,
          t("confirmDeleteCategory", label, cat.commands.length),
          async () => {
            cats.splice(cats.indexOf(cat), 1);
            await this.plugin.saveSettings();
            this.rebuild();
          },
        ).open();
      });

      const content = card.createDiv({ cls: "la-group-content" });
      content.toggleClass("is-collapsed", collapsed);
      const rows = content.createDiv({ cls: "la-settings-rows" });

      // 命令 + 分隔条的统一展示序列
      const items = this.commandDisplayItems(cat);
      if (items.length === 0) {
        rows.createDiv({ cls: "la-settings-empty-inline", text: t("noCommands") });
      }
      const itemRows: HTMLElement[] = [];
      items.forEach((item, itemIndex) => {
        let row: HTMLElement;
        if (item.type === "divider") {
          row = this.row(rows, {
            title: t("dividerLabel"),
            desc: t("dividerDesc"),
            fill: (control) => {
              const holder = control.createDiv({ cls: "la-cmd-controls" });
              this.iconBtn(holder, "trash", t("deleteDivider"), () => {
                const current = this.commandDisplayItems(cat);
                current.splice(itemIndex, 1);
                this.applyCommandDisplayItems(cat, current);
                void this.plugin.saveSettings().then(() => this.rebuild());
              });
            },
          });
          row.addClass("la-divider-row");
        } else {
          const cmd = item.command;
          row = this.row(rows, {
            title: resolveCommandTitle(cmd.id, cmd.title),
            desc: this.describeCommand(cmd),
            fill: (control) => {
              const holder = control.createDiv({ cls: "la-cmd-controls" });
              new Setting(holder).addToggle((toggle) =>
                toggle.setValue(cmd.enabled).onChange(async (value) => {
                  cmd.enabled = value;
                  await this.plugin.saveSettings();
                }),
              );
              this.iconBtn(holder, "pencil", t("editCommand"), () => {
                new CommandModal(this.app, cmd, async (updated) => {
                  Object.assign(cmd, updated);
                  await this.plugin.saveSettings();
                  this.rebuild();
                }).open();
              });
              this.iconBtn(holder, "trash", t("deleteCommand"), () => {
                cat.commands.splice(cat.commands.indexOf(cmd), 1);
                void this.plugin.saveSettings().then(() => this.rebuild());
              });
              // 行尾快捷入口：一键切换"显示在选区工具条中"（与编辑弹窗里的 Toggle 双入口并存）
              const selTip = cmd.showInSelectionToolbar
                ? t("toggleSelToolbarShown")
                : t("toggleSelToolbarHidden");
              const selBtn = this.iconBtn(
                holder,
                cmd.showInSelectionToolbar ? "eye" : "eye-off",
                selTip,
                () => {
                  cmd.showInSelectionToolbar = !cmd.showInSelectionToolbar;
                  const nowShown = cmd.showInSelectionToolbar === true;
                  setIcon(selBtn, nowShown ? "eye" : "eye-off");
                  const tip = nowShown
                    ? t("toggleSelToolbarShown")
                    : t("toggleSelToolbarHidden");
                  selBtn.title = tip;
                  selBtn.setAttribute("aria-label", tip);
                  void this.plugin.saveSettings();
                },
              );
            },
          });
        }
        this.dragGrip(row, (delta) => {
          const to = itemIndex + delta;
          if (to < 0 || to >= items.length) return;
          const current = this.commandDisplayItems(cat);
          const next = moveItem(current, itemIndex, delta < 0 ? itemIndex - 1 : itemIndex + 2);
          this.applyCommandDisplayItems(cat, next);
          void this.plugin.saveSettings().then(() => this.rebuild());
        });
        itemRows.push(row);
      });
      this.bindDragSort(itemRows, (from, insertBefore) => {
        const current = this.commandDisplayItems(cat);
        const next = moveItem(current, from, insertBefore);
        this.applyCommandDisplayItems(cat, next);
        void this.plugin.saveSettings().then(() => this.rebuild());
      });

      // 卡片底部：新建命令 + 添加分隔条
      const foot = content.createDiv({ cls: "la-settings-addrow" });
      const addCmd = foot.createEl("button", {
        cls: "la-settings-add-btn la-addcmd",
        attr: { type: "button" },
      });
      setIcon(addCmd.createSpan(), "plus");
      addCmd.createSpan({ text: t("addCommand") });
      addCmd.addEventListener("click", () => {
        new CommandModal(this.app, null, async (created) => {
          cat.commands.push(created);
          await this.plugin.saveSettings();
          this.groupCollapsed[cat.id] = false;
          this.rebuild();
        }).open();
      });
      // 分隔条至少要有两条命令才有意义：锚点取当前最后一条命令，随后用户可拖动
      if (cat.commands.length >= 2) {
        const addDivider = foot.createEl("button", {
          cls: "la-settings-add-btn la-adddivider",
          attr: { type: "button", title: t("addDivider") },
        });
        setIcon(addDivider.createSpan(), "minus");
        addDivider.createSpan({ text: t("addDivider") });
        addDivider.addEventListener("click", () => {
          const current = this.commandDisplayItems(cat);
          const last = cat.commands[cat.commands.length - 1];
          if (!last) return;
          // 插到最后一条命令之前；若那里已有分隔条，moveItem 后连续锚点会自动合并
          const insertAt = Math.max(0, current.length - 1);
          const next = current.slice();
          next.splice(insertAt, 0, { type: "divider", anchor: last.id });
          this.applyCommandDisplayItems(cat, next);
          void this.plugin.saveSettings().then(() => this.rebuild());
        });
      }
    });
    this.bindDragSort(cardRows, (from, insertBefore) => {
      this.plugin.settings.categories = moveItem(cats, from, insertBefore);
      void this.plugin.saveSettings().then(() => this.rebuild());
    });
  }

  /** 命令行的副标题：显示类型与参数摘要 */
  private describeCommand(cmd: CustomCommand): string {
    switch (cmd.type) {
      case "builtin":
        return `${t("cmdTypeBuiltin")} · ${cmd.value in BUILTIN_RUNNERS ? t("descBuiltinOk") : t("descBuiltinUnknown", cmd.value)}`;
      case "prefix":
        return t("descPrefix", JSON.stringify(cmd.value));
      case "insert": {
        const lines = cmd.value.split("\n").length;
        const pos = cmd.insertPosition === "lineStart" ? t("posLineStart") : t("posCursor");
        const val = lines > 1 ? `${lines} ${t("itemUnit")}` : JSON.stringify(cmd.value);
        return t("descInsert", pos, val);
      }
      case "insertCode": {
        const lang = cmd.codeLang ? ` · ${cmd.codeLang}` : "";
        const lines = cmd.value.split("\n").length;
        return t("descInsertCode", lang, lines);
      }
      case "obsidian":
        return t("descObsidian", cmd.value);
      case "wrap":
        return t("descWrap", cmd.value);
      case "block":
        return t("descBlock", blockActionLabel(cmd.value));
    }
  }

  /** 小图标按钮 */
  private iconBtn(
    parent: HTMLElement,
    icon: string,
    title: string,
    onClick: (event: MouseEvent) => void,
  ): HTMLButtonElement {
    const btn = parent.createEl("button", {
      cls: "la-icon-btn",
      attr: { type: "button", title, "aria-label": title },
    });
    setIcon(btn, icon);
    btn.addEventListener("click", onClick);
    return btn;
  }

  /** 关于页：插件简介 + GitHub + 作者。纯展示页，不写任何设置项。 */
  private renderAbout(body: HTMLElement): void {
    const authorSiteUrl = "https://lifein.vip";

    // 卡片 1：Line Actions 简介
    {
      const card = body.createDiv({ cls: "la-settings-card" });
      card.createDiv({ cls: "la-settings-card-caption", text: t("aboutIntroTitle") });

      const hero = card.createDiv({ cls: "la-about-hero" });
      const mark = hero.createDiv({ cls: "la-about-mark" });
      setIcon(mark, "list");
      const heroText = hero.createDiv({ cls: "la-about-hero-text" });
      heroText.createDiv({ cls: "la-about-title", text: this.plugin.manifest.name });
      heroText.createDiv({ cls: "la-about-subtitle", text: t("aboutSlogan") });

      card.createDiv({ cls: "la-about-text", text: t("aboutIntro1") });
      card.createDiv({ cls: "la-about-text", text: t("aboutIntro2") });
      card.createDiv({ cls: "la-about-text", text: t("aboutIntro3") });

      const rows = card.createDiv({ cls: "la-settings-rows" });
      this.row(rows, {
        title: t("aboutVersionTitle"),
        desc: t("aboutVersionDesc"),
        fill: (control) =>
          control.createSpan({
            cls: "la-about-version",
            text: `v${this.plugin.manifest.version} · ${t("aboutDesktopOnly")}`,
          }),
      });
    }

    // 卡片 2：GitHub
    {
      const card = body.createDiv({ cls: "la-settings-card" });
      card.createDiv({ cls: "la-settings-card-caption", text: t("aboutGithubCaption") });
      const rows = card.createDiv({ cls: "la-settings-rows" });
      this.row(rows, {
        title: t("aboutGithubTitle"),
        desc: t("aboutGithubDesc"),
        fill: (control) =>
          this.renderLinkButton(
            control,
            this.plugin.manifest.authorUrl || "https://github.com/ichris007",
            "github",
            t("aboutGithubBtn"),
          ),
      });
    }

    // 卡片 3：作者
    {
      const card = body.createDiv({ cls: "la-settings-card" });
      card.createDiv({ cls: "la-settings-card-caption", text: t("aboutAuthorTitle") });
      const rows = card.createDiv({ cls: "la-settings-rows" });

      for (const line of [t("aboutAuthor1"), t("aboutAuthor2"), t("aboutAuthor3")]) {
        const item = rows.createDiv({ cls: "la-about-bullet" });
        item.createSpan({ cls: "la-about-bullet-dot", text: "•" });
        item.createSpan({ cls: "la-about-bullet-text", text: line });
      }

      this.row(rows, {
        title: t("aboutMoreTitle"),
        desc: t("aboutMoreDesc"),
        fill: (control) =>
          this.renderLinkButton(control, authorSiteUrl, "link", t("aboutMoreBtn")),
      });
    }
  }

  /** 外链按钮：图标 + 文案，点击走系统浏览器打开 */
  private renderLinkButton(
    control: HTMLElement,
    href: string,
    icon: string,
    label: string,
  ): void {
    const btn = control.createEl("a", {
      cls: "la-link-btn",
      attr: { href, target: "_blank", rel: "noopener noreferrer" },
    });
    setIcon(btn.createSpan({ cls: "la-link-btn-icon" }), icon);
    btn.createSpan({ cls: "la-link-btn-label", text: label });
    btn.addEventListener("click", (event) => {
      event.preventDefault();
      window.open(href, "_blank");
    });
  }

  /** 单行：左「标题 + 说明」/ 右控件 */
  private row(
    container: HTMLElement,
    config: { title: string; desc?: string; fill: (control: HTMLElement) => void },
  ): HTMLElement {
    const row = container.createDiv({ cls: "la-settings-row" });
    const main = row.createDiv({ cls: "la-settings-row-main" });
    main.createDiv({ cls: "la-settings-row-title", text: config.title });
    if (config.desc) main.createDiv({ cls: "la-settings-row-desc", text: config.desc });
    config.fill(row.createDiv({ cls: "la-settings-row-control" }));
    return row;
  }
}

/**
 * 图标选择面板：网格展示 Obsidian 全部图标，带搜索框，点击即选中。
 */
class IconPickerModal extends Modal {
  private query = "";
  private grid: HTMLElement | null = null;
  private allIcons: string[];

  constructor(app: App, private current: string, private onPick: (icon: string) => void) {
    super(app);
    let ids: string[] = [];
    try {
      ids = getIconIds();
    } catch {
      ids = [];
    }
    this.allIcons = ids.length > 0 ? Array.from(new Set(ids)) : ["pencil"];
  }

  onOpen(): void {
    this.titleEl.textContent = t("pickIconTitle");
    const body = this.contentEl;
    body.addClass("la-picker-modal");

    new Setting(body).setName(t("searchIcon")).addText((text) => {
      text.inputEl.placeholder = t("searchIconPh");
      text.setValue(this.query).onChange((value) => {
        this.query = value.trim().toLowerCase();
        this.renderGrid();
      });
      // 自动聚焦搜索框
      window.setTimeout(() => text.inputEl.focus(), 0);
    });

    this.grid = body.createDiv({ cls: "la-icon-grid" });
    this.renderGrid();
  }

  private renderGrid(): void {
    if (!this.grid) return;
    this.grid.empty();
    const matched = this.query
      ? this.allIcons.filter((id) => id.toLowerCase().includes(this.query))
      : this.allIcons;

    if (matched.length === 0) {
      this.grid.createDiv({ cls: "la-picker-empty", text: t("noMatchingIcons") });
      return;
    }

    for (const id of matched) {
      const btn = this.grid.createEl("button", {
        cls: id === this.current ? "la-icon-cell is-selected" : "la-icon-cell",
        attr: { type: "button", title: id, "aria-label": id },
      });
      setIcon(btn.createSpan(), id);
      btn.addEventListener("click", () => {
        this.onPick(id);
        this.close();
      });
    }
  }
}

interface ObsidianCommandInfo {
  id: string;
  name: string;
}

/**
 * Obsidian 命令选择面板：列出全部原生命令，带搜索框，点击即选中。
 */
class CommandPickerModal extends Modal {
  private query = "";
  private listEl: HTMLElement | null = null;
  private allCommands: ObsidianCommandInfo[];

  constructor(
    app: App,
    private current: string,
    private onPick: (id: string, name: string) => void,
  ) {
    super(app);
    const commands = (app as unknown as {
      commands?: { listCommands?: () => ObsidianCommandInfo[] };
    }).commands;
    this.allCommands = commands?.listCommands?.() ?? [];
  }

  onOpen(): void {
    this.titleEl.textContent = t("pickCommandTitle");
    const body = this.contentEl;
    body.addClass("la-picker-modal");

    if (this.allCommands.length === 0) {
      body.createDiv({
        cls: "la-modal-desc",
        text: t("noCommandList"),
      });
      return;
    }

    new Setting(body).setName(t("searchCommand")).addText((text) => {
      text.inputEl.placeholder = t("searchCommandPh");
      text.setValue(this.query).onChange((value) => {
        this.query = value.trim().toLowerCase();
        this.renderList();
      });
      window.setTimeout(() => text.inputEl.focus(), 0);
    });

    this.listEl = body.createDiv({ cls: "la-command-list" });
    this.renderList();
  }

  private renderList(): void {
    if (!this.listEl) return;
    this.listEl.empty();
    const matched = this.query
      ? this.allCommands.filter(
          (cmd) =>
            cmd.name.toLowerCase().includes(this.query) ||
            cmd.id.toLowerCase().includes(this.query),
        )
      : this.allCommands;

    if (matched.length === 0) {
      this.listEl.createDiv({ cls: "la-picker-empty", text: t("noMatchingCommands") });
      return;
    }

    for (const cmd of matched) {
      const row = this.listEl.createEl("button", {
        cls: cmd.id === this.current ? "la-command-row is-selected" : "la-command-row",
        attr: { type: "button" },
      });
      row.createSpan({ cls: "la-command-row-name", text: cmd.name });
      row.createSpan({ cls: "la-command-row-id", text: cmd.id });
      row.addEventListener("click", () => {
        this.onPick(cmd.id, cmd.name);
        this.close();
      });
    }
  }
}

/** 简单确认弹窗 */
class ConfirmModal extends Modal {
  constructor(app: App, private message: string, private onConfirm: () => void | Promise<void>) {
    super(app);
  }

  onOpen(): void {
    this.contentEl.createDiv({ cls: "la-modal-desc", text: this.message });
    const foot = this.contentEl.createDiv({ cls: "la-modal-foot" });
    const cancel = foot.createEl("button", { text: t("btnCancel"), attr: { type: "button" } });
    cancel.addEventListener("click", () => this.close());
    const confirm = foot.createEl("button", {
      cls: "la-modal-danger",
      text: t("btnDelete"),
      attr: { type: "button" },
    });
    confirm.addEventListener("click", () => {
      void Promise.resolve(this.onConfirm()).then(() => this.close());
    });
  }
}

/** 分类编辑弹窗 */
class CategoryModal extends Modal {
  private value: string;

  constructor(app: App, existing: string | null, private onSave: (label: string) => void | Promise<void>) {
    super(app);
    this.value = existing ?? "";
  }

  onOpen(): void {
    this.titleEl.textContent = t("catModalTitle");
    const body = this.contentEl;
    new Setting(body).setName(t("catName")).addText((text) => {
      text.setValue(this.value).onChange((v) => (this.value = v));
      text.inputEl.placeholder = t("catNamePh");
    });
    const foot = body.createDiv({ cls: "la-modal-foot" });
    const cancel = foot.createEl("button", { text: t("btnCancel"), attr: { type: "button" } });
    cancel.addEventListener("click", () => this.close());
    const save = foot.createEl("button", { cls: "la-modal-primary", text: t("btnSave"), attr: { type: "button" } });
    save.addEventListener("click", () => {
      const label = this.value.trim();
      if (!label) return;
      void Promise.resolve(this.onSave(label)).then(() => this.close());
    });
  }
}

/** 命令编辑弹窗：标题 / 图标 / 类型 / 参数 */
class CommandModal extends Modal {
  private draft: CustomCommand;

  constructor(
    app: App,
    existing: CustomCommand | null,
    private onSave: (cmd: CustomCommand) => void | Promise<void>,
  ) {
    super(app);
    this.draft = existing
      ? {
          ...existing,
          title: resolveCommandTitle(existing.id, existing.title),
          codeLang: existing.codeLang ?? "",
          insertPosition: existing.insertPosition ?? "cursor",
        }
      : {
          id: uid("cmd"), title: "", icon: "pencil", type: "builtin",
          value: "text", codeLang: "", insertPosition: "cursor", enabled: true,
        };
  }

  onOpen(): void {
    this.titleEl.textContent = t("cmdModalTitle");
    const body = this.contentEl;
    let rerenderValue: () => void = () => {};

    new Setting(body).setName(t("cmdName")).addText((text) => {
      text.setValue(this.draft.title).onChange((v) => (this.draft.title = v));
      text.inputEl.placeholder = t("cmdNamePh");
    });

    // 图标：按钮 + 预览，点击弹出带搜索的图标选择面板
    const iconSetting = new Setting(body).setName(t("fieldIcon"));
    let iconPreview: HTMLElement;
    iconSetting.addButton((button) => {
      const wrap = button.buttonEl.createDiv({ cls: "la-icon-pick" });
      iconPreview = wrap.createSpan({ cls: "la-icon-pick-preview" });
      renderCommandIcon(iconPreview.createSpan(), this.draft.icon);
      wrap.createSpan({ cls: "la-icon-pick-name", text: this.draft.icon });
      wrap.createSpan({ cls: "la-icon-pick-edit", text: t("iconPickChoose") });
      button.setTooltip(t("iconPickTip"));
      button.onClick(() => {
        new IconPickerModal(this.app, this.draft.icon, (icon) => {
          this.draft.icon = icon;
          iconPreview.empty();
          renderCommandIcon(iconPreview.createSpan(), icon);
          const nameEl = wrap.querySelector(".la-icon-pick-name");
          if (nameEl) nameEl.textContent = icon;
        }).open();
      });
    });

    new Setting(body).setName(t("fieldCommandType")).addDropdown((dropdown) => {
      for (const type of ["builtin", "prefix", "insert", "insertCode", "obsidian", "wrap", "block"] as CommandType[]) {
        dropdown.addOption(type, commandTypeLabel(type));
      }
      dropdown.setValue(this.draft.type).onChange((v) => {
        this.draft.type = v as CommandType;
        // 切换类型时给一个合理的默认参数
        this.draft.value = v === "builtin" ? "text" : v === "wrap" ? "**{{sel}}**" : v === "block" ? "blk-bullet" : "";
        rerenderValue();
      });
    });

    const valueHost = body.createDiv({ cls: "la-modal-value-host" });
    rerenderValue = () => {
      valueHost.empty();
      const type = this.draft.type;

      if (type === "builtin") {
        new Setting(valueHost).setName(this.valueLabel()).addDropdown((dropdown) => {
          for (const id of Object.keys(BUILTIN_RUNNERS)) {
            const stored = BUILTIN_LABELS[id as keyof typeof BUILTIN_LABELS] ?? id;
            dropdown.addOption(id, resolveCommandTitle(id, stored));
          }
          const chosen = this.draft.value in BUILTIN_RUNNERS ? this.draft.value : "text";
          dropdown.setValue(chosen).onChange((v) => (this.draft.value = v));
        });
        return;
      }

      if (type === "wrap") {
        new Setting(valueHost)
          .setName(t("valueWrap"))
          .setDesc(t("wrapTemplateDesc"))
          .addTextArea((text) => {
            text.setValue(this.draft.value).onChange((v) => (this.draft.value = v));
            text.inputEl.addClass("la-text-input");
            text.inputEl.rows = 2;
            text.inputEl.placeholder = t("wrapTemplatePh");
          });
        return;
      }

      if (type === "block") {
        new Setting(valueHost)
          .setName(t("valueBlock"))
          .setDesc(t("blockActionDesc"))
          .addDropdown((dropdown) => {
            for (const id of BLOCK_ACTION_IDS) dropdown.addOption(id, blockActionLabel(id));
            const chosen = BLOCK_ACTION_IDS.some((id) => id === this.draft.value)
              ? this.draft.value
              : "blk-bullet";
            dropdown.setValue(chosen).onChange((v) => (this.draft.value = v));
          });
        return;
      }

      if (type === "obsidian") {
        const commands = (this.app as unknown as {
          commands?: { listCommands?: () => ObsidianCommandInfo[] };
        }).commands;
        const list = commands?.listCommands?.() ?? [];
        const chosen = list.find((c) => c.id === this.draft.value);
        const cmdSetting = new Setting(valueHost).setName(this.valueLabel());
        if (list.length > 0) {
          cmdSetting.setDesc(chosen ? t("cmdSelected", chosen.name) : t("cmdNotSelected"));
        } else {
          cmdSetting.setDesc(t("cmdNoListInline"));
        }
        cmdSetting.addButton((button) => {
          button.setButtonText(t("btnSelectCommand"));
          button.setTooltip(t("btnSelectCommandTip"));
          button.onClick(() => {
            new CommandPickerModal(this.app, this.draft.value, (id) => {
              this.draft.value = id;
              rerenderValue();
            }).open();
          });
        });
        // 始终保留手填 ID 的入口（兜底 + 方便高级用户）
        new Setting(valueHost).setName(t("fieldCommandId")).addText((text) => {
          text.setValue(this.draft.value).onChange((v) => (this.draft.value = v));
          text.inputEl.placeholder = t("commandIdPh");
        });
        return;
      }

      if (type === "insertCode") {
        // 代码块语言
        new Setting(valueHost).setName(t("codeLang")).addText((text) => {
          text.setValue(this.draft.codeLang ?? "").onChange((v) => (this.draft.codeLang = v));
          text.inputEl.placeholder = t("codeLangPh");
        });
        // 代码正文：多行 TextArea
        new Setting(valueHost)
          .setName(this.valueLabel())
          .setDesc(t("codeContentDesc"))
          .addTextArea((text) => {
            text.setValue(this.draft.value).onChange((v) => (this.draft.value = v));
            text.inputEl.addClass("la-code-input");
            text.inputEl.rows = 8;
            text.inputEl.placeholder = t("codePh");
          });
        return;
      }

      // insert 专用：插入位置（光标处 / 悬停行行首）
      if (type === "insert") {
        new Setting(valueHost)
          .setName(t("fieldInsertPos"))
          .setDesc(t("insertPosDesc"))
          .addDropdown((dropdown) =>
            dropdown
              .addOption("cursor", t("posCursor"))
              .addOption("lineStart", t("posLineStart"))
              .setValue(this.draft.insertPosition ?? "cursor")
              .onChange((v) => (this.draft.insertPosition = v as "cursor" | "lineStart")),
          );
      }

      // prefix / insert：多行文本框
      const textSetting = new Setting(valueHost).setName(this.valueLabel());
      if (type === "insert") {
        textSetting.setDesc(t("insertTextDesc"));
      }
      textSetting.addTextArea((text) => {
          text.setValue(this.draft.value).onChange((v) => (this.draft.value = v));
          text.inputEl.addClass("la-text-input");
          text.inputEl.rows = type === "insert" ? 5 : 3;
          text.inputEl.placeholder = type === "prefix" ? t("prefixPh") : t("insertTextPh");
        });
    };
    rerenderValue();

    // 是否显示在选区工具条一级（所有命令类型都可标记）
    new Setting(body)
      .setName(t("fieldShowInSelectionToolbar"))
      .setDesc(t("descShowInSelectionToolbar"))
      .addToggle((toggle) =>
        toggle.setValue(this.draft.showInSelectionToolbar === true).onChange((value) => {
          this.draft.showInSelectionToolbar = value;
        }),
      );

    const foot = body.createDiv({ cls: "la-modal-foot" });
    const cancel = foot.createEl("button", { text: t("btnCancel"), attr: { type: "button" } });
    cancel.addEventListener("click", () => this.close());
    const save = foot.createEl("button", { cls: "la-modal-primary", text: t("btnSave"), attr: { type: "button" } });
    save.addEventListener("click", () => {
      if (!this.draft.title.trim()) return;
      if (this.draft.type === "obsidian" && !this.draft.value) return;
      if (this.draft.type === "block" && !BLOCK_ACTION_IDS.some((id) => id === this.draft.value)) return;
      void Promise.resolve(this.onSave({ ...this.draft })).then(() => this.close());
    });
  }

  private valueLabel(): string {
    switch (this.draft.type) {
      case "builtin": return t("valueBuiltin");
      case "prefix": return t("valuePrefix");
      case "insert": return t("valueInsert");
      case "insertCode": return t("valueInsertCode");
      case "obsidian": return t("valueObsidian");
      case "wrap": return t("valueWrap");
      case "block": return t("valueBlock");
    }
  }
}
