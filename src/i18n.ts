/** 插件语言：auto=跟随系统 / zh=中文 / en=英文 */
export type Locale = "auto" | "zh" | "en";
export type ResolvedLocale = "zh" | "en";

/** 当前生效语言（由插件加载设置时设置） */
let currentLocale: ResolvedLocale = "zh";

/** 依据系统/浏览器语言推断：中文系→zh，其余→en */
export function detectSystemLocale(): ResolvedLocale {
  const candidates: string[] = [];
  try {
    if (typeof navigator !== "undefined" && navigator.language) candidates.push(navigator.language);
  } catch {
    /* no navigator */
  }
  try {
    const g = globalThis as { moment?: () => { locale?: () => string } };
    const l = g.moment?.()?.locale?.();
    if (l) candidates.push(l);
  } catch {
    /* no moment */
  }
  for (const lang of candidates) {
    if (/^zh/i.test(lang)) return "zh";
  }
  return "en";
}

/** 解析语言设置为实际语言 */
export function resolveLocale(locale: Locale | undefined): ResolvedLocale {
  if (locale === "zh" || locale === "en") return locale;
  return detectSystemLocale();
}

/** 设置当前生效语言 */
export function setLocale(locale: Locale | undefined): ResolvedLocale {
  currentLocale = resolveLocale(locale);
  return currentLocale;
}

/** 取当前生效语言 */
export function getLocale(): ResolvedLocale {
  return currentLocale;
}

