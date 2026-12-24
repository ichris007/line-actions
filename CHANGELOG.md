# Changelog

## 0.8.2

A compatibility fix for Obsidian 1.13.4+ settings popout windows (verified on 1.16.2).

- **Line-start badge and toolbars keep working when Settings opens in its own window.** Since Obsidian 1.13.4, Settings opens in a separate window by default, and `activeDocument` can keep pointing at that Settings window even after focus returns to the main window. In 1.16.2 this caused the line-start badge, toolbar, selection panel, link inputs, and clipboard fallback to fail in the main window, and closing Settings did not restore them — the plugin had to be disabled and re-enabled. Every floating UI element and global listener now binds to the editor's own window (`view.dom.ownerDocument` / `defaultView`), and badge singletons are rebuilt when their host document changes or disconnects. Opening, switching, or closing popout windows no longer breaks the plugin.
- **Line-start badge shifted 3px further left** (`--line-actions-badge-shift-x`: `-6px` → `-9px`) so it no longer overlaps the heading fold arrow.

No new settings and no settings schema change. No breaking changes.

## 0.8.1

A small bug-fix release on top of 0.8.0.

- **Slash menu no longer stays open after choosing a heading command.** Selecting a Heading 1–6 command from the Slash menu used to leave the command menu on screen and block further typing. The menu now closes itself before the command runs, so you can type your heading text right away. The fix is general (it applies to every Slash command), but headings were the most visible case.

No new settings and no settings schema change. No breaking changes.

## 0.8.0

A follow-up release: a discoverability hint for the Slash menu, link editing from the context menu, and wider link inputs.

- **Empty-line Slash hint.** When the cursor is at the start of an empty line, a faint hint (`Press '/' for commands`, localized to 「按 / 调出命令」 in Chinese) reminds you that `/` opens the command menu. It hides as soon as you type, appears only in the focused editor, and can be turned off with the new `slashHintEnabled` setting (on by default, under Slash menu settings).
- **Edit Link from the context menu.** An **Edit Link (Line Actions)** item with the link icon appears when the selection is exactly one Markdown link/image, the cursor is inside a link, or a rendered external link is right-clicked (via `url-menu`). It opens a native Obsidian modal prefilled with that link's text and URL, replaces just that link on confirm, and preserves image embeds, Obsidian size suffixes, and titles. Clearing the URL and updating removes the link formatting and keeps plain text. A selection containing several links does not add duplicate items. The plugin name keeps it distinct from Obsidian's built-in link editing; no new setting.
- **Wider link inputs.** The Edit Link dialog and the Insert Markdown link input are wider so long external URLs are legible. The insert popover is capped at 480 px to stay compact.
- New settings schema version 22; the only new option (`slashHintEnabled`) defaults to on, so existing configurations keep their behavior. No breaking changes.

## 0.7.0

A feature release: a Slash command menu that reuses the same unified command library as the existing toolbars.

- **Slash menu.** Type `/` at the start of a line to open a searchable command menu. Arrow keys navigate, Enter executes, Esc / space dismisses. By default it triggers only at line start; turn off "Trigger only at line start" to also trigger after a space. If Obsidian's core Slash commands show a second menu, the setting includes a hint to disable the core one.
- **One command library, three entry points.** The Slash menu adds no separate command list: it aggregates the enabled commands from your categories plus all Obsidian commands, and executes everything through the same dispatcher used by the line toolbar and the selection panel. Future command types need to be implemented once.
- **Recent commands.** Successfully executed commands are remembered (by stable command id, so renaming keeps history valid) and shown at the top of the Slash menu. Duplicate executions move the command to the front instead of adding a duplicate. Configurable on/off and keep count (5 / 8 / 10 / 20).
- **Pinned commands.** Pin favorites from the Slash menu itself (pin icon) or manage them in Settings with drag-and-drop ordering. Pinned commands show above or below Recent per your choice. Recent and Pin are stored as id lists, not as extra categories.
- **Cross-category fuzzy search.** Search matches command titles, command ids, and category names with subsequence fuzzy matching (toggleable). An option shows each command's category in the menu.
- **Hotkeys in the menu.** Commands that have an Obsidian hotkey (custom or default) show it on the right of the row, formatted the same way as the Hotkeys settings tab.
- **Compact rows.** Tighter row padding lets more commands fit in the same menu height.
- **Keyboard-friendly callout picker.** The callout type panel (insert or convert) works without a mouse: ↑↓←→ move the highlight (wrapping), Enter confirms, Esc cancels, and a footer hint shows the keys.
- **Shift + Arrow selection toolbar (off by default).** A new setting controls whether releasing Shift + Arrow keys after a keyboard selection opens the selection toolbar (following the trigger mode). Default off; mouse selection is unaffected.
- **Cursor stays after the new mark.** Line-prefix commands (headings, lists, quote, inline code, plain text) now map the cursor through the rewrite, so on an empty or prefixed line the cursor lands after `## ` instead of before it. Inserting a callout (or converting lines to one) leaves the cursor after the following `>` quote marker so you can type the body right away.
- **Localized Slash menu.** Built-in command names, category labels, and the footer key hints in the Slash menu now follow the plugin language instead of staying in Chinese in the English UI.
- New settings schema version 21; existing configurations are upgraded in place with all new options at sensible defaults.

