# Line Actions 0.7.0 发布指南

这份指南按你的实际流程写：**我准备文件 → 你在 GitHub Desktop 提交并推送 → 你在网页创建 Release → 社区目录自动同步**。全程不需要命令行。

## 0. 本次发布信息

- 插件 ID：`line-actions`
- 插件名称：`Line Actions`
- 版本：`0.7.0`
- 仓库：`https://github.com/ichris007/line-actions`
- Release Tag：`0.7.0` —— **不要**写成 `v0.7.0`
- Release 标题：`0.7.0`
- 最低 Obsidian 版本：`1.8.0`
- 平台：仅桌面端

**发布说明文件**（可直接整份复制到 Release Description）：

```text
/Users/chris/WorkBuddy/Obsidian/2026-12-12-2334-行首快捷操作评估/output/line-actions/GitHub_Release_0.7.0_中英文.md
```

这是新增功能版本（Slash 菜单 + 最近命令 + 固定命令 + 跨分类模糊搜索 + 快捷键显示 + 标注块类型面板键盘操作），对比基准 `0.6.1...0.7.0`。如果你只想贴英文，用同目录的 `RELEASE_NOTES.md` 里 0.7.0 那一段。

## 1. 已经替你做完的检查

- `npm run build` 通过（TypeScript 检查 + 打包）。
- 纯逻辑测试通过（Slash 触发解析、`pushRecent` 置顶/去重/截断、`togglePin` 增删、`commandKey` 前缀），测试临时文件已清理。
- 版本号已统一到 0.7.0：`manifest.json`、`package.json`、`package-lock.json`、`versions.json`（主目录与 `github-repo/` 一致）。
- `versions.json` 已包含 `0.7.0: 1.8.0`。
- CHANGELOG、RELEASE_NOTES、本发布指南已更新 0.7.0 段；`GitHub_Release_0.7.0_中英文.md` 已按最终功能重写。
- 本次改动（新增功能）：
  - 新增 Slash 菜单：基于 Obsidian 原生 `EditorSuggest`（浮层定位、方向键、Esc/空格关闭由 Obsidian 托管，`/关键词` 不再写入文档），行首输入 `/` 弹出，可切换空格后触发。
  - 统一命令库：Slash 聚合分类命令 + Obsidian 全库命令，复用同一执行器；新增 `commandKey` / `runCommand` / `recordRecent` / `resolveCommand`，`executeCommand` 改为返回执行成败。
  - 最近命令（按 ID、成功才记、可关、数量 5/8/10/20）、固定命令（菜单内图钉，点击后图标与强调色即时反馈；设置面板拖动排序、位置可选）。
  - 跨分类模糊搜索（命令标题 / ID / 分类名）、可选显示分类。
  - Slash 菜单命令名、分类标签与底部按键提示跟随界面语言（英文界面不再显示中文）；用户自定义标题原样保留。
  - 菜单项显示命令快捷键（优先 `printHotkeyForCommand`，回退 `getHotkeys ?? getDefaultHotkeys`）；行高更紧凑、恢复默认菜单高度；中文分组标签「固定」「最近」。
  - 标注块类型面板支持纯键盘操作（↑↓←→、Home/End、Enter、Esc、高亮与底部提示），`src/quickInputs.ts`；插入/转换标注块后光标落在下一行 `>` 之后（引用块内）。
  - 修复行前缀类命令（标题/列表/引用/行内代码/转正文）整行替换后的光标位置：从 `|## ` 改为 `## |`。
  - 「Shift + 方向键选区松开弹出工具栏」开关（`keyboardSelectionEnabled`，**默认关闭**），设置 → 选区工具栏新增开关；`selection.ts` keyup 仅在开启时触发。
  - 空行行首 Slash 灰色提示：光标位于空行行首且编辑器聚焦时，在光标右侧显示 `Press '/' for commands`（中文界面「按 / 调出命令」），开始输入即消失；开关 `slashHintEnabled`（**默认开启**），设置 → Slash 菜单；仅在 `slashEnabled` 同时开启时显示。
  - 新文件：`src/slash.ts`、`src/slashCommands.ts`、`src/slashHint.ts`；改动：`settings.ts`、`actions.ts`、`toolbar.ts`、`selection.ts`、`main.ts`、`i18n.ts`、`styles.css`、`quickInputs.ts`。
  - 配置 schema 升到 v22，存量配置原地升级；**新增设置项均带默认值（空行提示默认开启，Shift + 方向键开关默认关闭），不破坏已有配置**。
