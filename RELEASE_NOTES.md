## Line Actions 0.8.1

A small bug-fix release on top of 0.8.0.

- **Slash menu no longer stays open after choosing a heading command.** Selecting a Heading 1–6 command from the Slash menu used to leave the command menu on screen and block further typing. The menu now closes before the command runs, so you can type your heading text right away.

Includes all features from 0.8.0 and earlier. No new settings, no settings schema change, and no breaking changes.

## Line Actions 0.8.0

A follow-up release: an empty-line hint that teaches the Slash menu, link editing from the context menu, and wider link inputs.

- **Empty-line Slash hint:** when the cursor is at the start of an empty line, a faint localized hint (`Press '/' for commands` / 「按 / 调出命令」) reminds you that `/` opens the menu. It disappears as soon as you type, only shows in the focused editor, and can be turned off in Settings (`slashHintEnabled`, on by default).
- **Edit Link in the context menu:** selecting exactly one link, placing the cursor inside a link, or right-clicking a rendered external link (`url-menu`) adds **Edit Link (Line Actions)**. It opens a native modal prefilled with that link, replaces just that link on confirm (image `!`, size suffix, and title preserved), and clears link formatting to plain text when you empty the URL and update.
- **Wider link inputs:** the Edit Link dialog and the Insert Markdown link field are wider for long URLs; the insert popover stays compact at 480 px.

Includes all features from 0.7.0 and earlier. No breaking changes; schema v22 adds one option that defaults to on.

## Line Actions 0.7.0

A feature release introducing a Slash command menu built on the same unified command library as the toolbars, plus hotkey hints and a keyboard-friendly callout picker.

- **Slash menu:** type `/` at line start to open a searchable menu (arrow keys + Enter, Esc / space to close). Optionally trigger after a space too. A hint explains how to avoid a duplicate menu from Obsidian's core Slash commands.
- **Unified commands:** the Slash menu is just another entry point — it aggregates your enabled Line Actions commands and all Obsidian commands, and runs them through the same executor as the line toolbar and selection panel. No second command list to maintain.
- **Recent commands:** remember successfully executed commands by stable id, show them at the top, move repeats to the front, with on/off and a keep-count setting (5/8/10/20).
- **Pinned commands:** pin from the menu (the icon and accent color update immediately) or reorder in Settings; show above or below Recent.
- **Fuzzy cross-category search** over command titles, command ids, and categories, with an option to display each command's category.
- **Hotkey hints:** commands with an Obsidian hotkey (custom or default) show it on the right of the row, formatted like the Hotkeys settings tab.
- **Compact rows:** tighter padding fits more commands into the same menu height.
- **Keyboard-friendly callout picker:** the callout type panel (insert or convert) works without a mouse — ↑↓←→ move the highlight (wrapping), Home / End jump to the ends, Enter confirms, Esc cancels, with a footer hint.
- **Optional Shift + Arrow selection toolbar (off by default):** a setting controls whether releasing Shift + Arrow keys after selecting with the keyboard opens the selection toolbar (following the trigger mode).
- **Cursor position fix:** line-prefix commands (headings, lists, quote, inline code, plain text) now keep the cursor after the new mark (`## |`) instead of jumping before it (`|## `); inserting a callout leaves the cursor after the following `>` quote marker, ready for the body text.
- **Localized Slash menu:** built-in command names, category labels, and footer hints now follow the plugin language.

Includes all features from 0.6.1 and earlier. No breaking changes to existing configurations.

## Line Actions 0.6.1

A small compatibility patch for the Minimal theme.

- **Fixed the line-start badge (marker and drag grip) drifting away or disappearing in the Minimal theme**, especially with readable line length enabled. The badge now anchors near the gutter's right edge instead of following the centered text column, and the hover corridor covers the gutter so the badge does not vanish when the pointer crosses the line numbers on its way to the text.

No new settings and no settings schema change. Includes all features from 0.6.0 below.

## Line Actions 0.6.0

A feature release focused on making the toolbars your own: reorder commands and dividers by dragging, decide which commands appear in the selection toolbar, and open the line toolbar with a double-click.

- **Drag-and-drop ordering.** Reorder categories and commands in the Commands tab by dragging their grip (arrow keys work too). "Restore default order" re-sorts to the built-in order without deleting custom items.
- **Configurable dividers.** Dividers are now movable layout elements anchored to commands. Add / move / delete them in the Commands tab; Format, Adjust, Insert, and Multiline blocks come with default dividers, and both toolbars render them.
- **Configurable selection toolbar.** Flag any command with "Show in selection toolbar" and it appears on the first row of the selection panel. A new limit setting (default 8) caps the row, with a ▸ button to expand the rest. The left button is now simply "More". Newly added commands are grouped after the original formatting commands, separated by a divider. A small eye button at the end of each command row toggles the flag without leaving the settings page (the editor toggle still works too).
- **Double-click to open the line toolbar.** Double-clicking text behaves as before (selection toolbar); double-clicking an empty spot now opens that line's toolbar. Controlled by a new setting, on by default. Works in code blocks, tables, and embeds too.
- **New defaults and a cleaner badge.** Toolbar now defaults to above the line, double-row layout, and hover icons; several default commands changed. The line-start badge is shorter (about one-third less height) and no longer wanders into the file explorer under the Minimal theme.