/** 文案字典：key 全量对齐 */
const ZH = {
  // 导航
  navGeneral: "常规",
  navCommands: "命令",
  navAbout: "关于",
  // 常规 tab
  cardInteraction: "交互行为",
  setShowOnHover: "悬停显示行首按钮",
  descShowOnHover: "鼠标位于某行时，在该行行首显示类型图标；关闭后按钮不再出现。",
  setTriggerMode: "一级菜单显示方式",
  descTriggerMode: "控制行首图标：点击图标弹出工具条（默认），或鼠标悬停在图标上就显示。",
  optClickIcon: "点击图标弹出",
  optHoverIcon: "悬停图标显示",
  setSubmenuMode: "二级菜单显示方式",
  descSubmenuMode: "控制分类按钮：点击分类进入子菜单（默认），或鼠标悬停在分类上就展开。",
  optClickCategory: "点击分类显示",
  optHoverCategory: "悬停分类显示",
  setHoverDelay: "悬停展开延时",
  descHoverDelay:
    "仅在二级菜单为「悬停分类显示」时生效：鼠标停在分类上多久才展开子菜单。调大可避免划过时误展开。",
  setToolbarPos: "工具条显示位置",
  descToolbarPos: "点击行首图标后，工具条出现在当前行的上方还是下方。",
  optBelow: "行下方",
  optAbove: "行上方",
  setLocale: "插件语言",
  descLocale: "选择插件界面语言；「跟随系统」会依据 Obsidian 界面语言自动选择。",
  localeAuto: "跟随系统",
  localeZh: "中文",
  localeEn: "English",
  // 命令 tab
  addCategory: "新建分类",
  noCategories: "还没有分类，点上面的「新建分类」开始。",
  itemUnit: "项",
  noCommands: "这个分类还没有命令。",
  editCategory: "编辑分类",
  moveUpCategory: "上移分类",
  moveDownCategory: "下移分类",
  deleteCategory: "删除分类",
  confirmDeleteCategory: (label: string, n: number) =>
    `确定删除分类「${label}」及其中的 ${n} 个命令吗？`,
  editCommand: "编辑命令",
  moveUpCommand: "上移命令",
  moveDownCommand: "下移命令",
  deleteCommand: "删除命令",
  addCommand: "新建命令",
  // 命令面板
  paletteOpenSettings: "打开插件设置",
  paletteOpenToolbar: "打开当前行的快捷工具条",
  // 关于
  aboutIntroTitle: "Line Actions 简介",
  aboutSlogan: "把格式与编辑放到行首。",
  aboutIntro1: "Line Actions 是一个 Obsidian 行首快捷操作插件。",
  aboutIntro2:
    "鼠标停在某一行时，行首会显示当前行的类型提示符；点击后弹出横排工具条，可格式化、编辑、插入内容，或运行 Obsidian 命令。",
  aboutIntro3:
    "命令分组、图标、触发方式和语言都可以自定义。当前版本面向桌面端 Obsidian。",
  aboutVersionTitle: "版本信息",
  aboutVersionDesc: "当前插件版本与适用平台。",
  aboutDesktopOnly: "仅桌面端",
  aboutGithubCaption: "GitHub",
  aboutGithubTitle: "GitHub 主页",
  aboutGithubDesc: "查看作者主页与开源项目。",
  aboutGithubBtn: "打开 GitHub",
  aboutAuthorTitle: "作者：Lifein（猎人科叔）",
  aboutAuthor1: "科技行业人才专家，15 年猎头经验，专注互联网 / AI / 机器人领域。",
  aboutAuthor2: "Obsidian 生产力实践者，维护 Lifein 主题、TaskFlow 等项目。",
  aboutAuthor3: "自媒体全网同名：猎人科叔。",
  aboutMoreTitle: "访问 lifein.vip",
  aboutMoreDesc: "主题、插件、示例库与知识管理实践。",
  aboutMoreBtn: "打开网站",
  // 命令副标题
  descBuiltinOk: "可用",
  descBuiltinUnknown: (v: string) => "未知动作 " + v,
  descPrefix: (v: string) => `行前缀 · ${v}`,
  descInsert: (pos: string, v: string) => `插入文本(${pos}) · ${v}`,
  descInsertCode: (lang: string, lines: number) => `插入代码块${lang} · ${lines} 行`,
  descObsidian: (v: string) => `Obsidian 命令 · ${v || "未选择"}`,
  posLineStart: "悬停行行首",
  posCursor: "光标位置",
  // 图标选择面板
  pickIconTitle: "选择图标",
  searchIcon: "搜索图标",
  searchIconPh: "输入图标名称，如 heading、list、code…",
  noMatchingIcons: "没有匹配的图标",
  // 命令选择面板
  pickCommandTitle: "选择 Obsidian 命令",
  noCommandList: "当前版本无法读取命令列表，请关闭本面板后手动填写命令 ID。",
  searchCommand: "搜索命令",
  searchCommandPh: "输入命令名称或 ID 快速查找…",
  noMatchingCommands: "没有匹配的命令",
  // 通用弹窗按钮
  btnCancel: "取消",
  btnSave: "保存",
  btnDelete: "删除",
  // 分类弹窗
  catModalTitle: "分类",
  catName: "分类名称",
  catNamePh: "例如：我的常用",
  // 命令弹窗
  cmdModalTitle: "命令",
  cmdName: "命令名称",
  cmdNamePh: "例如：插入日期",
  fieldIcon: "图标",
  iconPickChoose: "选择",
  iconPickTip: "点击选择图标（可搜索）",
  fieldCommandType: "命令类型",
  cmdTypeBuiltin: "内置动作",
  cmdTypePrefix: "设置行前缀",
  cmdTypeInsert: "插入文本",
  cmdTypeInsertCode: "插入代码块",
  cmdTypeObsidian: "Obsidian 命令",
  cmdSelected: (name: string) => `已选：${name}`,
  cmdNotSelected: "尚未选择命令，点右侧按钮查找。",
  cmdNoListInline: "当前版本无法读取命令列表，可在下方手动填写命令 ID。",
  btnSelectCommand: "选择命令",
  btnSelectCommandTip: "弹出命令列表，支持搜索",
  fieldCommandId: "命令 ID（可手动填写）",
  commandIdPh: "例如：editor:toggle-bold",
  codeLang: "代码语言（可选）",
  codeLangPh: "例如：js、python、json，留空则纯 ```",
  codeContentDesc: "支持多行代码，将插入到当前行下方并自动用 ``` 包裹。",
  codePh: "在这里粘贴或输入代码…",
  fieldInsertPos: "插入位置",
  insertPosDesc: "光标位置：插入到当前光标处；悬停行行首：插入到鼠标所指那一行的行首（缩进之后）。",
  insertTextDesc: "支持多行文本，每行会继承所在行的缩进。",
  insertTextPh: "输入要插入的文本，可换行…",
  prefixPh: "例如：> [!tip] ",
  // valueLabel
  valueBuiltin: "选择内置动作",
  valuePrefix: "前缀文本",
  valueInsert: "插入的文本",
  valueInsertCode: "代码内容",
  valueObsidian: "选择 Obsidian 命令",
  // Notice
  noticeCopyFail: (e: string) => "复制失败：" + e,
  noticeUnknownBuiltin: (v: string) => "行首快捷操作：未知的内置动作 " + v,
  noticeEmptyCommandId: "行首快捷操作：命令 ID 为空，请在设置里重新选择命令。",
  noticeUnsupported: "行首快捷操作：当前 Obsidian 版本不支持执行原生命令。",
  noticeExecFail: (id: string) => "行首快捷操作：命令执行失败，请检查命令 ID：" + id,
  noticeExecError: (e: string) => "行首快捷操作：命令执行出错：" + e,
  // 工具条
  noticeNoEnabled: "行首快捷操作：没有启用的命令，请到插件设置里打开。",
  toolbarAria: "行快捷操作",
  settingsAria: "打开行首快捷操作设置",
  settingsTip: "打开插件设置",
  categoryAria: (label: string, n: number) => `${label}（${n} 项操作）`,
  backAria: "返回分组",
  backTip: "返回",
  // gutter 提示符
  markerHint: (title: string) => `${title} · 点击快捷操作`,
  markerDefaultHint: "行快捷操作",
  markerText: "正文",
  markerCode: "代码",
  markerHr: "分割线",
  markerTable: "表格",
  markerCallout: "标注块",
} as const;

