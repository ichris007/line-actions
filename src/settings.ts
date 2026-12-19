import type { Locale } from "./i18n";

export type ToolbarPosition = "above" | "below";
export type TriggerMode = "click" | "hover";
export type SubmenuMode = "click" | "hover";
/** 行首工具条布局：single=单行（默认，点分类进二级命令）/ double=双行（上排分类、下排命令，同选区面板） */
export type ToolbarLayout = "single" | "double";
/** 命令按钮显示形态：icon=图标 / text=文字（对行首工具条与选区面板同时生效） */
export type CommandDisplayMode = "icon" | "text";
/** 选区工具栏触发：auto=选中即弹 / button=显示小按钮，点击才弹 */
export type SelectionTrigger = "auto" | "button";

/** 把任意输入归一化为合法的语言选项 */
export function normalizeLocale(value: unknown): Locale {
  return value === "zh" || value === "en" || value === "auto" ? value : "auto";
}

/** 命令类型：内置行操作 / 设行前缀 / 插入文本 / 插入代码块 / Obsidian 原生命令 */
export type CommandType =
  | "builtin"
  | "prefix"
  | "insert"
  | "insertCode"
  | "obsidian"
  | "wrap"
  | "block";

/** 自定义"插入文本"的插入位置：光标处 / 鼠标悬停行的行首 */
export type InsertPosition = "cursor" | "lineStart";

export interface CustomCommand {
  id: string;
  title: string;
  icon: string;
  type: CommandType;
  /** builtin=ActionId；prefix/insert/insertCode=文本；obsidian=命令 ID */
  value: string;
  /** insertCode 专用：代码块语言标识（可选，如 js / python），为空则不写语言 */
  codeLang?: string;
  /** insert 专用：插入位置，cursor=光标处（默认），lineStart=悬停行行首 */
  insertPosition?: InsertPosition;
  enabled: boolean;
  /** 是否在选区工具条一级显示此命令（缺省 false，靠 v18 迁移给存量 wrap 命令补 true） */
  showInSelectionToolbar?: boolean;
}

export interface CommandCategory {
  id: string;
  label: string;
  commands: CustomCommand[];
  /** 分隔条锚点：命令 id 集合，表示在这些命令之前插入一条分隔条。
   *  分隔条属于工具条布局，不属于命令本身；按 id 锚定，命令排序/增删后依然稳定。 */
  dividerBefore?: string[];
}

/** 工具条渲染项：分隔条或一条命令 */
export type CategoryRow =
  | { type: "divider" }
  | { type: "command"; command: CustomCommand };

/**
 * 把（通常已按 enabled 过滤的）命令序列展开成渲染项，并处理分隔条规则：
 * - 第一条命令前的分隔条不画（不显示首部分割条）
 * - 结尾的分隔条没有后继命令，自然不会生成（不显示尾部）
 * - 连续锚点因为只在命令前各画一次且被过滤后的命令列表跳过失效锚点，天然合并为一条
 */
export function buildCategoryRows(
  commands: CustomCommand[],
  dividers: Set<string> | undefined,
): CategoryRow[] {
  const rows: CategoryRow[] = [];
  let emitted = false;
  for (const command of commands) {
    if (emitted && dividers?.has(command.id)) rows.push({ type: "divider" });
    rows.push({ type: "command", command });
    emitted = true;
  }
  return rows;
}

export interface LineActionsSettings {
  toolbarPosition: ToolbarPosition;
  /** 工具条与当前行文字的垂直间距（像素），上方/下方共用 */
  toolbarGap: number;
  triggerMode: TriggerMode;
  submenuMode: SubmenuMode;
  /** 行首工具条布局：单行（默认）/ 双行（上分类下命令） */
  toolbarLayout: ToolbarLayout;
  /** 命令按钮显示形态：图标或文字（行首工具条与选区面板共用） */
  commandDisplayMode: CommandDisplayMode;
  /** 悬停展开二级菜单的停留时间（毫秒）：鼠标停在分类上多久才展开 */
  hoverExpandDelay: number;
  /** 是否启用选中文字后的选区工具栏 */
  selectionEnabled: boolean;
  /** 选区工具栏触发方式：auto=选中即弹 / button=小按钮点击才弹 */
  selectionTrigger: SelectionTrigger;
  /** 是否在 Shift + 方向键选区松开方向键时弹出选区工具栏；默认关闭 */
  keyboardSelectionEnabled: boolean;
  /** 双击编辑区域空白处（无选区）时是否显示当前行工具栏；双击文字仍走选区面板，不受此项影响 */
  doubleClickToolbar: boolean;
  /** 选区工具条一级最多平铺多少条标记命令，超出的用 ▸ 就地展开 */
  selectionToolbarLimit: number;
  /** 界面语言：auto=跟随系统 / zh=中文 / en=英文 */
  locale: Locale;
  /** 用户可编辑的分类与命令，完全取代旧的固定 enabled 表 */
  categories: CommandCategory[];
  // ── v20：Slash 菜单 / 最近命令 / 固定命令 ──
  /** 是否启用 Slash（输入 / 弹出命令菜单） */
  slashEnabled: boolean;
  /** v22：光标位于空行行首时是否显示灰色「按 / 调出命令」提示 */
  slashHintEnabled: boolean;
  /** 是否仅在行首触发 Slash（关闭后空格后也可触发）；升级保留用户选择 */
  slashLineStartOnly: boolean;
  /** Slash 菜单是否显示命令所属分类 */
  slashShowCategory: boolean;
  /** Slash 搜索是否启用模糊匹配（关闭则严格 includes） */
  slashFuzzySearch: boolean;
  /** 是否启用最近命令 */
  recentEnabled: boolean;
  /** 最近命令保留数量（5/8/10/20） */
  recentLimit: number;
  /** 是否启用固定命令 */
  pinEnabled: boolean;
  /** 固定命令显示在最近命令上方还是下方 */
  pinPosition: "above" | "below";
  /** 最近命令 ID 列表（commandKey），最新在前 */
  recentCommandIds: string[];
  /** 固定命令 ID 列表（commandKey） */
  pinnedCommandIds: string[];
  /** 配置结构版本：用于新增命令时对用户已有配置做一次性增量升级 */
  schemaVersion?: number;
}

/** 悬停展开延时的默认值与可调范围 */
export const DEFAULT_HOVER_EXPAND_DELAY = 450;
export const HOVER_EXPAND_DELAY_MIN = 200;
export const HOVER_EXPAND_DELAY_MAX = 1200;

/** 工具条与正文的间距默认值与可调范围（像素） */
export const DEFAULT_TOOLBAR_GAP = 8;
export const TOOLBAR_GAP_MIN = 0;
export const TOOLBAR_GAP_MAX = 24;