Existing settings are migrated automatically (schema v14 → v19).

Includes all features from 0.5.2 below.

## Line Actions 0.5.2

A compliance-only release that clears the Error blocking the community review of 0.5.1. No user-facing behavior changes.

- **Review Error fixed.** The link popover no longer assigns `style` directly; it uses Obsidian's `setCssStyles()` helper.
- **Lint cleanup.** DOM creation now uses Obsidian's `createEl()` helper, and redundant type assertions / a regex escape were removed. The badge background uses `@supports` so there is no duplicate declaration.

Remaining review notes are non-blocking recommendations (declarative settings API needs Obsidian 1.13; clipboard access and `execCommand` fallback are intentional).

Includes all features from 0.5.1 below.

## Line Actions 0.5.1

A small maintenance release on top of 0.5.0: multiline callouts keep your formatting, and plugin reloads no longer need a restart.

- **Callouts keep their structure.** Converting a multiline selection to a callout now preserves list markers, task checkboxes, heading levels, and relative indentation. The type picker and type switching still work as before.
- **Hot reload works.** Toggling the plugin or using a lifecycle-aware hot-reload tool now applies changes immediately; no full Obsidian restart needed.

Includes all features from 0.5.0 below.

## Line Actions 0.5.0

Adds two new interactions and fixes the line-start marker in tables.

- **Callout type picker.** Insert callout, or convert a multiline selection to a callout, now opens a list of all 13 Obsidian callout types. Choose one to insert or convert immediately. To remove a callout, use "Clear block format".
- **Link input dialog.** Insert Markdown link opens a small form: selected text is prefilled, a URL on the clipboard is detected and prefilled, common protocols are validated, Enter inserts and Escape cancels. The cursor stays at the inserted link.
- **Line-start marker rebuilt.** The marker is now a fixed floating badge positioned from DOM rectangles rather than a CodeMirror gutter marker. It no longer moves into table cells or blocks cell clicks when the cursor is inside a table.
- **Badge restyled.** Compact semi-transparent card, better contrast against line numbers, and a decorative six-dot grip next to the marker (no action yet). Theme authors can override `--line-actions-badge-alpha`.
- **Callout picker aligned.** Removed the partially rendered color dots so every type starts with its icon and the two columns line up.
- **No more text overlap.** The line-start toolbar is anchored to the line's visible edges, with a new **Toolbar text gap** setting (slider or number input, 0–24 px, default 8).
- **Stable gutter.** Spacing and width tuned so hovering a heading no longer shifts the editor's left edge.

Includes all features from 0.4.0 below.

## Line Actions 0.4.0

Improves the selection toolbar based on user feedback.

- The selection panel's "More commands" view now switches across all enabled categories and their commands, not just Format.
- New global setting to show command buttons as icons or as text in both the line-start toolbar and the selection panel.
- Fixed the trigger button showing a grey box on older app versions.
- Simplified panel placement.
- Fixed the category and command rows appearing side by side for categories with few commands, and added a settings button to the category row.
- Enlarged the line-start marker and its click target.
- New "Multiline blocks" commands for selected text: bullet / numbered / task lists, code block, callout (first line becomes the title), quote, remove empty lines, and clear block format. Applying the same format again removes it.
- New multiline indentation commands: increase / decrease indent (preserves relative nesting) and align to left (ignores nesting).
- New heading commands in the Adjust category: promote heading level and demote heading level, applied to all headings in the selection.
- New Undo and Redo commands in the Edit category.
- Refined insert-command icons, including a literal "[[]]" label for the wikilink command.
- Fixed Undo/Redo commands failing from the floating toolbar by calling the editor's native undo/redo.
- Removed the Format painter command.
- Refined several command icons: both code-block commands, indentation / align-to-left, remove empty lines, convert to paragraph, swap lines, and heading promote/demote now use clearer icons.

Includes all features from 0.3.0 below.

## Line Actions 0.3.0

Adds a Notion-style selection formatting panel to Line Actions.

- Select text to open a compact formatting panel with bold, italic, strikethrough, highlight, inline code, link, and clear formatting.
- "Text type" submenu changes the selected line to a heading, list, quote, and more.
- Choose between showing the panel immediately on selection or showing a small button that opens it on click.
- All selection commands live in the configurable "Selection format" category and can be added, edited, reordered, or disabled.
- The panel follows the plugin language setting.
- New command palette command: open the formatting panel for the current selection.

Includes the 0.2.1 community review fixes.

This release is for desktop Obsidian.