/** 与 ZH 键完全一致；字符串值放宽为 string，带参条目保留函数签名 */
type I18nDict = {
  [K in keyof typeof ZH]: (typeof ZH)[K] extends (...a: infer A) => string
    ? (...a: A) => string
    : string;
};

const EN: I18nDict = {
  navGeneral: "General",
  navCommands: "Commands",
  navAbout: "About",
  cardInteraction: "Interaction",
  setShowOnHover: "Show line-start buttons on hover",
  descShowOnHover:
    "Show a type icon at the start of a line when the mouse hovers over it; when off, the icon never appears.",
  setTriggerMode: "First-level menu trigger",
  descTriggerMode:
    "Controls the line-start icon: click it to open the toolbar (default), or hover over it to show.",
  optClickIcon: "Click icon",
  optHoverIcon: "Hover icon",
  setSubmenuMode: "Second-level menu trigger",
  descSubmenuMode:
    "Controls category buttons: click a category to open its submenu (default), or hover to expand.",
  optClickCategory: "Click category",
  optHoverCategory: "Hover category",
  setHoverDelay: "Hover expand delay",
  descHoverDelay:
    "Only applies when the second level is set to hover: how long the mouse must rest on a category before expanding. Increase to avoid accidental expansion when passing over.",
  setToolbarPos: "Toolbar position",
  descToolbarPos: "Whether the toolbar appears above or below the current line after clicking the icon.",
  optBelow: "Below line",
  optAbove: "Above line",
  setLocale: "Plugin language",
  descLocale: "Choose the plugin interface language. “Follow system” uses the Obsidian UI language.",
  localeAuto: "Follow system",
  localeZh: "中文",
  localeEn: "English",
  addCategory: "New category",
  noCategories: "No categories yet. Click “New category” above to start.",
  itemUnit: "items",
  noCommands: "No commands in this category yet.",
  editCategory: "Edit category",
  moveUpCategory: "Move category up",
  moveDownCategory: "Move category down",
  deleteCategory: "Delete category",
  confirmDeleteCategory: (label, n) =>
    `Delete category “${label}” and its ${n} command${n === 1 ? "" : "s"}?`,
  editCommand: "Edit command",
  moveUpCommand: "Move command up",
  moveDownCommand: "Move command down",
  deleteCommand: "Delete command",
  addCommand: "New command",
  // Command palette
  paletteOpenSettings: "Open plugin settings",
  paletteOpenToolbar: "Open toolbar for current line",
  // About
  aboutIntroTitle: "About Line Actions",
  aboutSlogan: "Format and edit right where you write.",
  aboutIntro1: "Line Actions is a line-start action plugin for Obsidian.",
  aboutIntro2:
    "Hover over a line to reveal a type marker at its start. Click it to open a horizontal toolbar for formatting, editing, inserting content, or running Obsidian commands.",
  aboutIntro3:
    "Categories, icons, triggers, and language are all configurable. This version is for desktop Obsidian.",
  aboutVersionTitle: "Version",
  aboutVersionDesc: "Current plugin version and supported platform.",
  aboutDesktopOnly: "Desktop only",
  aboutGithubCaption: "GitHub",
  aboutGithubTitle: "GitHub profile",
  aboutGithubDesc: "Visit the author's GitHub profile and open-source projects.",
  aboutGithubBtn: "Open GitHub",
  aboutAuthorTitle: "Author: Lifein (Uncle Ke)",
  aboutAuthor1:
    "Tech talent expert with 15 years of headhunting experience across internet, AI, and robotics.",
  aboutAuthor2:
    "Obsidian productivity practitioner, maintaining the Lifein theme, TaskFlow, and related projects.",
  aboutAuthor3: "Same handle across social media: 猎人科叔.",
  aboutMoreTitle: "Visit lifein.vip",
  aboutMoreDesc: "Themes, plugins, sample vaults, and knowledge management practice.",
  aboutMoreBtn: "Open website",
  descBuiltinOk: "Available",
  descBuiltinUnknown: (v) => "Unknown action " + v,
  descPrefix: (v) => `Line prefix · ${v}`,
  descInsert: (pos, v) => `Insert text (${pos}) · ${v}`,
  descInsertCode: (lang, lines) => `Insert code${lang} · ${lines} line${lines === 1 ? "" : "s"}`,
  descObsidian: (v) => `Obsidian command · ${v || "Not selected"}`,
  posLineStart: "hovered line start",
  posCursor: "cursor",
  pickIconTitle: "Choose icon",
  searchIcon: "Search icons",
  searchIconPh: "Type an icon name, e.g. heading, list, code…",
  noMatchingIcons: "No matching icons",
  pickCommandTitle: "Choose Obsidian command",
  noCommandList:
    "This version cannot read the command list. Close this dialog and enter the command ID manually.",
  searchCommand: "Search commands",
  searchCommandPh: "Type a command name or ID to find it…",
  noMatchingCommands: "No matching commands",
  btnCancel: "Cancel",
  btnSave: "Save",
  btnDelete: "Delete",
  catModalTitle: "Category",
  catName: "Category name",
  catNamePh: "e.g. My favorites",
  cmdModalTitle: "Command",
  cmdName: "Command name",
  cmdNamePh: "e.g. Insert date",
  fieldIcon: "Icon",
  iconPickChoose: "Choose",
  iconPickTip: "Click to choose an icon (searchable)",
  fieldCommandType: "Command type",
  cmdTypeBuiltin: "Built-in action",
  cmdTypePrefix: "Set line prefix",
  cmdTypeInsert: "Insert text",
  cmdTypeInsertCode: "Insert code block",
  cmdTypeObsidian: "Obsidian command",
  cmdSelected: (name) => `Selected: ${name}`,
  cmdNotSelected: "No command selected. Click the button on the right to find one.",
  cmdNoListInline:
    "This version cannot read the command list; you can enter the command ID manually below.",
  btnSelectCommand: "Choose command",
  btnSelectCommandTip: "Open the command list with search",
  fieldCommandId: "Command ID (manual entry)",
  commandIdPh: "e.g. editor:toggle-bold",
  codeLang: "Code language (optional)",
  codeLangPh: "e.g. js, python, json; leave empty for plain ```",
  codeContentDesc: "Supports multiple lines; inserted below the current line and wrapped in ```.",
  codePh: "Paste or type code here…",
  fieldInsertPos: "Insert position",
  insertPosDesc:
    "Cursor: insert at the current cursor; hovered line start: insert at the start of the hovered line (after indentation).",
  insertTextDesc: "Supports multiple lines; each line inherits the current indentation.",
  insertTextPh: "Enter text to insert, with line breaks if needed…",
  prefixPh: "e.g. > [!tip] ",
  valueBuiltin: "Choose a built-in action",
  valuePrefix: "Prefix text",
  valueInsert: "Text to insert",
  valueInsertCode: "Code content",
  valueObsidian: "Choose an Obsidian command",
  noticeCopyFail: (e) => "Copy failed: " + e,
  noticeUnknownBuiltin: (v) => "Line Actions: unknown built-in action " + v,
  noticeEmptyCommandId: "Line Actions: command ID is empty. Please reselect it in settings.",
  noticeUnsupported: "Line Actions: this Obsidian version does not support running native commands.",
  noticeExecFail: (id) => "Line Actions: command failed. Please check the command ID: " + id,
  noticeExecError: (e) => "Line Actions: command error: " + e,
  noticeNoEnabled: "Line Actions: no enabled commands. Enable some in the plugin settings.",
  toolbarAria: "Line actions",
  settingsAria: "Open Line Actions settings",
  settingsTip: "Open plugin settings",
  categoryAria: (label, n) => `${label} (${n} action${n === 1 ? "" : "s"})`,
  backAria: "Back to groups",
  backTip: "Back",
  markerHint: (title) => `${title} · click for actions`,
  markerDefaultHint: "Line actions",
  markerText: "Text",
  markerCode: "Code",
  markerHr: "Horizontal rule",
  markerTable: "Table",
  markerCallout: "Callout",
};

