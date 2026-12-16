# Line Actions 0.5.0

**Requires / 最低版本：** Obsidian 1.8.0+  
**Platform / 平台：** Desktop only / 仅桌面端  
**Tag / 标签：** `0.5.0` (do not use `v0.5.0` / 不要带 `v`)

---

## English

Line Actions 0.5.0 adds two new interactions and fixes the line-start marker where tables were involved. The marker is no longer a CodeMirror gutter element: it is now a small floating badge positioned from the actual DOM rectangle, so it stays where it belongs and never moves into a table cell.

### Highlights

- **Callout type picker.** **Insert callout** now expands a list of all 13 Obsidian callout types. Pick one and it is inserted directly, with a trailing empty `>` line ready for writing. The multiline **Callout** block command opens the same picker and converts the whole selection to the chosen type.
- **Link input dialog.** **Insert Markdown link** opens a compact form. Selected text is prefilled as the link text; with no selection you can enter both text and URL. A URL found on the clipboard is filled in automatically. Enter inserts, Escape cancels, and the cursor stays at the inserted link.
- **Line-start marker rebuilt.** The marker is now a `position: fixed` badge anchored to the editor's left edge. Source positions decide *which* line to act on; DOM rectangles decide *where* to draw. This fixes the marker jumping into cells and stops it from intercepting table cell clicks.
- **Cleaner badge.** The badge is a compact, slightly transparent card with a border and subtle shadow, so it stays readable over line numbers. A decorative six-dot grip sits next to the marker (no action yet). Theme authors can tune the opacity with `--line-actions-badge-alpha` (default `92%`; `100%` is fully opaque).
- **Stable editor width.** Gutter width, button padding, and line-number spacing were tuned so hovering a heading no longer shifts the editor's left boundary.

### Added

- Callout type picker with all 13 built-in Obsidian types: Note, Summary, Info, Todo, Tip, Success, Question, Warning, Failure, Danger, Error, Example, and Quote. Labels follow the plugin language.
- The same picker for the multiline **Callout** command; it can also switch the type of an existing callout.
- Link input dialog shared by **Insert Markdown link** and the selection-format **Link** command: selected-text prefill, no-selection text + URL inputs, clipboard URL detection, protocol validation, incomplete-URL hint, Enter to confirm, Escape to cancel, and cursor preservation.
- Decorative six-dot grip next to the line-start marker.
- `--line-actions-badge-alpha` CSS variable for the badge background opacity.

### Changed

- Line-start markers are rendered as a fixed floating badge instead of CodeMirror gutter markers. The gutter keeps only an invisible spacer to preserve layout and line-number alignment.
- Badge restyled: semi-transparent card background, border, rounded corners, subtle shadow; the button no longer draws its own separate box, and marker contrast was improved.
- Multiline **Callout** no longer toggles off when applied again. Use **Clear block format** to remove a callout.
- Line-start gutter and line-number spacing were adjusted, including clearing outer margin / padding / gap added by themes.
- Version metadata updated to 0.5.0; `versions.json` now records Obsidian 1.8.0 consistently.

### Fixed

- The `T` / heading marker no longer jumps into a table cell when the cursor is inside a table, and no longer blocks cell operations.
- Hovering a heading line no longer shifts the editor's left edge or reflows long lines.
- Selection with **Shift + arrow keys** is now documented: releasing the arrow key opens the selection panel.
- Community-review cleanup: removed an unused variable, unnecessary type assertions, and Promise-returning setting callbacks. No behavior change.

Full Changelog / 完整变更记录：`0.4.0...0.5.0`

---

## 中文

Line Actions 0.5.0 新增两个交互，并修复了表格场景下的行首标记。行首标记不再是 CodeMirror 的 gutter 元素，而是按真实 DOM 矩形定位的浮动小徽标，因此不会再钻进表格单元格。

### 本次亮点

- **Callout 类型列表。** 点「插入标注块」不再直接插入默认类型，而是展开 Obsidian 内置 13 种类型供选择；选中后直接插入，末尾留一行空的 `>` 方便接着写。多行操作里的「标注块」也用同一份列表，选完把整段选中文字转成对应类型。
- **链接输入弹窗。** 点「插入 Markdown 链接」会弹出小表单：有选区时把选中文字填入链接文本，无选区时可同时输入文字和网址；剪贴板里是 URL 时自动预填。回车插入，ESC 取消，插入后光标留在链接末尾。
- **行首标记重构。** 标记改为贴着编辑区左侧的 `position: fixed` 小徽标：源码位置只决定「操作哪一行」，DOM 矩形才决定「画在哪里」。这样标记不会跑进单元格，也不会再拦截表格单元格的点击。
- **徽标更干净。** 徽标是一张略带透明的小卡片，有边框和轻微阴影，压在行号上依然清晰。标记右侧新增六点拖拽手柄，目前仅作装饰、没有任何动作。主题作者可用 `--line-actions-badge-alpha` 调整透明度（默认 `92%`，`100%` 为完全不透明）。
- **编辑区宽度稳定。** 调整了 gutter 宽度、按钮内边距与行号间距，鼠标划过标题行时左边界不再跳动。

### 新增

- 13 种 Obsidian 内置 callout 类型选择列表：笔记、摘要、信息、待办、提示、成功、问题、警告、失败、危险、错误、示例、引用；名称跟随插件语言。
- 多行处理里的「标注块」也使用同一列表，并可在已有 callout 上切换类型。
- 「插入 Markdown 链接」与选区格式里的「链接」共用输入弹窗：选区文字预填、无选区双输入、剪贴板 URL 预填、协议校验与不完整网址提示、回车确认、ESC 取消、光标保留。
- 行首标记右侧的装饰性六点手柄。
- `--line-actions-badge-alpha` 变量，供主题调整徽标背景透明度。

### 调整

- 行首标记由 CodeMirror gutter 标记改为 fixed 浮动徽标；gutter 只保留一个不可见占位，用于维持布局与行号对齐。
- 徽标样式改为半透明小卡片、边框、圆角和轻微阴影；按钮不再单独画方框，标记对比度提升。
- 多行「标注块」不再「再点一次取消」。要移除标注请使用「清除块格式」。
- 调整行首 gutter 与行号间距，并清掉主题附加的外边距 / 内边距 / 列间距。
- 版本元数据更新到 0.5.0；`versions.json` 统一记录最低版本为 Obsidian 1.8.0。

### 修复

- 光标位于表格单元格内时，`T` / 标题标记不再跳进单元格，也不再阻挡单元格操作。
- 鼠标划过标题行时，编辑区左边界不再右移、长行不再重新折行。
- 补充说明 **Shift + 方向键**选区：松开方向键即弹出选区面板。
- 社区审核建议清理：删除未使用变量、多余类型断言与返回 Promise 的设置回调，无行为变化。

Full Changelog / 完整变更记录：`0.4.0...0.5.0`
