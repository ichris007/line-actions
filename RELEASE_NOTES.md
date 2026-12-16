## Line Actions 0.5.0

Adds two new interactions and fixes the line-start marker in tables.

- **Callout type picker.** Insert callout, or convert a multiline selection to a callout, now opens a list of all 13 Obsidian callout types. Choose one to insert or convert immediately. To remove a callout, use "Clear block format".
- **Link input dialog.** Insert Markdown link opens a small form: selected text is prefilled, a URL on the clipboard is detected and prefilled, common protocols are validated, Enter inserts and Escape cancels. The cursor stays at the inserted link.
- **Line-start marker rebuilt.** The marker is now a fixed floating badge positioned from DOM rectangles rather than a CodeMirror gutter marker. It no longer moves into table cells or blocks cell clicks when the cursor is inside a table.
- **Badge restyled.** Compact semi-transparent card, better contrast against line numbers, and a decorative six-dot grip next to the marker (no action yet). Theme authors can override `--line-actions-badge-alpha`.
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