/** 选区工具条一级显示的命令数量默认值与可调范围 */
export const DEFAULT_SELECTION_TOOLBAR_LIMIT = 8;
export const SELECTION_TOOLBAR_LIMIT_MIN = 1;
export const SELECTION_TOOLBAR_LIMIT_MAX = 20;

/** 最近命令保留数量：默认值与可选项（下拉固定选项） */
export const DEFAULT_RECENT_LIMIT = 8;
export const RECENT_LIMIT_OPTIONS = [5, 8, 10, 20] as const;

/** 把最近命令 key 推到列表最前：去重、截断到上限，返回新数组（不修改入参） */
export function pushRecent(ids: string[], key: string, limit: number): string[] {
  if (!key) return ids.slice();
  return [key, ...ids.filter((id) => id !== key)].slice(0, Math.max(1, limit));
}

/** 切换固定命令：已存在则移除，否则追加到末尾，返回新数组（不修改入参） */
export function togglePin(ids: string[], key: string): string[] {
  if (!key) return ids.slice();
  return ids.includes(key) ? ids.filter((id) => id !== key) : [...ids, key];
}

/** 当前配置版本：v2 新增 H4-H6 与插入类命令；v3 新增"插入图片"；v4 精简重复/无效命令；v5 归位 h1-h6 顺序；v6 新增选区格式分类与选中即弹设置；v7 新增多行处理分类；v8 新增缩进行首对齐与标题升降级命令；v9 新增格式刷/撤销/重做并统一插入类图标；v10 统一多处命令图标；v11 移除格式刷命令；v12 插入分类行内/块操作分组排序；v13 新增插入任务；v14 新增脚注与注释；v15 更新三项默认值（位置/布局/一级触发）并调整默认命令集；v16 分类/命令拖动排序 + 可配置分隔条；v17 为格式/调整/插入/多行处理四类增加默认分隔条并归位调整分类顺序；v18 选区工具条可配置命令（命令级显示开关 + 一级数量上限）；v19 双击空白处显示行工具栏；v20 Slash 菜单 / 最近命令 / 固定命令；v21 Shift+方向键选区弹工具栏开关（默认关闭）；v22 空行行首 Slash 灰色提示开关（默认开启） */
const CURRENT_SCHEMA_VERSION = 22;

/**
 * 把一项从 from 移动到 insertBefore 之前（insertBefore 按"用户拖之前的可见列表"计）。
 * from 取出后其后的下标会前移一位，故 from < insertBefore 时目标要减 1。
 * 借鉴 Power Editor 的 moveItem，避免向下拖落空一行。
 */
export function moveItem<T>(list: T[], from: number, insertBefore: number): T[] {
  if (from < 0 || from >= list.length) return list.slice();
  const out = list.slice();
  const [item] = out.splice(from, 1);
  if (item === undefined) return out;
  const at = Math.max(0, Math.min(out.length, from < insertBefore ? insertBefore - 1 : insertBefore));
  out.splice(at, 0, item);
  return out;
}

/** v3 才新增的命令 id：2→3 升级时只补这些，避免把用户已删除的旧命令加回 */
const V3_NEW_COMMAND_IDS = new Set<string>(["ins-image"]);

/** v8 新增的块命令 id（缩进/行首对齐进 f-block，标题升降级进 b-adjust） */
const V8_NEW_BLOCK_IDS = new Set<string>([
  "blk-indent", "blk-outdent", "blk-align-left",
  "blk-heading-promote", "blk-heading-demote",
]);

/** v9 新增的命令 id（撤销/重做进 c-clipboard） */
const V9_NEW_COMMAND_IDS = new Set<string>(["edt-undo", "edt-redo"]);

/** v9 需要统一刷新的图标（旧值 → 新值）；只改仍是旧默认值的命令，保留用户自定义图标 */
const V9_ICON_UPDATES: Record<string, { from: string; to: string }> = {
  "ins-wikilink": { from: "link", to: "text:[[]]" },
  "ins-embed": { from: "image", to: "file-text" },
  "ins-link": { from: "external-link", to: "link" },
  "ins-callout": { from: "quote", to: "message-square-quote" },
  "blk-callout": { from: "lightbulb", to: "message-square-quote" },
};

/** v10 需要统一刷新的图标（旧值 → 新值）；仅刷新仍是旧默认值的命令，保留用户自定义图标 */
const V10_ICON_UPDATES: Record<string, { from: string; to: string }> = {
  "text": { from: "pilcrow", to: "type" },
  "blk-code": { from: "terminal", to: "code" },
  "blk-indent": { from: "move-right", to: "arrow-right-from-line" },
  "blk-outdent": { from: "move-left", to: "arrow-left-from-line" },
  "blk-align-left": { from: "align-left", to: "arrow-left-to-line" },
  "blk-remove-empty": { from: "filter", to: "list-x" },
  "adj-swap-up": { from: "arrow-up", to: "arrow-up-to-line" },
  "adj-swap-down": { from: "arrow-down", to: "arrow-down-to-line" },
  "blk-heading-promote": { from: "chevron-up", to: "chevrons-up" },
  "blk-heading-demote": { from: "chevron-down", to: "chevrons-down" },
};

/** v11 移除的命令 id：格式刷（用不到且两步操作难以实现）；另按 type 兜底清理用户自建的同类型命令 */
const V11_REMOVE_COMMAND_IDS = new Set<string>(["format-painter"]);

/** v13 新增的命令 id（插入任务，光标处插入 - [ ] 标记） */
const V13_NEW_COMMAND_IDS = new Set<string>(["ins-task"]);

/** v14 新增的命令 id：脚注（插入，光标处）与注释（选区格式，%% 包裹） */
const V14_NEW_COMMAND_IDS = new Set<string>(["ins-footnote", "wrap-comment"]);

/**
 * v15 调整默认命令集：
 * - 移除"上移此行/下移此行"（由"与上一行交换/与下一行交换"取代）与"切换任务状态/重命名标题"
 * - 新增并默认打开"与上一行交换/与下一行交换"与"插入分割线/表格/数学块"
 * 存量配置：移除类直接删；新增类缺失才补、已存在则打开，且不覆盖用户自定义字段。
 */
const V15_REMOVE_COMMAND_IDS = new Set<string>([
  "moveUp", "moveDown", "edt-toggle-task", "edt-rename-heading",
]);
const V15_NEW_COMMAND_IDS = new Set<string>([
  "adj-swap-up", "adj-swap-down", "ins-hr", "ins-table", "ins-math",
]);

/**
 * 插入分类里属于「整行/块」操作的命令 id；其余为「光标处行内插入」。
 * 用于默认排序、存量配置的顺序迁移，以及渲染时在两组之间画竖分隔线。
 */
const INSERT_BLOCK_COMMAND_IDS = new Set<string>([
  "ins-codeblock", "ins-callout", "ins-hr", "ins-table", "ins-math",
]);

