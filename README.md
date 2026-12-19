# Line Actions

[English](./README.md) | [简体中文](./README_ZH.md)

**Your actions, right where you write.**

Line Actions is a contextual action system for Obsidian. It brings editing commands closer to the content you're working on through three complementary entry points: a **line-start toolbar** for the current line, a **selection toolbar** for selected text and multiline blocks, and a **Slash command menu** that opens when you type `/` at the start of a line so you can search and run any command. Instead of a fixed set of buttons, you organize the categories, commands, and appearance yourself.

![Line Actions demo](./screenshot/line-actions-demo.gif)

[Live demo](https://lifein.vip/line-actions/demo/) · [Install from Obsidian Community Plugins](https://community.obsidian.md/plugins/line-actions) · [GitHub repository](https://github.com/ichris007/line-actions) · [Report an issue](https://github.com/ichris007/line-actions/issues)

## 1 Why Line Actions?

Editing actions are often scattered across shortcuts, the command palette, menus, and different corners of the editor. Line Actions gives them a consistent, configurable home next to the content they affect.

- **Contextual** — access actions from the current line or selected text.
- **Customizable** — organize your own categories, commands, icons, and toolbar layout.
- **Extensible** — combine built-in actions, custom text and formatting commands, and native Obsidian commands.
- **Efficient** — reduce repeated menu navigation and keep common actions close to your writing.

## 2 Three contextual entry points

All three entry points share the same categories and commands: whichever one you open, it offers the commands you organized in settings. The Slash command menu additionally includes all Obsidian commands.

### 2.1 Line-start toolbar

A marker appears at the start of the current line, reflecting its type — text, heading, quote, list, task, code, table, or callout — and opening a nearby toolbar for that line.

![Line-start toolbar](./screenshot/line-toolbar.png)

You can configure:

- Toolbar position: above or below the current line.
- Layout: single-row or double-row.
- First- and second-level menu triggers: hover or click.
- Hover expansion delay.
- Command appearance: icons or text.
- Spacing between the toolbar and the current line.

The single-row layout moves from a category to its commands in one row; the double-row layout keeps categories on the first row and shows the selected category's commands below.

### 2.2 Selection toolbar

Select text in Live Preview to open the selection panel automatically, or set it to appear through a small trigger button. You can also run **Open formatting panel for selected text** from the command palette or a hotkey.

![Selection toolbar](./screenshot/selection-toolbar-1.png)
![Selection toolbar](./screenshot/selection-toolbar-2.png)

The selection toolbar gives quick access to text formatting and can also expose commands from your other enabled categories:

- Pin frequently used commands to the first row with **Show in selection toolbar**.
- Set how many commands appear in the first row; expand the rest in place.
- Use **More** to browse commands across all enabled categories.
- Choose whether the panel opens automatically on selection or through a trigger button.

Double-click behavior is configurable: double-clicking text keeps the normal selection-toolbar behavior, while double-clicking an empty spot (empty line, line end, indentation) opens the line toolbar for that line — including inside code blocks, tables, and embeds. Turn this behavior off in settings if you prefer.

When selecting with **Shift + arrow keys**, the selection panel can open after you release the arrow key. This is **off by default** and can be enabled in settings.

### 2.3 Slash command menu

Type `/` at the start of a line to open the Slash command menu. It uses the same command library as the two toolbars: it gathers the enabled commands from your categories plus all Obsidian commands, so there is no second command list to maintain.

- When the cursor sits at the start of an empty line, a faint hint (`Press '/' for commands`) reminds you that `/` opens the menu. You can turn it off in Settings.

![Slash command menu](./screenshot/slash-menu.png)

- Keep typing after `/` for cross-category fuzzy search (matches command titles, command IDs, and category names). Arrow keys navigate, **Enter** executes, and **Esc** or space closes. It triggers only at line start by default; you can also allow it after a space in settings.
- Successfully executed commands are remembered under **Recent** at the top of the menu, and a repeated command moves back to the front. You can turn this off or choose how many to keep (5 / 8 / 10 / 20) in settings.
- Click the pin icon on the right of a command to group it under **Pinned**, and click again to unpin. Pinned commands can appear above or below Recent, and their order can be changed by dragging in settings.
- An option shows each command's category; commands with an Obsidian hotkey show it at the right of the row.
- If Obsidian's core "Slash commands" is enabled and opens a second menu alongside this one, a hint in settings explains how to turn the core one off.

## 3 What can you do?

Line Actions ships with six built-in categories. Rename, reorder, enable, disable, or replace them with categories of your own. The same categories and commands appear in all three entry points: the line-start toolbar, the selection toolbar, and the Slash command menu (which also lists all Obsidian commands).

| Category | What it does |
| --- | --- |
| **Format** | Convert the current line to body text, headings (H1–H6), bullet / numbered / task lists, quotes, or inline code. |
| **Adjust** | Indent or outdent the current line, change heading levels across a selection, or swap the current line with the one above or below. |
| **Edit** | Copy, cut, or delete the current line, and undo or redo edits. |
| **Insert** | Insert dates, times, wikilinks, embeds, Markdown links, tags, images/attachments, tasks, footnotes, code blocks, callouts, horizontal rules, tables, and math blocks. |
| **Selection format** | Apply bold, italic, strikethrough, highlight, inline code, links, or comments to selected text, or clear formatting. |
| **Multiline blocks** | Convert selected lines into lists, task lists, quotes, code blocks, or callouts; adjust indentation and heading levels; remove empty lines; or clear block formatting. |

![Action categories and commands](./screenshot/action-categories.png)

### 3.1 Text formatting

The selection toolbar includes common Markdown formatting actions: bold, italic, and strikethrough; highlight and inline code; link and comment (`%%...%%`); and clear formatting.

Wrap-format commands stack, and applying the same wrap format again removes it.

The **Insert Markdown link** action opens a small input. If text is selected, it is used as the link text; otherwise you can type both text and URL. If the clipboard contains a URL, it is offered in the URL field. **Enter** inserts, **Escape** cancels, and the cursor stays at the inserted link.

**Edit Link (Line Actions)** appears in the context menu when the selection is exactly one link or the cursor is inside a link; it also appears when right-clicking a rendered external link. A selection containing several links does not add duplicate items: only the link under the cursor is handled. It opens a native dialog prefilled with that link's text and URL; confirming replaces just that link and preserves the image `!`, Obsidian size suffix, and title; clearing the URL and updating removes the link formatting and keeps plain text (images degrade to their alt text). The plugin name keeps it distinct from Obsidian's built-in link editing.

### 3.2 Inserting content

The **Insert** category groups cursor-level insertions first (date, time, wikilink, embed, Markdown link, tag, image/attachment, task, footnote), followed by whole-line or block insertions (code block, callout, horizontal rule, table, math block), separated by a divider.

Callout actions open a picker of Obsidian's supported callout types. The picker also works keyboard-only: **↑ ↓ ← →** move the highlight (wrapping at both ends), **Home / End** jump to the first or last type, **Enter** confirms, and **Esc** cancels.

## 4 Block editing

Line Actions works on the lines a selection covers, not just on individual characters — a lightweight block-editing layer inside the Obsidian editor.

- Convert selected lines to bullet, numbered, or task lists.
- Wrap selected content in a quote, code block, or callout.
- Increase or decrease indentation while preserving relative nesting.
- Align selected lines to the left, removing their leading whitespace.
- Promote or demote every heading in the selection.
- Remove empty lines.
- Clear block formatting.

Callout conversion includes a type picker: create a callout from a selection or switch the type of an existing one. Where applicable, list and task markers, heading levels, and relative indentation are preserved.

![Multiline block operations](./screenshot/multiline-operations.gif)

## 5 Build your own action system

### 5.1 Organize categories and commands

In the **Commands** settings tab you can:

- Create, rename, edit, and delete categories and commands.
- Enable or disable categories and individual commands.
- Drag by the grip to reorder them; keyboard arrow controls are also available.
- Add, move, and remove dividers to group commands visually.
- Restore the default order while keeping custom items.

![Command configuration](./screenshot/command-settings.png)

### 5.2 Command types

A custom command can use any of the seven supported execution types:

| Command type | Use |
| --- | --- |
| **Built-in action** | Run a Line Actions editing action, such as changing a line type or moving a line. |
| **Prefix** | Add a configured prefix to the current line. |
| **Insert text** | Insert custom text at the cursor or at the start of the hovered line. |
| **Insert code block** | Insert a code block with optional language information. |
| **Obsidian command** | Run a command registered by Obsidian or an installed plugin, selected through a searchable command picker. |
| **Wrap format** | Wrap selected text using a template; `{{sel}}` is the selected-text placeholder. |
| **Multiline block** | Apply a supported block operation to the lines covered by the selection. |

Each command can have its own name and icon. The icon picker and searchable Obsidian command picker make it easier to build a toolbar that matches the way you work.

### 5.3 Choose what appears in the selection toolbar

The selection toolbar does not have to be limited to formatting buttons. Enable **Show in selection toolbar** for any command to pin it to the first row. Original formatting commands come first, then a divider, then the commands you added. Control how many commands are visible and expand the rest when needed.

## 6 Quick start

1. Open a note in **Live Preview**.
2. Hover a line and click its marker to open the line-start toolbar; pick a category, then a command.
3. Select text to open the selection toolbar; click a wrap format directly or use **More** for any configured command.
4. Type `/` at the start of a line to open the Slash command menu, search, and press Enter.
5. Try **double-clicking an empty spot** to open the line toolbar for that line.
6. Open **Settings → Line Actions** to tailor categories, commands, and interaction behavior.

These commands are also available in the command palette (bind hotkeys if you like): **Open plugin settings**, **Open toolbar at cursor**, and **Open formatting panel for selected text**.

## 7 Installation

### 7.1 Community Plugins

1. Open **Settings → Community plugins**.
2. Select **Browse** and search for **Line Actions**.
3. Select **Install**, then **Enable**.

[Open Line Actions in the Community Plugins directory](https://community.obsidian.md/plugins/line-actions)

### 7.2 Manual installation

1. Download `main.js`, `manifest.json`, and `styles.css` from the [latest GitHub release](https://github.com/ichris007/line-actions/releases).
2. Create the folder `<vault>/.obsidian/plugins/line-actions/`.
3. Copy the three files into that folder.
4. Reload Obsidian and enable **Line Actions** under **Community plugins**.

## 8 Settings at a glance

| Settings tab | Main options |
| --- | --- |
| **General** | Language, toolbar position and spacing, layout, menu trigger modes, command display, hover delay, selection panel enablement and trigger, Shift + Arrow selection toggle, double-click behavior, selection toolbar command limit, and Slash menu options (enable, empty-line hint, trigger only at line start, fuzzy search, category display, recent commands and count, pinned commands and position). |
| **Commands** | Categories, commands, command types, icons, ordering, dividers, enabled state, and selection-toolbar visibility. Restore default order, and drag by the grip to reorder. |
| **About** | Plugin information, version, GitHub link, and author information. |

![General settings](./screenshot/general-settings.png)

The interface is available in **English and Chinese**. By default the language follows your system language; you can also choose one in settings.

## 9 Compatibility

- Requires **Obsidian 1.8.0 or later**.
- **Desktop only** — the primary line-toolbar interaction relies on mouse hover.
- The selection panel and line-start toolbar are designed for the **Live Preview** editor.

## 10 Privacy

- Line Actions does not make automatic network requests.
- External links open in your browser only when you choose to open them.
- The **Insert Markdown link** action checks whether the clipboard contains a URL so it can prefill the URL field. Clipboard content is not uploaded or stored by the plugin.
- Plugin settings are stored locally in `data.json` inside the plugin folder.
- Your note is modified only when you choose an action.

## 11 Development

```bash
npm install
npm run build
```

The build command runs TypeScript checks and generates the production `main.js` bundle.

## 12 Feedback and support

Found a bug or have an idea for an improvement? Please [open an issue](https://github.com/ichris007/line-actions/issues).

## 13 License

[MIT](./LICENSE)
