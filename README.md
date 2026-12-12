# Line Actions

Line Actions is an Obsidian plugin that reveals a small action marker at the start of the current line. Click the marker to open a horizontal toolbar for formatting, editing, inserting content, and running Obsidian commands.

## Demo

![Line Actions demo](./screenshot/line-actions.gif)

The GIF shows the line-start marker, the first-level category toolbar, and a second-level command menu.

## Screenshots

First-level toolbar:

![Line Actions first-level toolbar](./screenshot/line-actions_1.jpg)

Format submenu:

![Line Actions format submenu](./screenshot/line-actions_2.jpg)

The red arrows in the screenshots point to the line-start marker.

## Features

- Shows a line-start marker that reflects the current line type: text, heading, quote, list, task, code, table, callout, and more.
- Opens a horizontal toolbar above or below the current line.
- Supports two-level menus: categories on the first level and commands on the second level.
- Includes built-in formatting actions, line prefixes, text insertion, code block insertion, and Obsidian commands.
- Lets you create, edit, reorder, enable, and disable your own categories and commands.
- Provides an icon picker and an Obsidian command picker with search.
- Adds two command palette commands: open plugin settings, and open the toolbar for the current line.
- Includes English and Chinese interfaces. The default language follows the system language.

## Installation

Install from the Obsidian Community Plugins directory after this plugin is approved:

1. Open **Settings > Community plugins**.
2. Browse community plugins and search for **Line Actions**.
3. Select **Install**, then **Enable**.

Manual installation:

1. Download `main.js`, `manifest.json`, and `styles.css` from the GitHub release.
2. Create the folder `<vault>/.obsidian/plugins/line-actions/`.
3. Copy those three files into the folder.
4. Reload Obsidian and enable **Line Actions** under **Community plugins**.

## Usage

1. Move the mouse over a line in Live Preview.
2. A small marker appears at the start of that line.
3. Click the marker to open the toolbar.
4. Select a category, then choose a command.
5. The settings button at the end of the toolbar opens the plugin settings.

You can change the toolbar position, first-level trigger, second-level trigger, hover delay, and language in the **General** tab of the plugin settings.

The **Commands** tab manages all categories and commands. The **About** tab shows plugin information, version, GitHub link, and author information.

## Settings

- **General**: language, hover display, menu trigger modes, hover expand delay, toolbar position.
- **Commands**: custom categories and commands, including built-in actions, prefixes, inserted text, code blocks, and Obsidian commands.
- **About**: plugin introduction, version information, GitHub link, and author information.

## Disclosures

- The plugin does not make network requests automatically.
- External links open in a browser only when you click them.
- The plugin stores its settings in `data.json` inside the plugin folder.
- The plugin edits the current note only when you choose an action.
- This version is desktop-only because its main interaction depends on mouse hover.

## Development

```bash
npm install
npm run build
```

`npm run build` runs TypeScript checks and creates the production `main.js` bundle.

## License

MIT. See [LICENSE](./LICENSE).

## 中文说明

Line Actions 是一个 Obsidian 行首快捷操作插件。鼠标停在某一行时，行首会显示当前行类型提示符；点击后弹出横排工具条，可格式化、编辑、插入内容，或运行 Obsidian 命令。

插件支持自定义分类和命令、图标搜索、Obsidian 命令搜索、一级/二级菜单触发方式、工具条上下位置，以及中英文界面。默认语言跟随系统，也可以在「常规」设置中手动切换。

当前版本面向桌面端 Obsidian。