/**
 * 默认分隔条锚点表（单一真相源）：分类 id → 在这些命令 id 之前画一条分隔条。
 * 供 makeDefaultCategories（新用户/恢复默认）与 v17 迁移（存量配置）共用，
 * 避免两处各写一份导致不一致。首条命令前的锚点由 buildCategoryRows 自动抑制。
 */
const DEFAULT_DIVIDER_TABLE: Record<string, string[]> = {
  "a-convert": ["bullet", "quote"],
  "b-adjust": ["blk-heading-promote", "adj-swap-up"],
  "d-insert": ["ins-wikilink", "ins-tag", "ins-codeblock"],
  "f-block": ["blk-code", "blk-indent", "blk-remove-empty"],
};

/**
 * 调整分类（b-adjust）的默认命令顺序：
 * 缩进成对 → 标题升降级成对 → 上下行交换成对。
 * v8 新增标题升降级时是追加到末尾（obsidian 交换在前、block 升降级在后），
 * 这里把升降级提前到「减少缩进」之后、「与上一行交换」之前。
 */
const ADJUST_COMMAND_ORDER = [
  "indent", "outdent", "blk-heading-promote", "blk-heading-demote", "adj-swap-up", "adj-swap-down",
];

/** 插入分类的理想顺序：行内插入在前，整行/块操作在后 */
const INSERT_COMMAND_ORDER = [
  "ins-date", "ins-time", "ins-wikilink", "ins-embed", "ins-link", "ins-tag", "ins-image", "ins-task", "ins-footnote",
  "ins-codeblock", "ins-callout", "ins-hr", "ins-table", "ins-math",
] as const;

/** v4 移除的命令 id：折叠命令在当前环境无效、删除整段与删除此行实质重复 */
const V4_REMOVE_COMMAND_IDS = new Set<string>(["adj-fold", "edt-delete-para"]);

/** 内置行操作的 id（builtin 命令的 value 取值） */
export type BuiltinActionId =
  | "text"
  | "h1"
  | "h2"
  | "h3"
  | "h4"
  | "h5"
  | "h6"
  | "bullet"
  | "number"
  | "todo"
  | "quote"
  | "inlineCode"
  | "indent"
  | "outdent"
  | "moveUp"
  | "moveDown"
  | "copy"
  | "cut"
  | "delete";

/** 多行块转换的 id（block 命令的 value 取值） */
export type BlockActionId =
  | "blk-bullet"
  | "blk-number"
  | "blk-todo"
  | "blk-code"
  | "blk-callout"
  | "blk-quote"
  | "blk-clear"
  | "blk-remove-empty"
  | "blk-indent"
  | "blk-outdent"
  | "blk-align-left"
  | "blk-heading-promote"
  | "blk-heading-demote";

/** 旧版固定配置结构，仅用于迁移 */
interface LegacySettings {
  toolbarPosition?: ToolbarPosition;
  toolbarGap?: number;
  triggerMode?: TriggerMode;
  submenuMode?: SubmenuMode;
  commandDisplayMode?: CommandDisplayMode;
  hoverExpandDelay?: number;
  selectionEnabled?: boolean;
  selectionTrigger?: SelectionTrigger;
  locale?: Locale;
  enabled?: Partial<Record<BuiltinActionId, boolean>>;
}

/** 内置动作的展示元数据（迁移时生成默认命令） */
const BUILTIN_META: {
  id: BuiltinActionId;
  title: string;
  icon: string;
  section: string;
  defaultOn: boolean;
}[] = [
  { id: "text", title: "转为正文", icon: "type", section: "a-convert", defaultOn: true },
  { id: "h1", title: "一级标题", icon: "heading-1", section: "a-convert", defaultOn: true },
  { id: "h2", title: "二级标题", icon: "heading-2", section: "a-convert", defaultOn: true },
  { id: "h3", title: "三级标题", icon: "heading-3", section: "a-convert", defaultOn: true },
  { id: "h4", title: "四级标题", icon: "heading-4", section: "a-convert", defaultOn: true },
  { id: "h5", title: "五级标题", icon: "heading-5", section: "a-convert", defaultOn: true },
  { id: "h6", title: "六级标题", icon: "heading-6", section: "a-convert", defaultOn: true },
  { id: "bullet", title: "无序列表", icon: "list", section: "a-convert", defaultOn: true },
  { id: "number", title: "有序列表", icon: "list-ordered", section: "a-convert", defaultOn: true },
  { id: "todo", title: "任务列表", icon: "list-checks", section: "a-convert", defaultOn: true },
  { id: "quote", title: "引用", icon: "quote", section: "a-convert", defaultOn: true },
  { id: "inlineCode", title: "行内代码", icon: "code", section: "a-convert", defaultOn: true },
  { id: "indent", title: "增加缩进", icon: "indent-increase", section: "b-adjust", defaultOn: true },
  { id: "outdent", title: "减少缩进", icon: "indent-decrease", section: "b-adjust", defaultOn: true },
  { id: "copy", title: "复制此行", icon: "copy", section: "c-clipboard", defaultOn: true },
  { id: "cut", title: "剪切此行", icon: "scissors", section: "c-clipboard", defaultOn: true },
  { id: "delete", title: "删除此行/段", icon: "trash", section: "c-clipboard", defaultOn: true },
];

/**
 * 内置动作 id → 中文标题（设置弹窗下拉复用，避免两处维护）。
 * 注意：要覆盖所有 BuiltinActionId——已从默认命令集移除但 runner 仍在的动作
 * （moveUp/moveDown，供存量配置与手动新建使用）也必须有标题，否则中文界面会显示裸 id。
 */
export const BUILTIN_LABELS: Record<BuiltinActionId, string> = {
  ...Object.fromEntries(BUILTIN_META.map((m) => [m.id, m.title])),
  moveUp: "上移此行",
  moveDown: "下移此行",
} as Record<BuiltinActionId, string>;

/** 选区包裹命令：value 为模板，{{sel}} 代表选中的文字 */
interface WrapCommandMeta {
  id: string;
  title: string;
  icon: string;
  template: string;
}

/** 选区格式分类的默认命令（加粗/斜体/删除线/高亮/行内代码/链接/清除格式） */
const WRAP_COMMAND_META: WrapCommandMeta[] = [
  { id: "wrap-bold", title: "加粗", icon: "bold", template: "**{{sel}}**" },
  { id: "wrap-italic", title: "斜体", icon: "italic", template: "*{{sel}}*" },
  { id: "wrap-strike", title: "删除线", icon: "strikethrough", template: "~~{{sel}}~~" },
  { id: "wrap-highlight", title: "高亮", icon: "highlighter", template: "=={{sel}}==" },
  { id: "wrap-code", title: "行内代码", icon: "code", template: "`{{sel}}`" },
  { id: "wrap-link", title: "链接", icon: "link", template: "[{{sel}}](url)" },
  { id: "wrap-comment", title: "注释", icon: "percent", template: "%%{{sel}}%%" },
  { id: "wrap-clear", title: "清除格式", icon: "eraser", template: "{{sel}}" },
];

