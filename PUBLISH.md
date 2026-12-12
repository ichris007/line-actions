# Line Actions 发布指南

这份指南按你的实际流程写：先在 GitHub 网页新建 repository，再用 GitHub Desktop 发布代码，之后创建 GitHub Release，最后提交到 Obsidian 官方社区插件目录。

## 0. 本次发布信息

- 插件 ID：`line-actions`
- 插件名称：`Line Actions`
- 版本：`0.2.0`
- 建议仓库名：`obsidian-line-actions`
- 建议仓库地址：`https://github.com/ichris007/obsidian-line-actions`
- GitHub Release Tag：`0.2.0`，注意不要写成 `v0.2.0`

如果你在 GitHub 上用了别的仓库名，只需要把社区目录提交里的 `repo` 字段改成你的真实地址，例如 `ichris007/你的仓库名`。

## 1. 准备要上传的文件

我已经准备了一个干净目录：

```text
/Users/chris/WorkBuddy/Obsidian/2026-12-12-2334-行首快捷操作评估/output/line-actions/github-repo/
```

这个目录里是不带 `node_modules` 的发布版源码和材料。

注意：

- `main.js` 已经在目录里，但 `.gitignore` 会把它排除在 Git 仓库之外。
- 这是 Obsidian 官方推荐做法：`main.js` 不提交进 Git，只作为 GitHub Release 附件上传。
- 不要把本地的 `main.js` 删掉，创建 Release 时要用它。

## 2. 在 GitHub 网页新建 repository

1. 打开 <https://github.com/new>。
2. Owner 选择：`ichris007`。
3. Repository name 填：`obsidian-line-actions`。
4. Description 可填：

   ```text
   Hover a line to reveal a compact gutter toolbar for formatting, editing, inserting, and running Obsidian commands.
   ```

5. 选择 `Public`。
6. 不要勾选 `Add a README file`。
7. 不要勾选 `Add .gitignore`。
8. 不要勾选 `Choose a license`。
9. 点击 `Create repository`。

原因：本地已经有 README、.gitignore 和 LICENSE。网页端如果先创建这些文件，后面容易冲突。

## 3. 用 GitHub Desktop 克隆并提交

1. 打开 GitHub Desktop。
2. 点击 `File` > `Clone repository...`。
3. 选择 `URL` 标签。
4. 粘贴：

   ```text
   https://github.com/ichris007/obsidian-line-actions.git
   ```

5. 选择一个本地空文件夹作为克隆位置。
6. 点击 `Clone`。
7. 打开 Finder，进入第 0 步里的 `github-repo/` 文件夹。
8. 复制里面所有文件，包括隐藏的 `.gitignore`。
   - macOS 可按 `Command + Shift + .` 显示隐藏文件。
9. 粘贴到刚刚 GitHub Desktop 克隆出来的本地仓库文件夹。
10. 回到 GitHub Desktop，确认文件变更列表里能看到：
    - `README.md`
    - `manifest.json`
    - `styles.css`
    - `versions.json`
    - `LICENSE`
    - `.gitignore`
    - `src/`
    - `screenshot/`（README 中引用的演示 GIF 和截图）
    - 其他发布材料
11. 确认 `screenshot/` 目录里有这三个文件：
    - `line-actions.gif`
    - `line-actions_1.jpg`
    - `line-actions_2.jpg`

   这些图片不需要作为 Release 附件上传；只要提交进仓库，README 就能正常显示。
12. 在左下角 Summary 填：

   ```text
   Prepare Line Actions 0.2.0 release
   ```

13. 点击 `Commit to main`。
14. 点击 `Push origin`。

## 4. 创建 GitHub Release

1. 在浏览器打开你的仓库：

   ```text
   https://github.com/ichris007/obsidian-line-actions
   ```

2. 右侧找到 `Releases`，点击 `Create a new release`，或进入 Releases 后点击 `Draft a new release`。
3. 点击 `Choose a tag`，输入：

   ```text
   0.2.0
   ```

   注意：Obsidian 要求 tag 与 manifest.json 的 version 完全一致，所以不要写 `v0.2.0`。

4. Release title 填：

   ```text
   0.2.0
   ```

5. Description 复制 `RELEASE_NOTES.md` 里的内容。
6. 在 `Attach assets` 区域上传下面三个文件：

   ```text
   main.js
   manifest.json
   styles.css
   ```

   这三个文件都在 `github-repo/` 目录里。

7. 点击 `Publish release`。

## 5. 提交到 Obsidian 官方社区插件目录

当前官方流程是通过 community.obsidian.md 提交，不是老教程里的 obsidian-releases PR 方式。

1. 打开 <https://community.obsidian.md>。
2. 用 Obsidian 账号登录。
3. 在个人资料里找到 `GitHub`，点击 `Connect`，按提示授权 GitHub。
4. 左侧进入 `Plugins`。
5. 点击 `New plugin`。
6. GitHub repository URL 填：

   ```text
   https://github.com/ichris007/obsidian-line-actions
   ```

7. Owner 选择你自己：`ichris007 / 裴小科 / Chris`。
8. 勾选开发者政策和持续维护确认。
9. 点击 `Submit`。

`community-plugin-entry.json` 是备用材料。如果官方页面要求填写或粘贴条目信息，就用里面的内容；其中 `repo` 要按你真实仓库名调整。

## 6. 提交后检查

提交后看官方页面的自动检查结果。常见需要处理的问题：

- `manifest.json` 不在仓库根目录；
- Release tag 不是 `0.2.0`；
- Release 没上传 `main.js`、`manifest.json`、`styles.css`；
- README 没有说明用途和使用方法；
- 缺 LICENSE；
- 仓库不是 Public；
- `manifest.json` 里的 `id` 和社区条目里的 `id` 不一致。

如果需要修正代码，流程是：

1. 改源码；
2. 本地执行 `npm run build`；
3. 提交并 push；
4. 把版本改成 `0.2.1`；
5. 新建 tag 为 `0.2.1` 的 Release；
6. 上传新的三个文件；
7. 回到社区目录页面更新提交。

## 7. 发布成功之后

- 用户以后在 Obsidian 里安装和更新，都会从你的 GitHub Release 拉取文件。
- 你后续只需要：改版本、构建、push、建 Release，不需要重复提交社区目录。
- 可以在 Obsidian 论坛 `Share & showcase` 和 Discord `#updates` 发布公告。
