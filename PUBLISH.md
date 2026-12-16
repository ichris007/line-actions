# Line Actions 0.5.1 发布指南

这份指南按你的实际流程写：**我准备文件 → 你在 GitHub Desktop 提交并推送 → 你在网页创建 Release → 社区目录自动同步**。全程不需要命令行。

## 0. 本次发布信息

- 插件 ID：`line-actions`
- 插件名称：`Line Actions`
- 版本：`0.5.1`
- 仓库：`https://github.com/ichris007/line-actions`
- Release Tag：`0.5.1` —— **不要**写成 `v0.5.1`
- Release 标题：`0.5.1`
- 最低 Obsidian 版本：`1.8.0`
- 平台：仅桌面端

**发布说明文件**（可直接整份复制到 Release Description）：

```text
/Users/chris/WorkBuddy/Obsidian/2026-12-12-2334-行首快捷操作评估/output/line-actions/GitHub_Release_0.5.1_中英文.md
```

这是 0.5.0 之后的补丁更新，Release Note 只写本次两项改动（多行标注块保留格式、热重载支持），对比基准 `0.5.0...0.5.1`。如果你只想贴英文，用同目录的 `RELEASE_NOTES.md` 里 0.5.1 那一段。

## 1. 已经替你做完的检查

- `npm run build` 通过（TypeScript 检查 + 打包）。
- 版本号已统一到 0.5.1：`manifest.json`、`package.json`、`package-lock.json`、`versions.json`。
- `versions.json` 已新增 `0.5.1: 1.8.0`；0.4.0 / 0.5.0 / 0.5.1 都记录最低版本 `1.8.0`。
- 中英文 README、CHANGELOG、RELEASE_NOTES、本发布指南均已更新到 0.5.1。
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
- `src/`（源码，含新增的 `quickInputs.ts`）
- `screenshot/`

注意：

- `main.js` 已在目录里。**无论它是否提交进 Git，创建 Release 时都必须把它作为附件上传**；别把它从本地删掉。当前 `github-repo/.gitignore` 没有忽略 `main.js`，所以复制后会跟其它文件一起出现在 GitHub Desktop 的变更里——提交它也没问题。只有一点要记住：Release 附件必须是这份 0.5.1 构建产物。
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
   - `src/`（本次改动集中在 `gutter.ts`、`main.ts`、`blockText.ts`；0.5.0 新增的 `quickInputs.ts` 也在）
6. Summary 填：
   ```text
   Line Actions 0.5.1: preserve formatting in multiline callouts, support hot reload
   ```
7. 点 `Commit to main`，再点 `Push origin`。

## 4. 创建 GitHub Release

1. 浏览器打开：
   ```text
   https://github.com/ichris007/line-actions
   ```
2. 右侧 `Releases` → `Create a new release`。
3. `Choose a tag` 输入 `0.5.1`（**不要带 v**）。
4. Release title 填 `0.5.1`。
5. Description 整份复制 `GitHub_Release_0.5.1_中英文.md` 的内容；只要英文就复制 `RELEASE_NOTES.md` 的 0.5.1 段。
6. `Attach assets` 上传三个文件（都从 `github-repo/` 里取，确保是 0.5.1 构建产物）：
   ```text
   main.js
   manifest.json
   styles.css
   ```
   上传前可右键文件 → 快速查看，确认 `manifest.json` 里 `"version": "0.5.1"`。
7. 点 `Publish release`。

## 5. 确认社区目录版本更新

1. 打开 `https://community.obsidian.md`，进入插件提交页面。
2. 确认插件条目状态正常；新版本由 GitHub Release 自动扫描同步，通常无需重新提交审核。
3. 仓库地址栏应是：
   ```text
   https://github.com/ichris007/line-actions
   ```
4. 若页面要求确认版本号，填 `0.5.1`。
5. 0.5.1 已支持热重载：用户在设置里关闭再启用插件（或用走生命周期的重载工具）即可生效，无需完全重启。若用户用的是只替换 `main.js` 的热重载工具，则仍需重启一次；新安装用户最低要 Obsidian `1.8.0`。

## 6. 不需要处理的审核项

以下项目是建议或警告，不会导致审核失败：

- `Missing GitHub artifact attestations`：可选的安全增强，不是必须项。
- `Clipboard Access`：复制 / 剪切功能必须访问剪贴板；点「插入 Markdown 链接」时会读取剪贴板判断是否含 URL 并预填，README 已披露，不上传、不保存。
- `execCommand is deprecated`：仅作为旧环境剪贴板回退路径，优先使用现代 Clipboard API。
- `getSettingDefinitions()`：这是 Obsidian 1.13 的新设置搜索 API；当前最低版本是 1.8.0，暂不采用。