/** 多行块转换命令：value 为块动作 id，作用于选区覆盖的所有行 */
interface BlockCommandMeta {
  id: BlockActionId;
  title: string;
  icon: string;
  /** 归入哪个默认分类 */
  section: string;
}

/** 多行处理分类的默认命令（无序/有序/任务/代码/标注/引用/清除） */
const BLOCK_COMMAND_META: BlockCommandMeta[] = [
  // ── 多行处理（f-block）──
  { id: "blk-bullet", title: "无序列表", icon: "list", section: "f-block" },
  { id: "blk-number", title: "有序列表", icon: "list-ordered", section: "f-block" },
  { id: "blk-todo", title: "任务列表", icon: "list-checks", section: "f-block" },
  { id: "blk-code", title: "代码块", icon: "code", section: "f-block" },
  { id: "blk-callout", title: "标注块（首行标题）", icon: "message-square-quote", section: "f-block" },
  { id: "blk-quote", title: "引用", icon: "quote", section: "f-block" },
  { id: "blk-indent", title: "增加缩进", icon: "arrow-right-from-line", section: "f-block" },
  { id: "blk-outdent", title: "减少缩进", icon: "arrow-left-from-line", section: "f-block" },
  { id: "blk-align-left", title: "行首对齐", icon: "arrow-left-to-line", section: "f-block" },
  { id: "blk-remove-empty", title: "删除空行", icon: "list-x", section: "f-block" },
  { id: "blk-clear", title: "清除块格式", icon: "eraser", section: "f-block" },
  // ── 调整（b-adjust）──
  { id: "blk-heading-promote", title: "提升标题级别", icon: "chevrons-up", section: "b-adjust" },
  { id: "blk-heading-demote", title: "降低标题级别", icon: "chevrons-down", section: "b-adjust" },
];

/** 全部多行块动作 id（命令弹窗下拉用，顺序即显示顺序） */
export const BLOCK_ACTION_IDS: BlockActionId[] = BLOCK_COMMAND_META.map((m) => m.id);

/**
 * 基于 Obsidian 核心命令的常用默认命令。
 * 命令 ID 经多份官方/社区命令清单交叉验证。
 * section 决定归入哪个默认分类；插入类统一放 d-insert。
 */
interface ObsidianCommandMeta {
  id: string;
  title: string;
  icon: string;
  commandId: string;
  section: string;
  defaultOn: boolean;
}

const OBSIDIAN_COMMAND_META: ObsidianCommandMeta[] = [
  // ── 插入（d-insert）：行内插入在前，整行/块操作在后 ──
  { id: "ins-date", title: "插入当前日期", icon: "calendar-days", commandId: "insert-current-date", section: "d-insert", defaultOn: true },
  { id: "ins-time", title: "插入当前时间", icon: "clock", commandId: "insert-current-time", section: "d-insert", defaultOn: true },
  { id: "ins-wikilink", title: "插入双链 [[]]", icon: "text:[[]]", commandId: "editor:insert-wikilink", section: "d-insert", defaultOn: true },
  { id: "ins-embed", title: "插入嵌入 ![[ ]]", icon: "file-text", commandId: "editor:insert-embed", section: "d-insert", defaultOn: true },
  { id: "ins-link", title: "插入 Markdown 链接", icon: "link", commandId: "editor:insert-link", section: "d-insert", defaultOn: true },
  { id: "ins-tag", title: "插入标签", icon: "tag", commandId: "editor:insert-tag", section: "d-insert", defaultOn: true },
  { id: "ins-image", title: "插入图片/附件", icon: "image-plus", commandId: "editor:attach-file", section: "d-insert", defaultOn: true },
  // ins-task 实为 insert 类型（下方 makeDefaultCategories 特殊映射）；commandId 仅占位，不会执行
  { id: "ins-task", title: "插入任务", icon: "list-checks", commandId: "insert-task-marker", section: "d-insert", defaultOn: true },
  { id: "ins-footnote", title: "插入脚注", icon: "clipboard-pen-line", commandId: "editor:insert-footnote", section: "d-insert", defaultOn: true },
  { id: "ins-codeblock", title: "插入代码块", icon: "code", commandId: "editor:insert-codeblock", section: "d-insert", defaultOn: true },
  { id: "ins-callout", title: "插入标注块", icon: "message-square-quote", commandId: "editor:insert-callout", section: "d-insert", defaultOn: true },
  { id: "ins-hr", title: "插入分割线", icon: "minus", commandId: "editor:insert-horizontal-rule", section: "d-insert", defaultOn: true },
  { id: "ins-table", title: "插入表格", icon: "table", commandId: "editor:insert-table", section: "d-insert", defaultOn: true },
  { id: "ins-math", title: "插入数学块", icon: "sigma", commandId: "editor:insert-mathblock", section: "d-insert", defaultOn: true },
  // ── 调整（b-adjust）补充 ──
  // ── 编辑（c-clipboard）撤销/重做 ──
  { id: "edt-undo", title: "撤销", icon: "undo", commandId: "editor:undo", section: "c-clipboard", defaultOn: true },
  { id: "edt-redo", title: "重做", icon: "redo", commandId: "editor:redo", section: "c-clipboard", defaultOn: true },
  { id: "adj-swap-up", title: "与上一行交换", icon: "arrow-up-to-line", commandId: "editor:swap-line-up", section: "b-adjust", defaultOn: true },
  { id: "adj-swap-down", title: "与下一行交换", icon: "arrow-down-to-line", commandId: "editor:swap-line-down", section: "b-adjust", defaultOn: true },
];

/** 分类的默认元数据：插入放在编辑之后 */
const DEFAULT_CATEGORIES_META: { id: string; label: string }[] = [
  { id: "a-convert", label: "格式" },
  { id: "b-adjust", label: "调整" },
  { id: "c-clipboard", label: "编辑" },
  { id: "d-insert", label: "插入" },
  { id: "e-wrap", label: "选区格式" },
  { id: "f-block", label: "多行处理" },
];

/**
 * 按 id 顺序表重排命令：表里列出的按表顺序排列，表里没有的（用户自建/其它来源）
 * 按原相对顺序保留在末尾。用于默认生成与存量迁移，保留每个命令的完整字段。
 */
function reorderByTable(commands: CustomCommand[], order: string[]): CustomCommand[] {
  const known = new Set(order);
  const ordered = order
    .map((id) => commands.find((cmd) => cmd.id === id))
    .filter((cmd): cmd is CustomCommand => !!cmd);
  const others = commands.filter((cmd) => !known.has(cmd.id));
  return [...ordered, ...others];
}

