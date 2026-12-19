import { Platform, type App } from "obsidian";
import type { CustomCommand, LineActionsSettings } from "./settings";
import { commandKey, listObsidianCommands, wrapObsidianCommand } from "./actions";
import { t, resolveCategoryLabel, resolveCommandTitle } from "./i18n";

/** Slash 菜单分组 */
export type SlashSection = "pinned" | "recent" | "all";

/** Slash 菜单中的一条候选项：命令本体 + 展示用分类标签 + 稳定 key + 所属分组 */
export interface SlashItem {
  command: CustomCommand;
  categoryLabel: string;
  key: string;
  section: SlashSection;
  /** 命令当前生效的快捷键展示文本（无快捷键则 undefined） */
  hotkey?: string;
}

/** 热键管理器的最小运行时接口（Obsidian 未在公开类型中暴露 hotkeyManager） */
interface RawHotkey {
  modifiers: string[];
  key: string;
}

interface HotkeyManagerLike {
  getHotkeys?: (commandId: string) => RawHotkey[] | null | undefined;
  getDefaultHotkeys?: (commandId: string) => RawHotkey[] | null | undefined;
  printHotkeyForCommand?: (commandId: string) => string;
}

const KEY_LABELS: Record<string, string> = {
  ArrowUp: "↑",
  ArrowDown: "↓",
  ArrowLeft: "←",
  ArrowRight: "→",
  Enter: "↵",
  Escape: "Esc",
  Space: "Space",
  Tab: "Tab",
  Backspace: "⌫",
  Delete: "Del",
};

/** 把一条 Hotkey 转成平台习惯的展示文本（macOS 用符号，其他平台用 Ctrl+ 形式）。 */
function formatHotkey(hotkey: RawHotkey): string {
  const modLabels: Record<string, string> = Platform.isMacOS
    ? { Mod: "⌘", Ctrl: "⌃", Meta: "⌘", Shift: "⇧", Alt: "⌥" }
    : { Mod: "Ctrl", Ctrl: "Ctrl", Meta: "Win", Shift: "Shift", Alt: "Alt" };
  const mods = (hotkey.modifiers ?? []).map((m) => modLabels[m] ?? m);
  let key = KEY_LABELS[hotkey.key] ?? hotkey.key ?? "";
  if (key.length === 1 && /[a-z]/.test(key)) key = key.toUpperCase();
  return Platform.isMacOS ? [...mods, key].join("") : [...mods, key].join("+");
}

/** 读取命令当前生效的快捷键（用户自定义优先，否则用命令默认），返回展示文本。 */
export function commandHotkeyLabel(app: App, commandId: string): string | undefined {
  if (!commandId) return undefined;
  const manager = (app as unknown as { hotkeyManager?: HotkeyManagerLike }).hotkeyManager;
  if (!manager) return undefined;
  // 优先用 Obsidian 自带的格式化（与设置面板里的显示一致）
  try {
    const pretty = manager.printHotkeyForCommand?.(commandId)?.trim();
    if (pretty) return pretty;
  } catch {
    // 内部接口异常时退回手动格式化
  }
  const hotkeys = manager.getHotkeys?.(commandId) ?? manager.getDefaultHotkeys?.(commandId);
  if (!hotkeys || hotkeys.length === 0) return undefined;
  const labels = hotkeys.map(formatHotkey).filter(Boolean);
  return labels.length > 0 ? labels.join(" / ") : undefined;
}

/** 仅 Obsidian 原生命令才有 Obsidian 快捷键；插件自有命令暂不注册热键。 */
function hotkeyForCommand(app: App, command: CustomCommand): string | undefined {
  return command.type === "obsidian" ? commandHotkeyLabel(app, command.value) : undefined;
}

/** 聚合命令来源：Line Actions 各分类的已启用命令 + Obsidian 全库命令 */
export function collectSlashItems(app: App, settings: LineActionsSettings): SlashItem[] {
  const items: SlashItem[] = [];
  for (const cat of settings.categories) {
    const categoryLabel = resolveCategoryLabel(cat.id, cat.label);
    for (const cmd of cat.commands) {
      if (!cmd.enabled) continue;
      // 内置命令的存储标题可能是另一种语言（首次生成时写入），展示与搜索统一用当前语言标题；
      // 用户自定义标题（与任一语言默认值都不符）由 resolveCommandTitle 原样保留。
      const displayCmd: CustomCommand = {
        ...cmd,
        title: resolveCommandTitle(cmd.id, cmd.title),
      };
      items.push({
        command: displayCmd,
        categoryLabel,
        key: commandKey(cmd),
        section: "all",
        hotkey: hotkeyForCommand(app, cmd),
      });
    }
  }
  const obsidianLabel = t("categoryObsidian");
  for (const info of listObsidianCommands(app)) {
    const cmd = wrapObsidianCommand(info);
    items.push({
      command: cmd,
      categoryLabel: obsidianLabel,
      key: commandKey(cmd),
      section: "all",
      hotkey: hotkeyForCommand(app, cmd),
    });
  }
  return items;
}