- 双语 README（根目录版与 `github-repo/` 带截图版）已补「3.3 Slash 命令菜单」小节、快速开始 `/` 步骤、设置一览（含 Shift+方向键开关与 Slash 选项），并保留各自原有截图/演示链接版本。
- 主目录与 `github-repo/` 的交付文件已核对一致（README 的历史差异除外）。

## 2. 准备要上传的文件

干净发布目录：

```text
/Users/chris/WorkBuddy/Obsidian/2026-12-12-2334-行首快捷操作评估/output/line-actions/github-repo/
```

里面是不带 `node_modules` 的发布版源码和材料，包含：

- `main.js`
- `manifest.json`
- `styles.css`
- `README.md`、`README_ZH.md`
- `LICENSE`
- `versions.json`
- `.gitignore`（隐藏文件）
- `CHANGELOG.md`、`RELEASE_NOTES.md`
- `community-plugin-entry.json`
- `PUBLISH.md`
- `GitHub_Release_0.7.0_中英文.md`
- `esbuild.config.mjs`、`tsconfig.json`、`package.json`、`package-lock.json`
- `src/`（完整源码，含新增的 `slash.ts`、`slashCommands.ts`）
- `screenshot/`

注意：

- `main.js` 已在目录里。**无论它是否提交进 Git，创建 Release 时都必须把它作为附件上传**；别把它从本地删掉。当前 `github-repo/.gitignore` 没有忽略 `main.js`，所以复制后会跟其它文件一起出现在 GitHub Desktop 的变更里——提交它也没问题。只有一点要记住：Release 附件必须是这份 0.7.0 构建产物。
- macOS 显示隐藏文件：`Command + Shift + .`。

## 3. 用 GitHub Desktop 提交代码

1. 打开 GitHub Desktop，打开已克隆的仓库：
   ```text
   https://github.com/ichris007/line-actions.git
   ```
2. 打开 Finder，进入上面第 2 步的 `github-repo/` 文件夹。
3. 全选里面所有文件（**包括隐藏的 `.gitignore`**），复制。
4. 粘贴到 GitHub Desktop 克隆出来的本地仓库文件夹，遇到同名文件选择替换。
5. 回到 GitHub Desktop，确认变更里至少有：
   - `manifest.json`、`versions.json`
   - `package.json`、`package-lock.json`
   - `CHANGELOG.md`、`RELEASE_NOTES.md`、`PUBLISH.md`
   - `GitHub_Release_0.7.0_中英文.md`
   - 改动/新增源码：`src/slash.ts`、`src/slashCommands.ts`、`src/quickInputs.ts`、`src/settings.ts`、`src/actions.ts`、`src/toolbar.ts`、`src/selection.ts`、`src/main.ts`、`src/i18n.ts`
   - `styles.css`、`main.js`
6. Summary 填：
   ```text
   Line Actions 0.7.0: add Slash command menu with recent, pinned, hotkeys, and fuzzy search
   ```
7. 点 `Commit to main`，再点 `Push origin`。

## 4. 创建 GitHub Release

1. 浏览器打开：
   ```text
   https://github.com/ichris007/line-actions
   ```