/** 生成一套默认的分类 + 命令（内置动作 + Obsidian 默认命令） */
export function makeDefaultCategories(): CommandCategory[] {
  return DEFAULT_CATEGORIES_META.map((meta) => {
    const builtin: CustomCommand[] = BUILTIN_META.filter((m) => m.section === meta.id).map((m) => ({
      id: m.id,
      title: m.title,
      icon: m.icon,
      type: "builtin",
      value: m.id,
      enabled: m.defaultOn,
    }));
    const obsidian: CustomCommand[] = OBSIDIAN_COMMAND_META.filter((m) => m.section === meta.id).map((m) =>
      m.id === "ins-task"
        ? {
            id: m.id,
            title: m.title,
            icon: m.icon,
            type: "insert" as const,
            value: "- [ ] ",
            insertPosition: "cursor" as const,
            enabled: m.defaultOn,
          }
        : {
            id: m.id,
            title: m.title,
            icon: m.icon,
            type: "obsidian" as const,
            value: m.commandId,
            enabled: m.defaultOn,
          },
    );
    const wrap: CustomCommand[] = meta.id === "e-wrap"
      ? [
          ...WRAP_COMMAND_META.map((m) => ({
            id: m.id, title: m.title, icon: m.icon,
            type: "wrap" as const, value: m.template, enabled: true,
            // 默认在选区工具条一级显示，升级/恢复默认后外观与旧版一致
            showInSelectionToolbar: true,
          })),
        ]
      : [];
    const block: CustomCommand[] = BLOCK_COMMAND_META.filter((m) => m.section === meta.id)
      .map((m) => ({
        id: m.id, title: m.title, icon: m.icon,
        type: "block" as const, value: m.id, enabled: true,
      }));
    const assembled = [...builtin, ...obsidian, ...wrap, ...block];
    // 调整分类：把标题升降级提前到缩进之后、行交换之前（见 ADJUST_COMMAND_ORDER）
    const commands = meta.id === "b-adjust"
      ? reorderByTable(assembled, ADJUST_COMMAND_ORDER)
      : assembled;
    // 默认分隔条：按分类查表，只保留真实存在的命令锚点（单一真相源 DEFAULT_DIVIDER_TABLE）
    const table = DEFAULT_DIVIDER_TABLE[meta.id] ?? [];
    const ids = new Set(commands.map((cmd) => cmd.id));
    const dividerBefore = table.filter((id) => ids.has(id));
    return {
      id: meta.id,
      label: meta.label,
      commands,
      dividerBefore,
    };
  });
}

/** 生成单个 obsidian 默认命令（增量迁移时补命令用） */
function makeObsidianCommand(meta: ObsidianCommandMeta): CustomCommand {
  return {
    id: meta.id,
    title: meta.title,
    icon: meta.icon,
    type: "obsidian",
    value: meta.commandId,
    enabled: meta.defaultOn,
  };
}

/** 兜底规范化：保证结构完整（旧数据缺字段时不崩） */
function normalizeCategories(categories: CommandCategory[]): CommandCategory[] {
  return categories.map((cat, ci) => {
    const commands: CustomCommand[] = (cat.commands ?? []).map((cmd, ki) => ({
      id: cmd.id || `cmd-${ci}-${ki}`,
      title: cmd.title || "未命名命令",
      icon: cmd.icon || "pencil",
      type: cmd.type || "builtin",
      value: cmd.value ?? "",
      codeLang: cmd.codeLang ?? "",
      insertPosition: cmd.insertPosition === "lineStart" ? "lineStart" : "cursor",
      enabled: cmd.enabled !== false,
      showInSelectionToolbar: cmd.showInSelectionToolbar === true,
    }));
    const ids = new Set(commands.map((cmd) => cmd.id));
    // 只保留指向现存命令的锚点并去重；失效锚点（命令被删）自动消失
    const dividerBefore = Array.isArray(cat.dividerBefore)
      ? Array.from(new Set(cat.dividerBefore.filter((id) => typeof id === "string" && ids.has(id))))
      : [];
    return {
      id: cat.id || `cat-${ci}`,
      label: cat.label || `分类 ${ci + 1}`,
      commands,
      dividerBefore,
    };
  });
}

/**
 * 增量升级：把"当前版本新增"的默认命令补进用户已有配置，且完全保留用户已有内容。
 * - 只补 id 尚不存在的命令（不覆盖用户改过的标题/图标/开关/顺序）
 * - 新增分类（如 d-insert 插入）若缺失则按默认顺序插入
 * 用 schemaVersion 控制，升级一次后不再重复补，避免用户刻意删除的命令被反复加回。
 */
function upgradeCategories(
  categories: CommandCategory[],
  allowedIds: Set<string> | null,
): CommandCategory[] {
  const defaults = makeDefaultCategories();
  const result = categories.map((cat) => ({
    ...cat,
    commands: [...(cat.commands ?? [])],
  }));

  // 1) 补齐缺失的默认分类，按默认顺序放到相邻分类之后
  for (let i = 0; i < defaults.length; i++) {
    const defCat = defaults[i];
    if (!defCat || result.some((cat) => cat.id === defCat.id)) continue;
    let insertAt = result.length;
    for (let j = i - 1; j >= 0; j--) {
      const prev = defaults[j];
      if (!prev) continue;
      const prevIdx = result.findIndex((cat) => cat.id === prev.id);
      if (prevIdx >= 0) {
        insertAt = prevIdx + 1;
        break;
      }
    }
    result.splice(insertAt, 0, { id: defCat.id, label: defCat.label, commands: [] });
  }

  // 2) 给每个默认分类补上缺失的新增命令
  const obsidianMetaById = new Map(OBSIDIAN_COMMAND_META.map((m) => [m.id, m]));
  for (const defCat of defaults) {
    const cat = result.find((c) => c.id === defCat.id);
    if (!cat) continue;
    for (const defCmd of defCat.commands) {
      // allowedIds 限定了本次升级允许补充的命令；为 null 时补全部默认命令
      if (allowedIds && !allowedIds.has(defCmd.id)) continue;
      if (cat.commands.some((cmd) => cmd.id === defCmd.id)) continue;
      const meta = obsidianMetaById.get(defCmd.id);
      // ins-task 是 insert 类型（直接插入 - [ ] 文本），不能当成 obsidian 命令补
      if (defCmd.id === "ins-task") {
        cat.commands.push({ ...defCmd });
      } else {
        cat.commands.push(meta ? makeObsidianCommand(meta) : { ...defCmd });
      }
    }
  }
  return result;
}

/**
 * v4 精简：移除无效/重复命令，并把"删除此行"改名为"删除此行/段"。
 * 改名仅在标题仍是旧默认值时进行，避免覆盖用户自定义过的标题。
 */