/** 子序列模糊匹配：query 的每个字符按顺序出现在 text 中即命中，返回分数（越高越好），否则 null。 */
function subsequenceScore(query: string, text: string): number | null {
  if (!query) return 0;
  const q = query.toLowerCase();
  const s = text.toLowerCase();
  let qi = 0;
  let score = 0;
  let prevIndex = -1;
  for (let i = 0; i < s.length && qi < q.length; i++) {
    if (s[i] === q[qi]) {
      // 连续匹配加分，开头匹配加分
      score += prevIndex === i - 1 ? 3 : 1;
      if (i === 0) score += 2;
      prevIndex = i;
      qi++;
    }
  }
  return qi === q.length ? score : null;
}

/** 对一条候选项计算最佳匹配分：匹配标题、ID、value、分类标签，取最高分。 */
function itemScore(query: string, item: SlashItem, fuzzy: boolean): number | null {
  const fields = [
    item.command.title,
    item.command.id,
    item.command.value,
    item.categoryLabel,
  ];
  let best: number | null = null;
  for (const field of fields) {
    if (!field) continue;
    if (!fuzzy) {
      if (field.toLowerCase().includes(query.toLowerCase())) {
        best = Math.max(best ?? 0, 1);
      }
      continue;
    }
    const score = subsequenceScore(query, field);
    if (score !== null) best = Math.max(best ?? 0, score);
  }
  return best;
}

/** 构建最终菜单项：过滤 + 搜索 + 排序 + 分组。
 *  分组顺序由 pinPosition 决定：above = Pin→Recent→其它；below = Recent→Pin→其它。
 *  同组内：Pin/Recent 按用户排序，其它按匹配分降序；有搜索词时只保留匹配项。 */
export function buildSlashItems(
  app: App,
  settings: LineActionsSettings,
  query: string,
): SlashItem[] {
  const all = collectSlashItems(app, settings);
  const q = query.trim();
  const pinned = settings.pinEnabled ? settings.pinnedCommandIds : [];
  const recent = settings.recentEnabled ? settings.recentCommandIds : [];
  const fuzzy = settings.slashFuzzySearch;
  const pinFirst = settings.pinPosition !== "below";

  interface Scored {
    item: SlashItem;
    score: number | null;
    pinRank: number;
    recentRank: number;
    section: SlashSection;
    groupRank: number;
  }
  const scored: Scored[] = [];
  const seen = new Set<string>();
  for (const item of all) {
    if (seen.has(item.key)) continue;
    seen.add(item.key);
    const score = q ? itemScore(q, item, fuzzy) : 0;
    if (q && score === null) continue;
    const pinRank = pinned.indexOf(item.key);
    const recentRank = recent.indexOf(item.key);
    // 分组：Pin 优先归属 pinned，其次 recent，其余 all
    const section: SlashSection = pinRank >= 0 ? "pinned" : recentRank >= 0 ? "recent" : "all";
    const groupRank = section === "pinned" ? (pinFirst ? 0 : 1)
      : section === "recent" ? (pinFirst ? 1 : 0)
      : 2;
    scored.push({ item, score, pinRank, recentRank, section, groupRank });
  }

  scored.sort((a, b) => {
    if (a.groupRank !== b.groupRank) return a.groupRank - b.groupRank;
    if (a.section === "pinned") return a.pinRank - b.pinRank;
    if (a.section === "recent") return a.recentRank - b.recentRank;
    if ((b.score ?? 0) !== (a.score ?? 0)) return (b.score ?? 0) - (a.score ?? 0);
    return a.item.command.title.localeCompare(b.item.command.title);
  });

  return scored.map((s) => ({ ...s.item, section: s.section }));
}

/** 按 key 查找候选项（用于把 Recent/Pin 的 ID 解析成可展示项） */
export function findSlashItem(app: App, settings: LineActionsSettings, key: string): SlashItem | null {
  return collectSlashItems(app, settings).find((item) => item.key === key) ?? null;
}
