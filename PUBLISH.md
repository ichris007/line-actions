# Line Actions 0.8.0 发布指南

这份指南按你的实际流程写：**我准备文件 → 你在 GitHub Desktop 提交并推送 → 你在网页创建 Release → 社区目录自动同步**。全程不需要命令行。

## 0. 本次发布信息

- 插件 ID：`line-actions`
- 插件名称：`Line Actions`
- 版本：`0.8.0`
- 仓库：`https://github.com/ichris007/line-actions`
- Release Tag：`0.8.0` —— **不要**写成 `v0.8.0`
- Release 标题：`0.8.0`
- 最低 Obsidian 版本：`1.8.0`
- 平台：仅桌面端

**发布说明文件**（可直接整份复制到 Release Description）：

```text
/Users/chris/WorkBuddy/Obsidian/2026-12-12-2334-行首快捷操作评估/output/line-actions/GitHub_Release_0.8.0_中英文.md
```

这是 0.7.0 之后的跟进版本（空行行首斜杠提示 + 右键编辑链接 + 链接输入框加宽 + 清空地址移除链接格式），对比基准 `0.7.0...0.8.0`。若只想贴英文，用 `RELEASE_NOTES.md` 的 0.8.0 段。0.7.0 已发布，`GitHub_Release_0.7.0_中英文.md` 只作历史留存，本次不要用它。

## 1. 已经替你做完的检查

- `npm run build` 通过（TypeScript 检查 + 打包）。
- 版本号已统一到 0.8.0：`manifest.json`、`package.json`、`package-lock.json`（两处）、`versions.json`（新增 `0.8.0: 1.8.0`）；主目录与 `github-repo/` 一致。
- CHANGELOG / RELEASE_NOTES 已新增 0.8.0 段，并把混进 0.7.0 段的两条新功能移回；0.7.0 段已恢复为已发布时的内容（schema v21）。
- 本次改动（均在 0.7.0 发布之后）：
  - **空行行首 Slash 灰色提示**：光标位于空行行首且编辑器聚焦时，在光标右侧显示 `Press '/' for commands`（中文界面「按 / 调出命令」），开始输入即消失；开关 `slashHintEnabled`（**默认开启**），设置 → Slash 菜单；仅在 `slashEnabled` 同时开启时显示。新增 `src/slashHint.ts`（CM6 `ViewPlugin` + `Decoration.widget`）。
  - **右键菜单「编辑链接（Line Actions）」**（link 图标）：`editor-menu` 在选区恰好是链接、或光标落在链接内时追加（选区含多条链接时不再追加，避免与 `url-menu` 重复）；`url-menu` 在渲染后的外部链接上右键时用回调传入的 url 到源码里定位同一条链接后追加。原生 `EditLinkModal`（Obsidian Modal + Setting，参考 editing-toolbar）：预填原文本与 URL、保留 `!`/尺寸/title、回车或按钮确认后整条替换、Esc 取消；**地址清空后更新则移除链接格式、保留普通文字**（图片退化为替代文字）；放宽协议校验以兼容 `zotero://` 等自定义协议。新文件 `src/contextMenu.ts`、`src/editLinkModal.ts`；`quickInputs.ts` 导出 `ParsedLink`/`buildLinkMarkdown`/`checkEditedUrl` 供复用；`i18n.ts` 新增相关文案键。
  - **链接输入框加宽**：编辑链接弹窗地址框独占整行、窗口宽 `min(720px, 92vw)`；插入链接浮层显式 `width: min(480px, 92vw)`（原先只设 `max-width`，fixed 浮层会收缩到内容宽度，不生效）。均不影响 Callout 类型列表浮层。
  - 配置 schema 升到 v22，存量配置原地升级；唯一新增设置项 `slashHintEnabled` 默认开启，不破坏已有配置。
- 四份 README（根目录版与 `github-repo/` 带截图版）已包含上述功能说明；`github-repo/` 的截图版保留了用户自行上传的 `slash-menu.png` 等素材。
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
- `GitHub_Release_0.8.0_中英文.md`（本次 Release 说明）
- `GitHub_Release_0.7.0_中英文.md`（历史留存）
- `esbuild.config.mjs`、`tsconfig.json`、`package.json`、`package-lock.json`
- `src/`（完整源码，含 `slash.ts`、`slashCommands.ts`、`slashHint.ts`、`contextMenu.ts`、`editLinkModal.ts`）
- `screenshot/`

注意：