function applyV4Cleanup(categories: CommandCategory[]): CommandCategory[] {
  return categories.map((cat) => ({
    ...cat,
    commands: cat.commands
      .filter((cmd) => !V4_REMOVE_COMMAND_IDS.has(cmd.id))
      .map((cmd) =>
        cmd.id === "delete" && cmd.title === "删除此行"
          ? { ...cmd, title: "删除此行/段" }
          : cmd,
      ),
  }));
}

/** 六个标题命令的 id，按 h1→h6 的理想顺序 */
const HEADING_COMMAND_IDS = ["h1", "h2", "h3", "h4", "h5", "h6"] as const;

/**
 * v5 归位：把格式分类里散落的 h1-h6 标题命令抽出，按 h1→h6 顺序紧密插回，
 * 让它们挨在一起且顺序正确。
 * - 只处理"格式"(a-convert)分类，其它分类不动
 * - 锚点取最靠前的那个标题命令的位置（即原 h1 所在处），插回到这里
 * - 保留每个标题命令的用户自定义字段（title/icon/enabled 等），只改位置
 * - 若某级标题不存在（用户删过），则只归位存在的那几级，顺序仍按 h1→h6
 */
function applyV5HeadingOrder(categories: CommandCategory[]): CommandCategory[] {
  return categories.map((cat) => {
    if (cat.id !== "a-convert") return cat;
    const headingIds = new Set<string>(HEADING_COMMAND_IDS);
    // 找出所有标题命令，按 h1→h6 的理想顺序排列（保留各自完整字段）
    const headings = HEADING_COMMAND_IDS
      .map((id) => cat.commands.find((cmd) => cmd.id === id))
      .filter((cmd): cmd is CustomCommand => !!cmd);
    if (headings.length === 0) return cat;

    // 锚点：原数组里最靠前的标题命令所在索引
    const anchor = cat.commands.findIndex((cmd) => headingIds.has(cmd.id));
    if (anchor < 0) return cat;

    // 去掉所有标题命令后的其余命令（保持相对顺序）
    const rest = cat.commands.filter((cmd) => !headingIds.has(cmd.id));
    // 计算插回位置：锚点在"去掉标题后"数组中的等价位置
    const before = cat.commands.slice(0, anchor).filter((cmd) => !headingIds.has(cmd.id)).length;
    const commands = [...rest.slice(0, before), ...headings, ...rest.slice(before)];
    return { ...cat, commands };
  });
}

/**
 * v12 归位：把「插入」分类的命令按「行内插入 → 整行/块操作」重排。
 * - 仅处理 d-insert 分类
 * - 保留每个命令的用户自定义字段（title/icon/enabled 等），只改位置
 * - 用户自建/未知命令保持在末尾，相对顺序不变
 */
function applyV12InsertOrder(categories: CommandCategory[]): CommandCategory[] {
  return categories.map((cat) => {
    if (cat.id !== "d-insert") return cat;
    const known = new Set<string>(INSERT_COMMAND_ORDER);
    const ordered = INSERT_COMMAND_ORDER
      .map((id) => cat.commands.find((cmd) => cmd.id === id))
      .filter((cmd): cmd is CustomCommand => !!cmd);
    if (ordered.length === 0) return cat;
    const others = cat.commands.filter((cmd) => !known.has(cmd.id));
    return { ...cat, commands: [...ordered, ...others] };
  });
}

/**
 * v15 默认命令集调整：
 * - 移除上移/下移此行、切换任务状态、重命名标题
 * - 补齐并打开与上一行/下一行交换、插入分割线/表格/数学块
 * 已有命令只把 enabled 打开，保留用户改过的标题/图标；缺失命令按默认补入。
 */
function applyV15CommandChanges(categories: CommandCategory[]): CommandCategory[] {
  // 先移除
  const stripped = categories.map((cat) => ({
    ...cat,
    commands: cat.commands.filter((cmd) => !V15_REMOVE_COMMAND_IDS.has(cmd.id)),
  }));
  // 再按默认分类补新增命令 / 打开已存在命令
  const defaults = makeDefaultCategories();
  for (const defCat of defaults) {
    const cat = stripped.find((c) => c.id === defCat.id);
    if (!cat) continue;
    for (const defCmd of defCat.commands) {
      if (!V15_NEW_COMMAND_IDS.has(defCmd.id)) continue;
      const existing = cat.commands.find((cmd) => cmd.id === defCmd.id);
      if (existing) {
        // 只打开，不动用户自定义的标题/图标/顺序
        existing.enabled = true;
      } else {
        cat.commands.push({ ...defCmd, enabled: true });
      }
    }
  }
  // 插入分类重新按「行内 → 块」归位，保证新增的分割线/表格/数学块在正确分组
  return stripped.map((cat) => {
    if (cat.id !== "d-insert") return cat;
    const arr = [...cat.commands];
    const known = new Set<string>(INSERT_COMMAND_ORDER);
    const ordered = INSERT_COMMAND_ORDER
      .map((id) => arr.find((cmd) => cmd.id === id))
      .filter((cmd): cmd is CustomCommand => !!cmd);
    const others = arr.filter((cmd) => !known.has(cmd.id));
    return { ...cat, commands: [...ordered, ...others] };
  });
}

/**
 * v17 默认布局：为格式/调整/插入/多行处理四类设置默认分隔条，并把调整分类的命令
 * 归位为「缩进 → 标题升降级 → 行交换」。
 * - 只对这 4 个默认分类动手；其它分类（含用户自建）完全不动
 * - 分隔条锚点：新默认表 + 用户已有锚点合并、去重、过滤掉已失效（命令不存在）的锚点，
 *   不删除用户此前手动加的分隔条
 * - 命令顺序：仅 b-adjust 按 ADJUST_COMMAND_ORDER 归位，用户自建命令保留在末尾
 * - 保留每个命令的完整字段（title/icon/enabled 等），只改位置与分隔条配置
 */
function applyV17Defaults(categories: CommandCategory[]): CommandCategory[] {
  return categories.map((cat) => {
    const table = DEFAULT_DIVIDER_TABLE[cat.id];
    if (!table) return cat;
    const ids = new Set(cat.commands.map((cmd) => cmd.id));
    const merged = Array.from(new Set([...table, ...(cat.dividerBefore ?? [])])).filter((id) =>
      ids.has(id),
    );
    const commands =
      cat.id === "b-adjust" ? reorderByTable(cat.commands, ADJUST_COMMAND_ORDER) : cat.commands;
    return { ...cat, commands, dividerBefore: merged };
  });
}

/**
 * v18 迁移：让存量配置的选区工具条外观升级前后保持一致。
 * 旧版一级工具条硬编码展示 e-wrap 分类下的全部 wrap 命令；新版本改为命令级开关，
 * 故给 e-wrap 分类下所有 wrap 命令打上 showInSelectionToolbar=true。
 * - 只对 e-wrap 分类的 wrap 命令动手；其它分类/命令完全不动（含用户自建）
 * - 幂等：已是 true 的命令保持不变
 */
