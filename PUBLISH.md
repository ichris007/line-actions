# Line Actions 发布指南

这份指南按你的实际流程写：GitHub 网页新建 repository → GitHub Desktop 提交代码 → 创建 GitHub Release → 提交到 Obsidian 官方社区插件目录。

## 0. 本次发布信息

- 插件 ID：`line-actions`
- 插件名称：`Line Actions`
- 当前版本：`0.2.1`
- 仓库名：`line-actions`
- 仓库地址：`https://github.com/ichris007/line-actions`
- Release Tag：`0.2.1`，注意不要写成 `v0.2.1`
- 最低 Obsidian 版本：`1.4.0`

## 1. 准备要上传的文件

干净发布目录：

```text
/Users/chris/WorkBuddy/Obsidian/2026-12-12-2334-行首快捷操作评估/output/line-actions/github-repo/
```

这个目录里是不带 `node_modules` 的发布版源码和材料。包含：

- `main.js`
- `manifest.json`
- `styles.css`
- `README.md`
- `LICENSE`
- `versions.json`
- `.gitignore`
- `CHANGELOG.md`
- `RELEASE_NOTES.md`
- `community-plugin-entry.json`
- `PUBLISH.md`
- `src/`
- `screenshot/`

注意：

- `main.js` 已经在目录里，但 `.gitignore` 会把它排除在 Git 仓库之外。
- 这是官方推荐做法：`main.js` 不提交进 Git，只作为 GitHub Release 附件上传。
- 不要把本地的 `main.js` 删掉，创建 Release 时要用它。

## 2. 用 GitHub Desktop 提交代码

1. 打开 GitHub Desktop。
2. 打开已克隆的仓库：
   ```text
   https://github.com/ichris007/line-actions.git
   ```
3. 打开 Finder，进入第 1 步里的 `github-repo/` 文件夹。
4. 复制里面所有文件，包括隐藏的 `.gitignore`。
   - macOS 可按 `Command + Shift + .` 显示隐藏文件。
5. 粘贴到 GitHub Desktop 克隆出来的本地仓库文件夹。
6. 回到 GitHub Desktop，确认变更里有：
   - `manifest.json`
   - `styles.css`
   - `src/`
   - `versions.json`
   - `RELEASE_NOTES.md`
   - `CHANGELOG.md`
   - `community-plugin-entry.json`
   - `PUBLISH.md`
   - 以及其它发布材料
7. Summary 填：
   ```text
   Fix community review issues for Line Actions 0.2.1
   ```
8. 点击 `Commit to main`。
9. 点击 `Push origin`。

## 3. 创建新的 GitHub Release

1. 在浏览器打开仓库：
   ```text
   https://github.com/ichris007/line-actions
   ```
2. 右侧找到 `Releases`，点击 `Create a new release`。
3. `Choose a tag` 输入：
   ```text
   0.2.1
   ```
   注意：不要写 `v0.2.1`。
4. Release title 填：
   ```text
   0.2.1
   ```
5. Description 复制 `RELEASE_NOTES.md` 里的内容。
6. 在 `Attach assets` 区域上传下面三个文件：

   ```text
   main.js
   manifest.json
   styles.css
   ```

7. 点击 `Publish release`。

## 4. 回到社区目录页面重新提交

1. 打开：
   ```text
   https://community.obsidian.md
   ```
2. 进入你的插件提交页面。
3. 重新运行检查，或按页面提示重新提交审核。
4. GitHub repository URL 填：
   ```text
   https://github.com/ichris007/line-actions
   ```
5. 如果页面询问版本号，使用 `0.2.1`。

## 5. 不需要处理的审核项

以下项目是建议或警告，不会导致审核失败：

- `Missing GitHub artifact attestations`：可选的安全增强，不是必须项。
- `Clipboard Access`：本插件的复制/剪切功能必须访问剪贴板，README 已披露。
- `execCommand is deprecated`：仅作为旧环境剪贴板回退路径，优先使用现代 Clipboard API。
- `getSettingDefinitions()`：这是 Obsidian 1.13 的新设置搜索 API；当前最低版本是 1.4.0，暂不采用。
