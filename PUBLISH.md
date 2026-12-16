# Line Actions 0.6.0 发布指南

这份指南按你的实际流程写：**我准备文件 → 你在 GitHub Desktop 提交并推送 → 你在网页创建 Release → 社区目录自动同步**。全程不需要命令行。

## 0. 本次发布信息

- 插件 ID：`line-actions`
- 插件名称：`Line Actions`
- 版本：`0.6.0`
- 仓库：`https://github.com/ichris007/line-actions`
- Release Tag：`0.6.0` —— **不要**写成 `v0.6.0`
- Release 标题：`0.6.0`
- 最低 Obsidian 版本：`1.8.0`
- 平台：仅桌面端

**发布说明文件**（可直接整份复制到 Release Description）：

```text
/Users/chris/WorkBuddy/Obsidian/2026-12-12-2334-行首快捷操作评估/output/line-actions/GitHub_Release_0.6.0_中英文.md
```

这是功能更新版本，Release Note 汇总了拖动排序、可配置分隔条、可配置选区工具条、双击工具栏等新功能，对比基准 `0.5.2...0.6.0`。如果你只想贴英文，用同目录的 `RELEASE_NOTES.md` 里 0.6.0 那一段。

## 1. 已经替你做完的检查

- `npm run build` 通过（TypeScript 检查 + 打包）。
- 版本号已统一到 0.6.0：`manifest.json`、`package.json`、`package-lock.json`、`versions.json`。
- `versions.json` 已新增 `0.6.0: 1.8.0`；0.4.0 至 0.6.0 都记录最低版本 `1.8.0`（0.2.x / 0.3.0 仍为 1.4.0，属历史记录）。
- CHANGELOG、RELEASE_NOTES、双语 README、本发布指南已更新到 0.6.0；新建 `GitHub_Release_0.6.0_中英文.md`。
- 本次为功能更新：拖动排序 + 可配置分隔条、选区工具条可配置、行尾快捷入口、双击工具栏、新默认值，schema 由 v14 迁移到 v19（存量配置自动向前迁移）。
- 主目录与 `github-repo/` 的交付文件已核对一致。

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
- `esbuild.config.mjs`、`tsconfig.json`、`package.json`、`package-lock.json`
- `src/`（完整源码）
- `screenshot/`

注意：

- `main.js` 已在目录里。**无论它是否提交进 Git，创建 Release 时都必须把它作为附件上传**；别把它从本地删掉。当前 `github-repo/.gitignore` 没有忽略 `main.js`，所以复制后会跟其它文件一起出现在 GitHub Desktop 的变更里——提交它也没问题。只有一点要记住：Release 附件必须是这份 0.6.0 构建产物。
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
   - `styles.css`
   - `README.md`、`README_ZH.md`
   - `CHANGELOG.md`、`RELEASE_NOTES.md`、`PUBLISH.md`
   - `community-plugin-entry.json`
   - `src/`（本次功能更新涉及 `settings.ts`、`main.ts`、`selection.ts`、`gutter.ts`、`i18n.ts`、`toolbar.ts`、`quickInputs.ts`）
6. Summary 填：
   ```text
   Line Actions 0.6.0: drag-and-drop ordering, configurable dividers and selection toolbar, double-click line toolbar
   ```
7. 点 `Commit to main`，再点 `Push origin`。

## 4. 创建 GitHub Release

1. 浏览器打开：
   ```text
   https://github.com/ichris007/line-actions
   ```
2. 右侧 `Releases` → `Create a new release`。
3. `Choose a tag` 输入 `0.6.0`（**不要带 v**）。
4. Release title 填 `0.6.0`。
5. Description 整份复制 `GitHub_Release_0.6.0_中英文.md` 的内容；只要英文就复制 `RELEASE_NOTES.md` 的 0.6.0 段。
6. `Attach assets` 上传三个文件（都从 `github-repo/` 里取，确保是 0.6.0 构建产物）：
   ```text
   main.js
   manifest.json
   styles.css
   ```
   上传前可右键文件 → 快速查看，确认 `manifest.json` 里 `"version": "0.6.0"`。
7. 点 `Publish release`。

## 5. 确认社区目录版本更新

1. 打开 `https://community.obsidian.md`，进入插件提交页面。
2. 确认插件条目状态正常；新版本由 GitHub Release 自动扫描同步，通常无需重新提交审核。
3. 仓库地址栏应是：
   ```text
   https://github.com/ichris007/line-actions
   ```
4. 若页面要求确认版本号，填 `0.6.0`。
5. 插件已支持热重载：用户在设置里关闭再启用插件（或用走生命周期的重载工具）即可生效，无需完全重启。若用户用的是只替换 `main.js` 的热重载工具，则仍需重启一次；新安装用户最低要 Obsidian `1.8.0`。
6. 本次为常规功能更新，上传新的 Release 后由社区目录自动扫描同步；若页面要求重新审核，正常提交即可。剩余非阻断建议（声明式设置 API、剪贴板访问、`execCommand` 回退、产物证明）无须处理。存量用户配置会由插件自动从旧 schema 迁移到 v19。

## 6. 不需要处理的审核项

以下项目是建议或警告，不会导致审核失败：

- `Missing GitHub artifact attestations`：可选的安全增强，不是必须项。
- `Clipboard Access`：复制 / 剪切功能必须访问剪贴板；点「插入 Markdown 链接」时会读取剪贴板判断是否含 URL 并预填，README 已披露，不上传、不保存。
- `execCommand is deprecated`：仅作为旧环境剪贴板回退路径，优先使用现代 Clipboard API。
- `getSettingDefinitions()`：这是 Obsidian 1.13 的新设置搜索 API；当前最低版本是 1.8.0，暂不采用。
- CSS 的 `:has` / `!important` / `multicolumn`：`:has` 与 `!important` 是为修复用户报告的 gutter 宽度跳动、主题附加留白等问题而专门加的，去掉会回归；`column-gap` 在 1.8.0 完全支持，警告基于更老的 1.7.4 基线。
- 若审核仍报 `no-static-styles-assignment`：确认下载的是 0.6.0 的 `main.js`（含 `setCssStyles`），且仓库已 Push 对应源码。
