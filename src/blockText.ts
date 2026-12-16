import type { BlockActionId } from "./settings";

/**
 * 多行块转换的纯文本逻辑。
 * 只处理字符串，不依赖 Obsidian / CodeMirror，便于单独测试。
 * 输入是选区覆盖的每一行（不含换行符），输出是转换后的整块文本（行间用 \n 连接）。
 */

/** 行首已有的块标记：标题 / 引用 / callout / 任务 / 无序 / 有序，长的放前面 */
const LEADING_MARK_RE =
  /^(#{1,6}\s+|>\s*\[![^\]]+\][+-]?\s*|>\s?|[-*+]\s+\[[ xX]\]\s+|[-*+]\s+|\d+\.\s+)/;

/** 代码块围栏行 */
const FENCE_RE = /^`{3,}/;

function splitIndent(line: string): { indent: string; body: string } {
  const indent = line.match(/^\s*/)?.[0] ?? "";
  return { indent, body: line.slice(indent.length) };
}

/** 逐行前缀类：无序 / 有序 / 任务 / 引用 */
function prefixLines(action: BlockActionId, lines: string[]): string {
  const marker = (index: number): string => {
    switch (action) {
      case "blk-bullet":
        return "- ";
      case "blk-todo":
        return "- [ ] ";
      case "blk-number":
        return `${index + 1}. `;
      case "blk-quote":
        return "> ";
      default:
        return "";
    }
  };
  const isMarked = (body: string): boolean => {
    if (action === "blk-number") return /^\d+\.\s+/.test(body);
    return body.startsWith(marker(0));
  };
  // 所有非空行都已带目标标记时，再点一次视为取消（toggle）
  const allMarked = lines.every((line) => {
    const { body } = splitIndent(line);
    return body.length === 0 || isMarked(body);
  });

  return lines
    .map((line, index) => {
      const { indent, body } = splitIndent(line);
      if (body.length === 0) return indent;
      const clean = body.replace(LEADING_MARK_RE, "");
      return allMarked ? indent + clean : indent + marker(index) + clean;
    })
    .join("\n");
}

/** 标注块：第一行作为标题 [!note]，其余行作为正文 > ...；再点取消 */
function calloutLines(lines: string[]): string {
  const firstBody = splitIndent(lines[0] ?? "").body;
  const already = /^>\s*\[![^\]]+\]/.test(firstBody);

  return lines
    .map((line, index) => {
      const { indent, body } = splitIndent(line);
      if (already) {
        const clean = body
          .replace(/^>\s*\[![^\]]+\][+-]?\s*/, "")
          .replace(/^>\s?/, "");
        return indent + clean;
      }
      if (body.length === 0) return ">";
      const clean = body.replace(LEADING_MARK_RE, "");
      // 引用标记固定在行首、缩进放到 > 之后：避免 Tab 缩进时整行被当成代码块，导致 callout 断裂
      return index === 0 ? `> [!note] ${indent}${clean}` : `> ${indent}${clean}`;
    })
    .join("\n");
}

/**
 * 剥掉一层已有的 callout 标记或引用前缀，保留其后全部内容
 * （列表符号、任务标记、标题级别、嵌套缩进等）。
 * 这样把已是 callout/引用的选区切换类型时，内部格式与嵌套关系不会被破坏。
 */
function stripOneQuoteLevel(line: string): string {
  const { indent, body } = splitIndent(line);
  const withoutCallout = body.replace(/^>\s*\[![^\]]+\][+-]?\s*/, "");
  const withoutQuote = withoutCallout.replace(/^>\s?/, "");
  return indent + withoutQuote;
}

/** 首行能否作为 callout 标题：空行、普通文本行可以；列表/任务/标题/引用/代码围栏不行 */
function canBeCalloutTitle(line: string): boolean {
  const { body } = splitIndent(line);
  if (body.length === 0) return true;
  if (FENCE_RE.test(body)) return false;
  return !LEADING_MARK_RE.test(body);
}

/**
 * 多行选区 → 指定类型的 callout（始终套用所选类型，不做 toggle 取消）。
 *
 * 与 calloutLines 的区别：
 * - 首行空行也会生成 `[!type]` 标题，避免转换后不成为 callout；
 * - 不再剥离各行原有的列表/任务/标题标记与嵌套缩进，只整体包一层引用，
 *   从而保留选区的嵌套结构与原有格式；
 * - 仅剥一层已有的 callout/引用前缀，用于把现有 callout 切换成别的类型。
 * - 首行是纯文本时作为标题；若是列表/任务等结构化行，则 `[!type]` 独占一行，
 *   避免把列表项抽成标题而破坏其列表语义。
 */
export function calloutLinesWithType(lines: string[], type: string): string {
  if (lines.length === 0) return "";
  const bodies = lines.map(stripOneQuoteLevel);
  const title = `> [!${type}]`;
  const titleFirst = canBeCalloutTitle(bodies[0] ?? "");

  // 引用标记固定在行首、缩进放在 > 之后，避免 Tab 缩进让 callout 断裂
  const bodyLines = bodies.map((body) => (body.length === 0 ? ">" : `> ${body}`));
  if (titleFirst) {
    const first = bodies[0] ?? "";
    bodyLines[0] = first.length === 0 ? title : `${title} ${first}`;
    return bodyLines.join("\n");
  }
  return [title, ...bodyLines].join("\n");
}

/** 代码块：整块用 ``` 包裹；已是围栏块则解开 */
function codeLines(lines: string[]): string {
  const text = lines.join("\n");
  const fenced = text.match(/^```[^\n]*\n([\s\S]*)\n```[ \t]*$/);
  if (fenced) return fenced[1] ?? "";
  const body = text.replace(/^\n+/, "").replace(/\n+$/, "");
  return "```\n" + body + "\n```";
}

/** 清除块格式：去掉行首块标记与围栏行，保留正文和缩进 */
function clearLines(lines: string[]): string {
  return lines
    .map((line) => {
      const { indent, body } = splitIndent(line);
      if (FENCE_RE.test(body)) return indent;
      return indent + body.replace(LEADING_MARK_RE, "");
    })
    .join("\n");
}

/** 删除空行：整行只有空白（空格/Tab）的才删，保留其余行的内容与缩进 */
function removeEmptyLines(lines: string[]): string {
  return lines.filter((line) => line.trim().length > 0).join("\n");
}

/**
 * 缩进类：增加/减少/行首对齐。
 * 增加与减少都以「一个缩进单位」作用到每一行，行与行之间的相对缩进差保持不变，
 * 因此嵌套关系被完整保留；行首对齐则忽略嵌套，把所有行统一拉到最左侧。
 * 缩进单位沿用内置缩进命令的 Tab；减少时兼容 1~4 个空格的缩进。
 */
function indentLines(lines: string[], delta: 1 | -1): string {
  return lines
    .map((line) => {
      if (delta === 1) return "\t" + line;
      if (line.startsWith("\t")) return line.slice(1);
      return line.replace(/^ {1,4}/, "");
    })
    .join("\n");
}

/** 行首对齐：去掉每行行首所有空白（Tab 与空格），忽略嵌套关系 */
function alignLeftLines(lines: string[]): string {
  return lines.map((line) => line.replace(/^\s+/, "")).join("\n");
}

/**
 * 标题升降级：只处理行首的 `#{1,6} ` 标题标记，其余块标记（列表/引用等）的行不动。
 * 升级：少一个 #；一级标题再升级则去掉标记变成正文。
 * 降级：多一个 #（最多六级）；正文行降级为一级标题（与 Obsidian 核心命令一致）。
 * 保留每行原有缩进。
 */
function shiftHeadingLevel(lines: string[], delta: 1 | -1): string {
  return lines
    .map((line) => {
      const { indent, body } = splitIndent(line);
      const match = body.match(/^(#{1,6})(\s+)/);
      if (!match) {
        // 非标题：只有降级时把普通正文提升为一级标题
        if (delta === -1 && body.length > 0 && !LEADING_MARK_RE.test(body)) {
          return indent + "# " + body;
        }
        return line;
      }
      const level = (match[1] ?? "").length;
      const rest = body.slice(match[0].length);
      if (delta === 1) {
        // 升级（级别减小）
        if (level <= 1) return indent + rest;
        return indent + "#".repeat(level - 1) + " " + rest;
      }
      // 降级（级别增大，封顶六级）
      if (level >= 6) return line;
      return indent + "#".repeat(level + 1) + " " + rest;
    })
    .join("\n");
}

/** 执行一种多行块转换，返回转换后的整块文本 */
export function transformBlockLines(action: BlockActionId, lines: string[]): string {
  if (lines.length === 0) return "";
  switch (action) {
    case "blk-bullet":
    case "blk-number":
    case "blk-todo":
    case "blk-quote":
      return prefixLines(action, lines);
    case "blk-callout":
      return calloutLines(lines);
    case "blk-code":
      return codeLines(lines);
    case "blk-clear":
      return clearLines(lines);
    case "blk-remove-empty":
      return removeEmptyLines(lines);
    case "blk-indent":
      return indentLines(lines, 1);
    case "blk-outdent":
      return indentLines(lines, -1);
    case "blk-align-left":
      return alignLeftLines(lines);
    case "blk-heading-promote":
      return shiftHeadingLevel(lines, 1);
    case "blk-heading-demote":
      return shiftHeadingLevel(lines, -1);
    default:
      return lines.join("\n");
  }
}