## 0.6.1

A compatibility patch for the Minimal theme:

- **Fixed the line-start badge drifting away or disappearing in the Minimal theme.** With readable line length enabled, Minimal centers the text column in the viewport, which used to pull the badge (line marker and drag grip) away from the editor's left edge. The badge now clamps its horizontal anchor near the gutter's right edge, and the hover corridor covers the gutter area so the badge stays reachable as the pointer moves between the badge and the text.
- No new settings and no settings schema change; existing configurations are unaffected.

## 0.6.0

A feature release: reorganize commands and dividers with drag-and-drop, make the selection toolbar configurable, and add a double-click toolbar shortcut.

- **Drag-and-drop reordering.** Categories and commands in the Commands settings tab can now be reordered by dragging their grip handle (arrow keys also work for accessibility). A "Restore default order" button re-sorts everything to the built-in order while keeping custom items; it never deletes content.
- **Configurable dividers.** Dividers are now a layout element anchored to a command id, not a hard-coded separator. You can add, move, and delete dividers in the Commands tab, and the line-start toolbar and selection panel both render them. Four built-in categories (Format, Adjust, Insert, Multiline blocks) now ship with sensible default dividers, and the Adjust category's commands are ordered as indent → heading promote/demote → swap lines.
- **Configurable selection toolbar.** Any command can now be flagged "Show in selection toolbar"; the first row builds from all such commands across categories. A global "Selection toolbar command limit" setting (default 8, range 1–20) caps how many are flattened, with a ▸ button to expand the rest in place. The left button label was shortened from "More commands" to "More".
- **Line-end shortcut for the selection toolbar flag.** Each command row in the Commands tab now has an eye / eye-off button at its right end to toggle "Show in selection toolbar" in place. The toggle inside the command editor is kept as a second entry point; both edit the same setting.
- **Grouped selection toolbar.** Commands newly flagged into the selection toolbar are placed after the original formatting commands, with a divider between the two groups.
- **Double-click to show the line toolbar.** Double-clicking text keeps the existing selection-toolbar behavior; double-clicking an empty area of a line (empty line, end of line, indentation) now opens that line's toolbar. A new setting "Show line toolbar on double-click empty area" (on by default) controls this. Double-clicking inside code blocks, tables, or embeds reuses the line-start block positioning.
- **New defaults.** Toolbar position defaults to above the line, toolbar layout to double-row, and first-level menu trigger to hover icon. The Adjust category now enables "Swap with line above / below" by default and drops "Move line up / down"; the Edit category drops "Toggle task status" and "Rename heading"; the Insert category enables horizontal rule, table, and math block by default. Existing configurations are migrated forward.
- **Fixed the line-start badge appearing in the file explorer** under the Minimal theme with readable line length: the badge is now anchored to the line's text coordinates and clamped to the editor's left edge, so it stays clickable.
- **Reduced the line-start badge height** by roughly one third (about 28 px → 19 px), including the drag grip, for a lighter visual footprint.
- Settings schema migrated from v14 to v19, preserving existing user configurations.

## 0.5.2