function applyV18Defaults(categories: CommandCategory[]): CommandCategory[] {
  return categories.map((cat) => {
    if (cat.id !== "e-wrap") return cat;
    return {
      ...cat,
      commands: cat.commands.map((cmd) =>
        cmd.type === "wrap" ? { ...cmd, showInSelectionToolbar: true } : cmd,
      ),
    };
  });
}

/**
 * 恢复默认顺序：分类按默认分类顺序、分类内命令按默认顺序重排，
 * 用户自建/未知项保留在末尾且相对顺序不变，不删除任何命令或分类。
 * 分隔条锚点也恢复为默认（仅对默认分类），失效锚点自动丢弃。
 */
export function restoreDefaultOrder(categories: CommandCategory[]): CommandCategory[] {
  const defaults = makeDefaultCategories();
  const defaultCatOrder = new Map(defaults.map((cat, index) => [cat.id, index]));
  const sorted = categories.slice().sort((a, b) => {
    const ai = defaultCatOrder.get(a.id);
    const bi = defaultCatOrder.get(b.id);
    if (ai === undefined && bi === undefined) return 0;
    if (ai === undefined) return 1;
    if (bi === undefined) return -1;
    return ai - bi;
  });
  return sorted.map((cat) => {
    const defCat = defaults.find((item) => item.id === cat.id);
    if (!defCat) return { ...cat, dividerBefore: cat.dividerBefore ?? [] };
    const defOrder = new Map(defCat.commands.map((cmd, index) => [cmd.id, index]));
    const commands = cat.commands.slice().sort((a, b) => {
      const ai = defOrder.get(a.id);
      const bi = defOrder.get(b.id);
      if (ai === undefined && bi === undefined) return 0;
      if (ai === undefined) return 1;
      if (bi === undefined) return -1;
      return ai - bi;
    });
    const ids = new Set(commands.map((cmd) => cmd.id));
    const dividerBefore = (defCat.dividerBefore ?? []).filter((id) => ids.has(id));
    return { ...cat, commands, dividerBefore };
  });
}

/**
 * 加载设置：兼容旧版固定 enabled 结构。
 * 若存的是新结构（有 categories）则规范化后做增量升级；
 * 否则把旧的 enabled 逐项迁移成默认分类下的命令，保留用户此前的开关状态。
 */
