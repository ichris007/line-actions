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
}

export interface CommandCategory {
  id: string;
  label: string;
  commands: CustomCommand[];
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
  /** 界面语言：auto=跟随系统 / zh=中文 / en=英文 */
  locale: Locale;
  /** 用户可编辑的分类与命令，完全取代旧的固定 enabled 表 */
  categories: CommandCategory[];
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

/** 当前配置版本：v2 新增 H4-H6 与插入类命令；v3 新增"插入图片"；v4 精简重复/无效命令；v5 归位 h1-h6 顺序；v6 新增选区格式分类与选中即弹设置；v7 新增多行处理分类；v8 新增缩进行首对齐与标题升降级命令；v9 新增格式刷/撤销/重做并统一插入类图标；v10 统一多处命令图标；v11 移除格式刷命令；v12 插入分类行内/块操作分组排序；v13 新增插入任务；v14 新增脚注与注释 */
const CURRENT_SCHEMA_VERSION = 14;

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
 * 插入分类里属于「整行/块」操作的命令 id；其余为「光标处行内插入」。
 * 用于默认排序、存量配置的顺序迁移，以及渲染时在两组之间画竖分隔线。
 */
const INSERT_BLOCK_COMMAND_IDS = new Set<string>([
  "ins-codeblock", "ins-callout", "ins-hr", "ins-table", "ins-math",
]);

/** 插入分类的理想顺序：行内插入在前，整行/块操作在后 */
const INSERT_COMMAND_ORDER = [
  "ins-date", "ins-time", "ins-wikilink", "ins-embed", "ins-link", "ins-tag", "ins-image", "ins-task", "ins-footnote",
  "ins-codeblock", "ins-callout", "ins-hr", "ins-table", "ins-math",
] as const;

/**
 * 渲染第 index 个命令前是否要画分组竖线：
 * 仅在插入分类里、从「行内插入」切换到「整行/块操作」的那一处返回 true（只画一条）。
 */
export function shouldShowInsertDivider(
  categoryId: string,
  commands: CustomCommand[],
  index: number,
): boolean {
  if (categoryId !== "d-insert" || index <= 0) return false;
  const current = commands[index];
  const previous = commands[index - 1];
  if (!current || !previous) return false;
  return INSERT_BLOCK_COMMAND_IDS.has(current.id) && !INSERT_BLOCK_COMMAND_IDS.has(previous.id);
}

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
  { id: "moveUp", title: "上移此行", icon: "arrow-up", section: "b-adjust", defaultOn: false },
  { id: "moveDown", title: "下移此行", icon: "arrow-down", section: "b-adjust", defaultOn: false },
  { id: "copy", title: "复制此行", icon: "copy", section: "c-clipboard", defaultOn: true },
  { id: "cut", title: "剪切此行", icon: "scissors", section: "c-clipboard", defaultOn: true },
  { id: "delete", title: "删除此行/段", icon: "trash", section: "c-clipboard", defaultOn: true },
];