export type I18nKey = keyof typeof ZH;

/** 翻译：带参数的条目用占位函数形式（ZH[key] 为函数时直接传参） */
export function t(key: I18nKey): string;
export function t(key: I18nKey, ...args: unknown[]): string;
export function t(key: I18nKey, ...args: unknown[]): string {
  const dict = currentLocale === "en" ? EN : ZH;
  const entry = dict[key];
  if (typeof entry === "function") {
    return (entry as (...a: unknown[]) => string)(...args);
  }
  return entry as string;
}

/** 命令类型标签（当前语言） */
export function commandTypeLabel(type: string): string {
  switch (type) {
    case "builtin": return t("cmdTypeBuiltin");
    case "prefix": return t("cmdTypePrefix");
    case "insert": return t("cmdTypeInsert");
    case "insertCode": return t("cmdTypeInsertCode");
    case "obsidian": return t("cmdTypeObsidian");
    default: return type;
  }
}

/** 内置动作 id → 默认标题双语对照（用于首次生成默认命令） */
export const BUILTIN_TITLE_I18N: Record<string, { zh: string; en: string }> = {
  text: { zh: "转为正文", en: "Paragraph" },
  h1: { zh: "一级标题", en: "Heading 1" },
  h2: { zh: "二级标题", en: "Heading 2" },
  h3: { zh: "三级标题", en: "Heading 3" },
  h4: { zh: "四级标题", en: "Heading 4" },
  h5: { zh: "五级标题", en: "Heading 5" },
  h6: { zh: "六级标题", en: "Heading 6" },
  bullet: { zh: "无序列表", en: "Bullet list" },
  number: { zh: "有序列表", en: "Numbered list" },
  todo: { zh: "任务列表", en: "Task list" },
  quote: { zh: "引用", en: "Quote" },
  inlineCode: { zh: "行内代码", en: "Inline code" },
  indent: { zh: "增加缩进", en: "Increase indent" },
  outdent: { zh: "减少缩进", en: "Decrease indent" },
  moveUp: { zh: "上移此行", en: "Move line up" },
  moveDown: { zh: "下移此行", en: "Move line down" },
  copy: { zh: "复制此行", en: "Copy line" },
  cut: { zh: "剪切此行", en: "Cut line" },
  delete: { zh: "删除此行/段", en: "Delete line/paragraph" },
};

