# Changelog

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
