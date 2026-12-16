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
import { createLineActionsExtension, disposeBadge } from "./gutter";
import { closeToolbar, openToolbar } from "./toolbar";
import {
  closeSelectionPanel,
  createSelectionExtension,
  openSelectionPanelForView,
} from "./selection";
import { BUILTIN_RUNNERS } from "./actions";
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
  HOVER_EXPAND_DELAY_MAX,
  HOVER_EXPAND_DELAY_MIN,
  TOOLBAR_GAP_MAX,
  TOOLBAR_GAP_MIN,
  migrateSettings,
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

  async onload(): Promise<void> {
    await this.loadSettings();
    this.registerEditorExtension(createLineActionsExtension(this));
    this.registerEditorExtension(createSelectionExtension(this));
    this.addSettingTab(new LineActionsSettingTab(this.app, this));
    this.registerPaletteCommands();
    // 插件禁用/重载后，让已打开的编辑器重新应用扩展配置（含行首浮层 ViewPlugin）。
    this.app.workspace.onLayoutReady(() => this.app.workspace.updateOptions());
  }

  onunload(): void {
    closeToolbar();
    closeSelectionPanel();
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

    if (cats.length === 0) {
      body.createDiv({
        cls: "la-settings-empty",
        text: t("noCategories"),
      });
      return;
    }

    cats.forEach((cat, catIndex) => {
      const collapsed = this.isGroupCollapsed(cat.id);
      const card = body.createDiv({ cls: "la-settings-card" });

      // 通栏标题条：chevron + 分类名 + 命令数 + 编辑/删除/排序按钮
      const header = card.createEl("button", {
        cls: "la-group-header",
        attr: { type: "button", "aria-expanded": collapsed ? "false" : "true" },
      });
      const chevron = header.createSpan({ cls: "la-group-chevron" });
      setIcon(chevron, collapsed ? "chevron-right" : "chevron-down");
      header.createSpan({ cls: "la-group-title", text: resolveCategoryLabel(cat.id, cat.label) });
      header.createSpan({ cls: "la-group-count", text: `${cat.commands.length} ${t("itemUnit")}` });

      // 折叠点击：忽略点在小按钮上的冒泡
      header.addEventListener("click", (event) => {
        if ((event.target as HTMLElement).closest(".la-icon-btn")) return;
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
      if (catIndex > 0) {
        this.iconBtn(actions, "arrow-up", t("moveUpCategory"), (event) => {
          event.stopPropagation();
          swap(cats, catIndex - 1, catIndex);
          void this.plugin.saveSettings().then(() => this.rebuild());
        });
      }
      if (catIndex < cats.length - 1) {
        this.iconBtn(actions, "arrow-down", t("moveDownCategory"), (event) => {
          event.stopPropagation();
          swap(cats, catIndex + 1, catIndex);
          void this.plugin.saveSettings().then(() => this.rebuild());
        });
      }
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

      if (cat.commands.length === 0) {
        rows.createDiv({ cls: "la-settings-empty-inline", text: t("noCommands") });
      }

      cat.commands.forEach((cmd, cmdIndex) => {
        this.row(rows, {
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
            if (cmdIndex > 0) {
              this.iconBtn(holder, "arrow-up", t("moveUpCommand"), () => {
                swap(cat.commands, cmdIndex - 1, cmdIndex);
                void this.plugin.saveSettings().then(() => this.rebuild());
              });
            }
            if (cmdIndex < cat.commands.length - 1) {
              this.iconBtn(holder, "arrow-down", t("moveDownCommand"), () => {
                swap(cat.commands, cmdIndex + 1, cmdIndex);
                void this.plugin.saveSettings().then(() => this.rebuild());
              });
            }
            this.iconBtn(holder, "trash", t("deleteCommand"), () => {
              cat.commands.splice(cat.commands.indexOf(cmd), 1);
              void this.plugin.saveSettings().then(() => this.rebuild());
            });
          },
        });
      });

      // 卡片底部：新建命令
      const addCmd = content.createEl("button", {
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
  ): void {
    const row = container.createDiv({ cls: "la-settings-row" });
    const main = row.createDiv({ cls: "la-settings-row-main" });
    main.createDiv({ cls: "la-settings-row-title", text: config.title });
    if (config.desc) main.createDiv({ cls: "la-settings-row-desc", text: config.desc });
    config.fill(row.createDiv({ cls: "la-settings-row-control" }));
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