/** Obsidian 命令 id → 默认标题双语对照 */
export const OBSIDIAN_TITLE_I18N: Record<string, { zh: string; en: string }> = {
  "ins-date": { zh: "插入当前日期", en: "Insert current date" },
  "ins-time": { zh: "插入当前时间", en: "Insert current time" },
  "ins-wikilink": { zh: "插入双链 [[]]", en: "Insert wikilink [[]]" },
  "ins-embed": { zh: "插入嵌入 ![[ ]]", en: "Insert embed ![[ ]]" },
  "ins-link": { zh: "插入 Markdown 链接", en: "Insert Markdown link" },
  "ins-tag": { zh: "插入标签", en: "Insert tag" },
  "ins-callout": { zh: "插入标注块", en: "Insert callout" },
  "ins-codeblock": { zh: "插入代码块", en: "Insert code block" },
  "ins-image": { zh: "插入图片/附件", en: "Insert image/attachment" },
  "ins-hr": { zh: "插入分割线", en: "Insert horizontal rule" },
  "ins-table": { zh: "插入表格", en: "Insert table" },
  "ins-math": { zh: "插入数学块", en: "Insert math block" },
  "adj-swap-up": { zh: "与上一行交换", en: "Swap with line above" },
  "adj-swap-down": { zh: "与下一行交换", en: "Swap with line below" },
  "edt-toggle-task": { zh: "切换任务状态", en: "Toggle task status" },
  "edt-rename-heading": { zh: "重命名标题", en: "Rename heading" },
};