/** 内置动作 id → 中文标题（设置弹窗下拉复用，避免两处维护） */
export const BUILTIN_LABELS: Record<BuiltinActionId, string> = Object.fromEntries(
  BUILTIN_META.map((m) => [m.id, m.title]),
) as Record<BuiltinActionId, string>;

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
  { id: "ins-hr", title: "插入分割线", icon: "minus", commandId: "editor:insert-horizontal-rule", section: "d-insert", defaultOn: false },
  { id: "ins-table", title: "插入表格", icon: "table", commandId: "editor:insert-table", section: "d-insert", defaultOn: false },
  { id: "ins-math", title: "插入数学块", icon: "sigma", commandId: "editor:insert-mathblock", section: "d-insert", defaultOn: false },
  // ── 调整（b-adjust）补充 ──
  // ── 编辑（c-clipboard）撤销/重做 ──
  { id: "edt-undo", title: "撤销", icon: "undo", commandId: "editor:undo", section: "c-clipboard", defaultOn: true },
  { id: "edt-redo", title: "重做", icon: "redo", commandId: "editor:redo", section: "c-clipboard", defaultOn: true },
  { id: "adj-swap-up", title: "与上一行交换", icon: "arrow-up-to-line", commandId: "editor:swap-line-up", section: "b-adjust", defaultOn: false },
  { id: "adj-swap-down", title: "与下一行交换", icon: "arrow-down-to-line", commandId: "editor:swap-line-down", section: "b-adjust", defaultOn: false },
  // ── 编辑（c-clipboard）补充 ──
  { id: "edt-toggle-task", title: "切换任务状态", icon: "check-square", commandId: "editor:toggle-checklist-status", section: "c-clipboard", defaultOn: false },
  { id: "edt-rename-heading", title: "重命名标题", icon: "pencil", commandId: "editor:rename-heading", section: "c-clipboard", defaultOn: false },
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
          })),
        ]
      : [];
    const block: CustomCommand[] = BLOCK_COMMAND_META.filter((m) => m.section === meta.id)
      .map((m) => ({
        id: m.id, title: m.title, icon: m.icon,
        type: "block" as const, value: m.id, enabled: true,
      }));
    return { id: meta.id, label: meta.label, commands: [...builtin, ...obsidian, ...wrap, ...block] };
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
  return categories.map((cat, ci) => ({
    id: cat.id || `cat-${ci}`,
    label: cat.label || `分类 ${ci + 1}`,
    commands: (cat.commands ?? []).map((cmd, ki) => ({
      id: cmd.id || `cmd-${ci}-${ki}`,
      title: cmd.title || "未命名命令",
      icon: cmd.icon || "pencil",
      type: cmd.type || "builtin",
      value: cmd.value ?? "",
      codeLang: cmd.codeLang ?? "",
      insertPosition: cmd.insertPosition === "lineStart" ? "lineStart" : "cursor",
      enabled: cmd.enabled !== false,
    })),
  }));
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
 * 加载设置：兼容旧版固定 enabled 结构。
 * 若存的是新结构（有 categories）则规范化后做增量升级；
 * 否则把旧的 enabled 逐项迁移成默认分类下的命令，保留用户此前的开关状态。
 */
export function migrateSettings(data: unknown): LineActionsSettings {
  const obj = (data ?? {}) as Partial<LineActionsSettings> & LegacySettings;
  const rawDelay = obj.hoverExpandDelay ?? DEFAULT_HOVER_EXPAND_DELAY;
  const rawGap = obj.toolbarGap ?? DEFAULT_TOOLBAR_GAP;
  const base: Omit<LineActionsSettings, "categories" | "schemaVersion"> = {
    toolbarPosition: obj.toolbarPosition ?? "below",
    toolbarGap:
      typeof rawGap === "number" && Number.isFinite(rawGap)
        ? Math.min(TOOLBAR_GAP_MAX, Math.max(TOOLBAR_GAP_MIN, Math.round(rawGap)))
        : DEFAULT_TOOLBAR_GAP,
    triggerMode: obj.triggerMode ?? "click",
    submenuMode: obj.submenuMode ?? "click",
    toolbarLayout: obj.toolbarLayout === "double" ? "double" : "single",
    commandDisplayMode: obj.commandDisplayMode === "text" ? "text" : "icon",
    hoverExpandDelay: Math.min(
      HOVER_EXPAND_DELAY_MAX,
      Math.max(HOVER_EXPAND_DELAY_MIN, rawDelay),
    ),
    selectionEnabled: obj.selectionEnabled ?? true,
    selectionTrigger: obj.selectionTrigger === "button" ? "button" : "auto",
    locale: normalizeLocale(obj.locale),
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
  toolbarPosition: "below",
  toolbarGap: DEFAULT_TOOLBAR_GAP,
  triggerMode: "click",
  submenuMode: "click",
  toolbarLayout: "single",
  commandDisplayMode: "icon",
  hoverExpandDelay: DEFAULT_HOVER_EXPAND_DELAY,
  selectionEnabled: true,
  selectionTrigger: "auto",
  locale: "auto",
  categories: makeDefaultCategories(),
  schemaVersion: CURRENT_SCHEMA_VERSION,
};
