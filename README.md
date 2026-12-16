# Line Actions

[English](./README.md) | [中文](./README_ZH.md)

Line Actions is an Obsidian plugin with two fast formatting entry points: a line-start marker that opens a toolbar for the current line, and a selection panel that formats the text you select. Both entry points can reach every configured command.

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

### Line-start toolbar

- A marker at the start of each line reflects its type: text, heading, quote, list, task, code, table, callout, and more. It stays visible, so the toolbar is always one click away.
- The marker is a small, compact floating badge above the gutter. A subtle six-dot grip next to it is a decorative placeholder for future block dragging; it has no action today. The badge background is semi-transparent so it stays readable over line numbers — theme authors can override `--line-actions-badge-alpha` in a CSS snippet (default `92%`; `100%` is fully opaque).
- Open the toolbar above or below the line, in a single row (categories, then commands) or a double row (categories on top, the selected category's commands below, matching the selection panel). Defaults are above the line and double-row.
- Six built-in categories: Format, Adjust, Edit, Insert, Selection format, and Multiline blocks. You can also create, edit, enable, and disable your own categories and commands.
- Reorder categories and commands by dragging their grip in the Commands tab (arrow keys also work). Dividers between commands are movable layout elements you can add, move, or delete; several built-in categories come with default dividers. "Restore default order" re-sorts everything to the built-in order while keeping custom items.
- Supports built-in formatting actions, line prefixes, text insertion, code blocks, Obsidian commands, wrap formats, and multiline-block commands.
- Includes an icon picker and a searchable Obsidian command picker.
- Global command display setting: show command buttons as icons or as text in both the line-start toolbar and the selection panel.
- Configurable hover/click triggers for both menu levels and the hover expand delay. First-level menus default to showing icons on hover.

### Selection panel

- Select text in Live Preview and the panel opens automatically, or make it appear via a small button. Holding **Shift + an arrow key** also opens it as soon as you stop selecting.
- **Double-click** in the editor: double-clicking text keeps the normal selection-toolbar behavior; double-clicking an empty spot (empty line, end of line, indentation) opens the toolbar for that line instead. This works in code blocks, tables, and embeds as well, and can be turned off in settings.
- Wrap formats: bold, italic, strikethrough, highlight, inline code, link, comment (`%%...%%`), and clear formatting. Wraps stack, and applying the same one again removes it.
- **Insert Markdown link** (external link) opens a small input: when text is selected, it is filled in as the link text; with no selection you can type both the link text and the URL. A URL on the clipboard is filled in automatically. Common protocols are supported (`https://`, `http://`, `mailto:`, `tel:`, and more) and incomplete addresses prompt you to add a protocol. Enter confirms, Escape cancels, and the cursor stays at the inserted link.
- The panel's first row is configurable: flag any command with **Show in selection toolbar** to pin it there. The default formatting commands come first, then a divider, then the commands you added. At most N commands are shown (default 8, adjustable); a **▸** button expands the rest in place. Toggle the flag from the command editor or from the small eye button at the end of each command row in the Commands tab.
- The panel's **More** button switches across all enabled categories, so every configured command is available for the selection.

### Insert and block actions

- Insert category: cursor-position inserts first (date, time, wikilink, embed, Markdown link, tag, image/attachment, task, footnote), then whole-line/block inserts (code block, callout, horizontal rule, table, math block), separated by a vertical divider.
- **Insert callout** opens a list of all 13 Obsidian callout types; choose one to insert it directly. The block ends with an empty quote line so you can keep writing inside it.
- Multiline block commands on a selection: bullet / numbered / task lists, code block, callout, quote, remove empty lines, and clear block format. The **callout** command opens the same type list; choosing a type converts the whole selection and can switch the type of an existing callout. Lists, task markers, heading levels, and relative indentation inside the selection are preserved. Use "Clear block format" to remove a callout.
- Multiline indentation: increase / decrease indent (preserves relative nesting) and align to left (ignores nesting).
- Heading level commands in Adjust: promote / demote every heading in the selection. Also swap the current line with the line above or below.
- Undo and Redo commands in Edit.

### General

- English and Chinese interfaces; the default language follows the system language.
- Command palette commands: open plugin settings, open the toolbar at the current cursor, and open the formatting panel for the current selection. Bind a hotkey to "Open toolbar at cursor" to open it where you are typing without moving the mouse to the line start.
- Configurable toolbar position, text gap, layout, menu trigger modes, command display, hover delay, and selection toolbar options (selection panel enable/trigger, double-click to open the line toolbar, and the number of commands shown on the selection toolbar's first row).
- Toggling the plugin off and back on (or a hot-reload tool that goes through Obsidian's plugin lifecycle) applies changes immediately without a full restart. A tool that only replaces `main.js` still requires restarting Obsidian.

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

1. In Live Preview, move the mouse over a line; a small marker appears at its start.
2. Click the marker to open the toolbar (or use a hotkey bound to "Open toolbar at cursor" to open it at the cursor).
3. In the single-row layout, select a category, then a command. In the double-row layout, click a category on the top row and its commands appear below.
4. The settings button at the end of the toolbar opens the plugin settings.
5. Select text in Live Preview to open the selection panel, then click a wrap format directly or **More** to use any configured command. You can also select with **Shift + arrow keys**; the panel opens when you release the arrow key.
6. Choose **Insert callout** or the **callout** multiline action, then pick a type from the list. Choose **Insert Markdown link** to enter or confirm a URL; Enter inserts it and Escape cancels.

The **General** tab of the plugin settings controls toolbar position, text gap, layout, menu triggers, command display, hover delay, double-click behavior, and language. The **Commands** tab manages all categories and commands (drag to reorder, add/move dividers, restore default order). The **About** tab shows plugin information, version, GitHub link, and author information.

## Settings

- **General**: language; a Line-start toolbar group (position, text gap with a slider and number input, layout, first- and second-level triggers, command display, hover expand delay); and a Selection panel group (enable, trigger mode, double-click to show the line toolbar, and the selection toolbar command limit with a slider and number input).
- **Commands**: custom categories and commands, including built-in actions, prefixes, inserted text, code blocks, wrap formats, multiline blocks, and Obsidian commands. Drag by the grip to reorder categories and commands, add/move/delete dividers, and use "Restore default order"; each command row has an eye button to toggle its presence in the selection toolbar.
- **About**: plugin introduction, version information, GitHub link, and author information.

## Disclosures

- The plugin does not make network requests automatically.
- External links open in a browser only when you click them.
- When you choose **Insert Markdown link**, the plugin reads the clipboard to check whether it contains a URL and, if so, fills it into the URL field. Clipboard content is neither uploaded nor stored.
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