/** 默认分类标签双语对照 */
export const CATEGORY_LABEL_I18N: Record<string, { zh: string; en: string }> = {
  "a-convert": { zh: "格式", en: "Format" },
  "b-adjust": { zh: "调整", en: "Adjust" },
  "c-clipboard": { zh: "编辑", en: "Edit" },
  "d-insert": { zh: "插入", en: "Insert" },
};

/**
 * 取默认命令在当前语言下的标题。
 * 若传入的 storedTitle 与任一语言默认值都不符，视为用户自定义标题，原样返回。
 */
export function resolveCommandTitle(id: string, storedTitle: string): string {
  const pair = BUILTIN_TITLE_I18N[id] ?? OBSIDIAN_TITLE_I18N[id];
  if (!pair) return storedTitle;
  if (storedTitle !== pair.zh && storedTitle !== pair.en) return storedTitle;
  return currentLocale === "en" ? pair.en : pair.zh;
}

/** 取默认分类在当前语言下的标签；用户改过的自定义标签原样返回 */
export function resolveCategoryLabel(id: string, storedLabel: string): string {
  const pair = CATEGORY_LABEL_I18N[id];
  if (!pair) return storedLabel;
  if (storedLabel !== pair.zh && storedLabel !== pair.en) return storedLabel;
  return currentLocale === "en" ? pair.en : pair.zh;
}