export function migrateSettings(data: unknown): LineActionsSettings {
  const obj = (data ?? {}) as Partial<LineActionsSettings> & LegacySettings;
  const rawDelay = obj.hoverExpandDelay ?? DEFAULT_HOVER_EXPAND_DELAY;
  const rawGap = obj.toolbarGap ?? DEFAULT_TOOLBAR_GAP;
  // v15：三项默认值调整（位置上方 / 双行布局 / 悬停图标）。
  // 存量 v<15 配置统一收敛到新默认值；已是 v15 的配置原样保留用户选择。
  // 注：旧默认的 below/click/single 与用户主动选成它们无法在数据上区分，故一并迁移。
  const old = obj.schemaVersion ?? 1;
  const rawLimit = obj.selectionToolbarLimit ?? DEFAULT_SELECTION_TOOLBAR_LIMIT;
  const base: Omit<LineActionsSettings, "categories" | "schemaVersion"> = {
    toolbarPosition:
      obj.toolbarPosition == null || (old < 15 && obj.toolbarPosition === "below")
        ? "above"
        : obj.toolbarPosition,
    toolbarGap:
      typeof rawGap === "number" && Number.isFinite(rawGap)
        ? Math.min(TOOLBAR_GAP_MAX, Math.max(TOOLBAR_GAP_MIN, Math.round(rawGap)))
        : DEFAULT_TOOLBAR_GAP,
    triggerMode:
      obj.triggerMode == null || (old < 15 && obj.triggerMode === "click")
        ? "hover"
        : obj.triggerMode,
    submenuMode: obj.submenuMode ?? "click",
    toolbarLayout:
      obj.toolbarLayout == null
        ? "double"
        : old < 15 && obj.toolbarLayout === "single"
          ? "double"
          : obj.toolbarLayout === "double" ? "double" : "single",
    commandDisplayMode: obj.commandDisplayMode === "text" ? "text" : "icon",
    hoverExpandDelay: Math.min(
      HOVER_EXPAND_DELAY_MAX,
      Math.max(HOVER_EXPAND_DELAY_MIN, rawDelay),
    ),
    selectionEnabled: obj.selectionEnabled ?? true,
    selectionTrigger: obj.selectionTrigger === "button" ? "button" : "auto",
    // v21：新字段，默认关闭（存量配置升级后同样关闭）
    keyboardSelectionEnabled: obj.keyboardSelectionEnabled === true,
    // v19：新字段，存量配置缺省补默认开启；双击文字的行为不受此项控制
    doubleClickToolbar: obj.doubleClickToolbar !== false,
    selectionToolbarLimit:
      typeof rawLimit === "number" && Number.isFinite(rawLimit)
        ? Math.min(SELECTION_TOOLBAR_LIMIT_MAX, Math.max(SELECTION_TOOLBAR_LIMIT_MIN, Math.round(rawLimit)))
        : DEFAULT_SELECTION_TOOLBAR_LIMIT,
    locale: normalizeLocale(obj.locale),
    // v20：Slash / 最近 / 固定命令。缺省值保证存量配置升级后行为稳定。
    slashEnabled: obj.slashEnabled !== false,
    // v22：新字段，默认开启（存量配置升级后也显示提示）
    slashHintEnabled: obj.slashHintEnabled !== false,
    slashLineStartOnly: obj.slashLineStartOnly !== false,
    slashShowCategory: obj.slashShowCategory === true,
    slashFuzzySearch: obj.slashFuzzySearch !== false,
    recentEnabled: obj.recentEnabled !== false,
    recentLimit: (RECENT_LIMIT_OPTIONS as readonly number[]).includes(obj.recentLimit as number)
      ? (obj.recentLimit as number)
      : DEFAULT_RECENT_LIMIT,
    pinEnabled: obj.pinEnabled !== false,
    pinPosition: obj.pinPosition === "below" ? "below" : "above",
    recentCommandIds: Array.isArray(obj.recentCommandIds) ? obj.recentCommandIds.filter((x): x is string => typeof x === "string") : [],
    pinnedCommandIds: Array.isArray(obj.pinnedCommandIds) ? obj.pinnedCommandIds.filter((x): x is string => typeof x === "string") : [],
  };

  if (Array.isArray(obj.categories)) {
    const normalized = normalizeCategories(obj.categories);
    const fromVersion = obj.schemaVersion ?? 1;
    let categories = normalized;
    if (fromVersion < CURRENT_SCHEMA_VERSION) {
      // v1（无版本号）→ 补全部默认命令；v2 → 只补 v3 新增的命令，
      // 不把用户在 v2 里刻意删除的旧命令重新加回。
      // v3 → 无新命令可补。
      if (fromVersion <= 2) {
        const allowedIds = fromVersion <= 1 ? null : V3_NEW_COMMAND_IDS;
        categories = upgradeCategories(categories, allowedIds);
      }
      // v4 精简：所有低于 v4 的存量配置都做一次清理（移除折叠/删除整段、删除命令改名）
      categories = applyV4Cleanup(categories);
    }
    // v5 归位：所有低于 v5 的存量配置都把 h1-h6 标题命令按序聚拢
    // （放在升级块之外，确保刚好是 v4 的配置也能执行到）
    if (fromVersion < 5) {
      categories = applyV5HeadingOrder(categories);
    }
    // v6 新增选区格式分类：所有低于 v6 的存量配置都补一次（缺失才补，不覆盖用户改动）
    if (fromVersion < 6) {
      categories = upgradeCategories(categories, new Set(WRAP_COMMAND_META.map((m) => m.id)));
    }
    // v7 新增多行处理分类：所有低于 v7 的存量配置都补一次（缺失才补，不覆盖用户改动）
    if (fromVersion < 7) {
      categories = upgradeCategories(categories, new Set(BLOCK_COMMAND_META.map((m) => m.id)));
    }
    // v8 新增缩进/行首对齐与标题升降级命令：所有低于 v8 的存量配置都补一次
    if (fromVersion < 8) {
      categories = upgradeCategories(categories, new Set(V8_NEW_BLOCK_IDS));
    }
    // v9 新增格式刷/撤销/重做命令
    if (fromVersion < 9) {
      categories = upgradeCategories(categories, V9_NEW_COMMAND_IDS);
      // 统一插入类图标：仅当用户未自定义（仍是旧默认值）时才更新
      categories = categories.map((cat) => ({
        ...cat,
        commands: cat.commands.map((cmd) => {
          const upd = V9_ICON_UPDATES[cmd.id];
          return upd && cmd.icon === upd.from ? { ...cmd, icon: upd.to } : cmd;
        }),
      }));
    }
    // v10 统一多处命令图标：仅当用户未自定义（仍是旧默认值）时才更新
    if (fromVersion < 10) {
      categories = categories.map((cat) => ({
        ...cat,
        commands: cat.commands.map((cmd) => {
          const upd = V10_ICON_UPDATES[cmd.id];
          return upd && cmd.icon === upd.from ? { ...cmd, icon: upd.to } : cmd;
        }),
      }));
    }
    // v11 移除格式刷命令：兼容所有存量配置（含已升到 v10 的用户）
    if (fromVersion < 11) {
      categories = categories.map((cat) => ({
        ...cat,
        commands: cat.commands.filter(
          (cmd) => !V11_REMOVE_COMMAND_IDS.has(cmd.id) && (cmd.type as string) !== "painter",
        ),
      }));
    }
    // v12 插入分类：行内插入在前、整行/块操作在后
    if (fromVersion < 12) {
      categories = applyV12InsertOrder(categories);
    }
    // v13 新增「插入任务」命令（光标处插入 - [ ] 标记），并按新的顺序表归位
    if (fromVersion < 13) {
      categories = upgradeCategories(categories, V13_NEW_COMMAND_IDS);
      categories = applyV12InsertOrder(categories);
    }
    // v14 新增「插入脚注」与「注释」命令，并按新的顺序表归位
    if (fromVersion < 14) {
      categories = upgradeCategories(categories, V14_NEW_COMMAND_IDS);
      categories = applyV12InsertOrder(categories);
    }
    // v15：移除上移/下移此行与切换任务状态/重命名标题；
    // 补齐并打开与上一行/下一行交换、插入分割线/表格/数学块，最后按插入顺序归位。
    if (fromVersion < 15) {
      categories = applyV15CommandChanges(categories);
    }
    // v16：为存量配置的插入分类补上默认分隔条锚点（此前是渲染时硬编码画的那条线）。
    // 只在该分类没有分隔条时补，尊重用户将来可能的自定义；其它分类保持无分隔条。
    if (fromVersion < 16) {
      categories = categories.map((cat) => {
        if (cat.id !== "d-insert" || (cat.dividerBefore && cat.dividerBefore.length > 0)) return cat;
        const anchor = cat.commands.find((cmd) => INSERT_BLOCK_COMMAND_IDS.has(cmd.id))?.id;
        return { ...cat, dividerBefore: anchor ? [anchor] : [] };
      });
    }
    // v17：四类默认分隔条 + 调整分类顺序归位（合并已有分隔条，不删用户自定义）
    if (fromVersion < 17) {
      categories = applyV17Defaults(categories);
    }
    // v18：给 e-wrap 分类下的 wrap 命令打上选区工具条显示标记，保证升级后一级外观不变
    if (fromVersion < 18) {
      categories = applyV18Defaults(categories);
    }
    return { ...base, categories, schemaVersion: CURRENT_SCHEMA_VERSION };
  }

  // 旧结构迁移：默认命令 + 应用用户旧的 enabled 选择
  const legacyEnabled = obj.enabled ?? {};
  const categories = makeDefaultCategories().map((cat) => ({
    ...cat,
    commands: cat.commands.map((cmd) => ({
      ...cmd,
      enabled: legacyEnabled[cmd.value as BuiltinActionId] ?? cmd.enabled,
    })),
  }));
  return { ...base, categories, schemaVersion: CURRENT_SCHEMA_VERSION };
}

export const DEFAULT_SETTINGS: LineActionsSettings = {
  toolbarPosition: "above",
  toolbarGap: DEFAULT_TOOLBAR_GAP,
  triggerMode: "hover",
  submenuMode: "click",
  toolbarLayout: "double",
  commandDisplayMode: "icon",
  hoverExpandDelay: DEFAULT_HOVER_EXPAND_DELAY,
  selectionEnabled: true,
  selectionTrigger: "auto",
  keyboardSelectionEnabled: false,
  doubleClickToolbar: true,
  selectionToolbarLimit: DEFAULT_SELECTION_TOOLBAR_LIMIT,
  locale: "auto",
  categories: makeDefaultCategories(),
  slashEnabled: true,
  slashHintEnabled: true,
  slashLineStartOnly: true,
  slashShowCategory: false,
  slashFuzzySearch: true,
  recentEnabled: true,
  recentLimit: DEFAULT_RECENT_LIMIT,
  pinEnabled: true,
  pinPosition: "above",
  recentCommandIds: [],
  pinnedCommandIds: [],
  schemaVersion: CURRENT_SCHEMA_VERSION,
};