- `main.js` 已在目录里。**无论它是否提交进 Git，创建 Release 时都必须把它作为附件上传**；别把它从本地删掉。当前 `github-repo/.gitignore` 没有忽略 `main.js`，复制后会跟其它文件一起出现在 GitHub Desktop 的变更里——提交它也没问题。只有一点要记住：Release 附件必须是这份 0.8.0 构建产物。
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
   - `GitHub_Release_0.8.0_中英文.md`
   - 新增源码：`src/slashHint.ts`、`src/contextMenu.ts`、`src/editLinkModal.ts`
   - 改动源码：`src/quickInputs.ts`、`src/settings.ts`、`src/i18n.ts`、`src/main.ts`、`styles.css`
   - `main.js`
6. Summary 填：
   ```text
   Line Actions 0.8.0: empty-line slash hint, edit link from context menu, wider link inputs
   ```
7. 点 `Commit to main`，再点 `Push origin`。

## 4. 创建 GitHub Release

1. 浏览器打开：
   ```text
   https://github.com/ichris007/line-actions
   ```
2. 右侧 `Releases` → `Create a new release`。
3. `Choose a tag` 输入 `0.8.0`（**不要带 v**）。
4. Release title 填 `0.8.0`。
5. Description 整份复制 `GitHub_Release_0.8.0_中英文.md` 的内容；只要英文就复制 `RELEASE_NOTES.md` 的 0.8.0 段。
6. `Attach assets` 上传三个文件（都从 `github-repo/` 里取，确保是 0.8.0 构建产物）：
   ```text
   main.js
   manifest.json
   styles.css
   ```
   上传前可右键文件 → 快速查看，确认 `manifest.json` 里 `"version": "0.8.0"`。
7. 点 `Publish release`。

## 5. 确认社区目录版本更新

1. 打开 `https://community.obsidian.md`，进入插件提交页面。
2. 确认插件条目状态正常；新版本由 GitHub Release 自动扫描同步，通常无需重新提交审核。
3. 仓库地址栏应是：
   ```text
   https://github.com/ichris007/line-actions
   ```
4. 若页面要求确认版本号，填 `0.8.0`。
5. 插件已支持热重载：用户在设置里关闭再启用插件（或用走生命周期的重载工具）即可生效，无需完全重启。若用户用的是只替换 `main.js` 的热重载工具，则仍需重启一次；新安装用户最低要 Obsidian `1.8.0`。
6. 本次为新功能版本（含 schema v22 迁移），上传新的 Release 后由社区目录自动扫描同步；若页面要求重新审核，正常提交即可。

## 6. 建议先做的回归（新功能，风险高于纯修复）

发布前建议在真机 Obsidian 里过一遍：

- 空行行首 Slash 提示：光标停在空行行首出现灰色提示（中文「按 / 调出命令」/ 英文 `Press '/' for commands`），输入字符后消失；有内容的行不出现；分栏失焦的编辑器不出现；设置里关闭开关后立即消失。
- 右键「编辑链接」：① 编辑器里把光标放在链接文字中间 → 右键；② 只选中一条链接 → 右键；③ 阅读视图里直接右键外部链接；三种情况都应出现带 `(Line Actions)` 的菜单项。选中含 2 条链接的文字时不应出现两个菜单项。
- 编辑窗口：预填文本/URL 正确，改后回车整条替换；图片保留 `!` 与 `|300x200`；Esc 取消；**清空地址后回车 → 正文只剩普通文字**；中英文界面各测一遍；原有「插入 Markdown 链接」入口（含剪贴板预填）无回归。
- 输入框宽度：编辑链接弹窗地址框独占整行；插入链接浮层宽度适中（480px），Callout 类型列表仍是原来的两列紧凑样式。
- 空行提示开关与 Slash 总开关的联动：关掉 Slash 后提示也应消失。

## 7. 不需要处理的审核项

以下项目是建议或警告，不会导致审核失败：

- `Missing GitHub artifact attestations`：可选的安全增强，不是必须项。
- `Clipboard Access`：复制 / 剪切功能必须访问剪贴板；点「插入 Markdown 链接」时会读取剪贴板判断是否含 URL 并预填，README 已披露，不上传、不保存。
- `execCommand is deprecated`：仅作为旧环境剪贴板回退路径，优先使用现代 Clipboard API。
- `getSettingDefinitions()`：这是 Obsidian 1.13 的新设置搜索 API；当前最低版本是 1.8.0，暂不采用。
- CSS 的 `:has` / `!important` / `multicolumn`：`:has` 与 `!important` 是为修复用户报告的 gutter 宽度跳动、主题附加留白等问题而专门加的，去掉会回归；`column-gap` 在 1.8.0 完全支持，警告基于更老的 1.7.4 基线。
- 若审核仍报 `no-static-styles-assignment`：确认下载的是 0.8.0 的 `main.js`（含 `setCssStyles`），且仓库已 Push 对应源码。