- Fixed the Obsidian community-review Error that made the 0.5.1 review fail: `quickInputs.ts` assigned `style.visibility/left/top` directly. These now use Obsidian's `setCssStyles()` helper.
- Replaced `activeDocument.createElement(...)` with Obsidian's global `createEl(...)` across gutter, toolbar, selection, and popover code to satisfy the `prefer-create-el` review rule (behavior unchanged; elements are auto-adopted into the active document when appended to its body).
- Removed unnecessary `as HTMLInputElement` assertions and an unnecessary escape in a regular expression flagged by the review.
- Restructured the badge background into an `@supports` block so there is no duplicate `background-color` declaration, while keeping the solid-color fallback.
- Set the plugin version to 0.5.2. Remaining review items are non-blocking: the `getSettingDefinitions()` suggestion needs Obsidian 1.13's declarative settings API (minimum is 1.8.0), and clipboard access / `execCommand` fallback / release attestations are recommendations, not errors.

## 0.5.1

- Multiline **Callout** conversion now preserves the selection's existing structure: list markers, task checkboxes, heading levels, and relative indentation are kept inside the callout instead of being stripped to plain text. Non-text first lines (lists, tasks, headings, code fences) put the `[!type]` marker on its own line so the list semantics stay intact. Switching the type of an existing callout still works.
- Added hot-reload support: turning the plugin off and back on, or using a lifecycle-aware hot-reload tool, now applies changes immediately without a full Obsidian restart. The line-start badge DOM and listeners are disposed in `onunload()`, and `onLayoutReady()` calls `workspace.updateOptions()` to reconfigure already-open editors. Tools that replace `main.js` without triggering Obsidian's plugin lifecycle still require a restart.
- Updated both READMEs to document structure-preserving callout conversion and the hot-reload behavior.
- Set the plugin version to 0.5.1.

## 0.5.0

- Added a type picker for **Insert callout**: the command now opens a list of all 13 Obsidian callout types (Note, Summary, Info, Todo, Tip, Success, Question, Warning, Failure, Danger, Error, Example, Quote) and inserts the chosen type directly, with a trailing empty quote line.
- Added the same type picker to the multiline **Callout** block command. Choosing a type converts the whole selection to that callout and can switch the type of an existing callout. Use **Clear block format** to remove a callout — the old "apply again to remove" toggle no longer applies.
- Added a link input dialog for **Insert Markdown link** (also used by the selection-format **Link** command): selected text is prefilled as the link text; with no selection you can enter both text and URL; a URL on the clipboard is prefilled automatically. `https://`, `http://`, `mailto:`, `tel:`, `ftp://`, and `obsidian://` are accepted, incomplete addresses prompt you to add a protocol, Enter confirms, Escape cancels, and the cursor is left at the inserted link.
- Added a decorative six-dot grip next to the line-start marker. It is visual only and has no action yet.
- Removed the color-dot marker from the callout type picker; every row now starts with its icon so the two columns align.
- Reanchored the line-start toolbar to the line's visible top / bottom edges instead of the mouse pointer, so it no longer covers text. Added a **Toolbar text gap** setting (slider + number input, 0–24 px, default 8) for the space above or below the line.
- Added a `--line-actions-badge-alpha` theme variable to control the line-start badge background opacity (default `92%`; `100%` is fully opaque).
- Rebuilt the line-start marker as a fixed floating badge positioned from DOM rectangles instead of a CodeMirror gutter marker. The gutter now only keeps an invisible spacer for layout. This prevents the marker from appearing inside table cells when the cursor is in a table, and stops it from intercepting cell clicks.
- Restyled the badge as a compact semi-transparent card with a border and subtle shadow; removed the button's separate box, improved marker contrast, and refined the grip dots.
- Tuned the line-start gutter and line-number spacing (including clearing theme-added outer margin / padding / gap) so the editor no longer shifts when hovering headings.
- Cleaned up community-review suggestions: removed an unused variable, unnecessary type assertions, and Promise-returning setting callbacks. No behavior change.
- Updated both READMEs to document Shift + arrow-key selection, the two callout type pickers, the link dialog, and the decorative grip.
- Set the plugin version to 0.5.0; `versions.json` now consistently records Obsidian 1.8.0 for both 0.4.0 and 0.5.0.

## 0.4.0

- Fixed the editor's left boundary shifting when hovering heading lines: the line-start gutter now reserves space for the widest marker, so long lines no longer reflow at the wrap point.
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
