# Line Actions

[English](./README.md) | [中文](./README_ZH.md)

Line Actions is an Obsidian plugin with two fast formatting entry points: a line-start marker that opens a toolbar for the current line, and a selection panel that appears when you select text to format the selected words.

## Demo

![Line Actions demo](./screenshot/line-actions.gif)

The GIF shows the line-start marker, the category toolbar, and the command menu.

## Screenshots

Category toolbar:

![Line Actions category toolbar](./screenshot/line-actions_1.jpg)

Format commands:

![Line Actions format commands](./screenshot/line-actions_2.jpg)

The red arrows in the screenshots point to the line-start marker.

## Features

- Shows a line-start marker that reflects the current line type: text, heading, quote, list, task, code, table, callout, and more.
- Opens a toolbar above or below the current line, in either a single-row layout (categories, then commands) or a double-row layout (categories on top, the selected category's commands below, matching the selection panel).
- The line-start marker is always visible, so the toolbar can always be opened.
- Includes six built-in categories: Format, Adjust, Edit, Insert, Selection format, and Multiline blocks. You can also create, edit, reorder, enable, and disable your own categories and commands.
- Supports built-in formatting actions, line prefixes, text insertion, code blocks, and Obsidian commands, plus configurable wrap-format and multiline-block command types.
- Provides an icon picker and an Obsidian command picker with search.
- Global command display setting: show command buttons as icons or as text in both the line-start toolbar and the selection panel.
- Selection formatting panel: bold, italic, strikethrough, highlight, inline code, link, comment (`%%...%%`), and clear formatting on selected text. Wrap commands stack and toggle off when applied again.
- The selection panel's "More commands" view switches across all enabled categories, so every configured command is available for the selection. It opens either immediately on selection or via a small button.
- Multiline block commands for selections: bullet / numbered / task lists, code block, callout (first line as the title), quote, remove empty lines, and clear block format. Applying the same format again removes it.
- Multiline indentation commands: increase / decrease indent (preserves relative nesting) and align to left (ignores nesting).
- Heading level commands in Adjust: promote / demote heading level, applied to every heading in the selection. Also swap the current line with the line above or below.
- Undo and Redo commands in Edit.
- Insert category: cursor-position inserts first (date, time, wikilink, embed, Markdown link, tag, image/attachment, task, footnote), then whole-line/block inserts (code block, callout, horizontal rule, table, math block), separated by a vertical divider. "Insert callout" adds a trailing empty quote line so you can keep writing inside it.
- Configurable trigger modes for the first- and second-level menus, hover expand delay, toolbar position, and language.
- Command palette commands: open plugin settings, open the toolbar at the current cursor, and open the formatting panel for the current selection. Bind a hotkey to "Open toolbar at cursor" to open the toolbar right where you are typing, without moving the mouse to the line start.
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

1. Move the mouse over a line in Live Preview; a small marker appears at the start of that line.
2. Click the marker to open the toolbar (or press a hotkey bound to "Open toolbar at cursor" to open it at the cursor).
3. In the single-row layout, select a category, then choose a command. In the double-row layout, click a category on the top row and a command appears below.
4. The settings button at the end of the toolbar opens the plugin settings.
5. Select text in Live Preview to open the selection panel, then pick a wrap format directly or click "More commands" to reach any configured command.

You can change the toolbar position, layout, menu trigger modes, command display, hover delay, and language in the **General** tab of the plugin settings.

The **Commands** tab manages all categories and commands. The **About** tab shows plugin information, version, GitHub link, and author information.

## Settings

- **General**: language; and a Line-start toolbar group with toolbar position, toolbar layout, first-level trigger, second-level trigger, command display, and hover expand delay; plus selection toolbar options.
- **Commands**: custom categories and commands, including built-in actions, prefixes, inserted text, code blocks, wrap formats, multiline blocks, and Obsidian commands.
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
