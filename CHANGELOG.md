# Changelog

## 0.4.0

- Fixed dragging a selection upward and releasing outside the editor not opening the panel: the plugin now keeps a snapshot of the selection during the drag as a fallback for when focus loss clears the live selection.
- Fixed releasing a text selection outside the editor not opening the selection panel: the selection is now read synchronously at mouse-up with a native-selection fallback.
- Fixed the selection panel occasionally not appearing for large multi-paragraph selections: it now falls back to a viewport anchor when both selection endpoints are scrolled out of view, handles mouse release outside the editor, and ignores brief inertial scrolling right after opening.
- Updated the in-cursor toolbar command name to "Open toolbar at cursor" and anchored it to the cursor position, so a bound hotkey opens the toolbar right where you are typing.
- Added an "Insert footnote" command to the Insert category (uses Obsidian's built-in footnote command; minimum app version raised to 1.8).
- Added a "Comment" command to the selection format category, wrapping the selection in %%...%%.
- Reorganized the General settings tab: plugin language is now its own group, the Interaction card is renamed to Line-start toolbar, the "Show line-start buttons on hover" toggle was removed (buttons now always appear so the toolbar can always be opened), and the line-start toolbar options were reordered.
- Reworked the selection panel's "More commands" view into a full category switcher: all enabled categories and their commands are now available from the selection (previously only the Format category was shown).
- Added a global "Command display" setting: show command buttons as icons or as text in both the line-start toolbar and the selection panel.
- Wrap commands in the selection panel keep working with stacking and toggling; other commands run against the selection's line.
- Fixed the button-trigger icon failing to render (grey box) on older app versions by using a widely available icon.
- Simplified panel placement by removing unnecessary toolbar overlap avoidance.
- Fixed the selection panel's category row and command row appearing side by side when a category had few commands.
- Added a settings button to the right end of the selection panel's category row for quick access to plugin settings.
- Enlarged the line-start marker and its hover/click target for easier use.
- Added a "Multiline blocks" category of selection commands: bullet list, numbered list, task list, code block, callout (first line as the title), quote, remove empty lines, and clear block format. Each command toggles off when applied again and preserves the original indentation.
- Added multiline indentation commands: increase indent / decrease indent (each shifts every line by one level, preserving the relative nesting) and align to left (strips all leading whitespace, ignoring nesting).
- Added heading level commands to the Adjust category: promote heading level (e.g. H2 to H1) and demote heading level (e.g. H2 to H3). Works on every heading covered by the selection.
- Added Undo and Redo commands to the Edit category.
- Reordered the Insert category so cursor-position inserts come first and whole-line/block inserts come after, separated by a vertical divider.
- Fixed "Convert to paragraph" not removing whole-line inline-code backticks added by the "Inline code" command.
- Fixed Undo/Redo commands reporting "command failed" when triggered from the toolbar; they now call the editor's native undo/redo directly.
- Removed the Format painter command.
- Refined insert-command icons: the wikilink command now shows the literal "[[]]" text; Markdown link uses the link icon; embed uses a document icon; all callout commands use message-square-quote.
- Refined command icons: both code-block commands use the `</>` icon; increase/decrease indent and align-to-left use line-arrow icons; remove empty lines uses list-x; "Convert to paragraph" uses the type icon; swap-line and heading promote/demote commands use clearer arrow/chevron icons.
- "Insert callout" now adds a trailing empty quote line (`>`) after the title and content lines, so you can continue writing inside the callout right away.
- Added an "Insert task" command to the Insert category: inserts a `- [ ] ` checkbox marker at the cursor so you can type the task text right away.
- Added a "Line-start toolbar layout" setting: keep the default single-row toolbar (categories then commands), or choose a double-row toolbar with categories on the top row and the selected category's commands below, matching the selection panel.

## 0.3.0

- Added a selection formatting panel: select text to apply bold, italic, strikethrough, highlight, inline code, link, or clear formatting.
- Added a configurable "Selection format" command category with a new "Wrap selection" command type.
- Added two trigger modes: show the panel as soon as text is selected, or show a small button that opens it on click.
- Added a "Text type" submenu in the selection panel for changing the selected line's Markdown type.
- The selection panel closes on outside click or Escape.
- Added settings to enable or disable the selection toolbar and choose its trigger mode.
- Added a command palette command to open the formatting panel for the current selection.

## 0.2.1

- Fixed community review issue: removed "Obsidian" from the manifest description.
- Fixed direct inline style assignment by moving the clipboard helper style into `styles.css`.
- Fixed unsupported API usage by removing `setTooltip()` calls that require a newer minimum app version.
- Cleaned up unnecessary type assertions and improved popout-window compatibility.

## 0.2.0

Initial public release preparation.

- Added line-start markers for common Markdown line types.
- Added a horizontal toolbar with first-level categories and second-level commands.
- Added configurable trigger modes, toolbar position, hover delay, and language.
- Added custom categories and commands, including built-in actions, prefixes, inserted text, code blocks, and Obsidian commands.
- Added icon picker and Obsidian command picker with search.
- Added command palette commands for opening plugin settings and the current-line toolbar.
- Added English and Chinese interfaces, with automatic system-language detection.
- Added the About tab with version, GitHub, and author information.
- Set the plugin as desktop-only because the main interaction depends on mouse hover.