2. 右侧 `Releases` → `Create a new release`。
3. `Choose a tag` 输入 `0.7.0`（**不要带 v**）。
4. Release title 填 `0.7.0`。
5. Description 整份复制 `GitHub_Release_0.7.0_中英文.md` 的内容；只要英文就复制 `RELEASE_NOTES.md` 的 0.7.0 段。
6. `Attach assets` 上传三个文件（都从 `github-repo/` 里取，确保是 0.7.0 构建产物）：
   ```text
   main.js
   manifest.json
   styles.css
   ```
   上传前可右键文件 → 快速查看，确认 `manifest.json` 里 `"version": "0.7.0"`。
7. 点 `Publish release`。

## 5. 确认社区目录版本更新

1. 打开 `https://community.obsidian.md`，进入插件提交页面。
2. 确认插件条目状态正常；新版本由 GitHub Release 自动扫描同步，通常无需重新提交审核。
3. 仓库地址栏应是：
   ```text
   https://github.com/ichris007/line-actions
   ```
4. 若页面要求确认版本号，填 `0.7.0`。
5. 插件已支持热重载：用户在设置里关闭再启用插件（或用走生命周期的重载工具）即可生效，无需完全重启。若用户用的是只替换 `main.js` 的热重载工具，则仍需重启一次；新安装用户最低要 Obsidian `1.8.0`。
6. 本次为新功能版本（含 schema v22 迁移），上传新的 Release 后由社区目录自动扫描同步；若页面要求重新审核，正常提交即可。

## 6. 建议先做的回归（新功能，风险高于纯修复）

发布前建议在真机 Obsidian 里过一遍：

- 默认主题 + Minimal 主题：行首输入 `/` 弹菜单、方向键/回车/Esc、空格后触发开关。
- 空行行首 Slash 提示：光标停在空行行首出现灰色提示（中文「按 / 调出命令」/ 英文 `Press '/' for commands`），输入字符后消失；有内容的行不出现；分栏失焦的编辑器不出现；设置里关闭开关后立即消失。
- 若同时装了核心斜杠命令：确认是否出现两个菜单，按设置提示处理。
- 最近命令：执行几条命令后顶部显示、重复执行置顶且不重复、数量上限、开关。
- 固定命令：菜单里图钉收藏/取消（图标与强调色即时变化）、设置面板拖动排序、位置上下切换；中文分组标签为「固定」「最近」。
- 搜索：中文/英文/ID/分类名模糊匹配、显示分类开关。
- 菜单显示：一屏行数明显变多但整体高度适中；命令右侧显示快捷键（Mac `⌘B` / Win `Ctrl+B`，与「设置 → 快捷键」一致）。
- 标注块类型面板：不碰鼠标，↑↓←→ 循环移动高亮、Home/End、Enter 插入/转换、Esc 取消；Slash 里 Enter 选中「插入标注块」那一击不会误确认；输入法组合中不误触。
- 输入法：中文打字状态下不误触发；表格/代码块行首、双击工具栏、Shift+方向键选区不受影响。

## 7. 不需要处理的审核项

以下项目是建议或警告，不会导致审核失败：

- `Missing GitHub artifact attestations`：可选的安全增强，不是必须项。
- `Clipboard Access`：复制 / 剪切功能必须访问剪贴板；点「插入 Markdown 链接」时会读取剪贴板判断是否含 URL 并预填，README 已披露，不上传、不保存。
- `execCommand is deprecated`：仅作为旧环境剪贴板回退路径，优先使用现代 Clipboard API。
- `getSettingDefinitions()`：这是 Obsidian 1.13 的新设置搜索 API；当前最低版本是 1.8.0，暂不采用。
- CSS 的 `:has` / `!important` / `multicolumn`：`:has` 与 `!important` 是为修复用户报告的 gutter 宽度跳动、主题附加留白等问题而专门加的，去掉会回归；`column-gap` 在 1.8.0 完全支持，警告基于更老的 1.7.4 基线。
- 若审核仍报 `no-static-styles-assignment`：确认下载的是 0.7.0 的 `main.js`（含 `setCssStyles`），且仓库已 Push 对应源码。
