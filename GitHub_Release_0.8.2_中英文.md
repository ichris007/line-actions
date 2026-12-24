# Line Actions 0.8.2

**Requires / 最低版本：** Obsidian 1.8.0+  
**Platform / 平台：** Desktop only / 仅桌面端  
**Tag / 标签：** `0.8.2` (do not use `v0.8.2` / 不要带 `v`)

---

## English

Line Actions 0.8.2 is a compatibility fix on top of 0.8.1 for Obsidian 1.13.4+ settings popout windows (verified on 1.16.2).

### Fixed

- **Line-start badge and toolbars no longer break when Settings opens in its own window.** Since Obsidian 1.13.4, Settings opens in a separate window by default, and `activeDocument` can keep pointing at that Settings window even after focus returns to the main window. In 1.16.2 this caused the line-start badge, toolbar, selection panel, link inputs, and clipboard fallback to fail in the main window, and closing Settings did not restore them — the plugin had to be disabled and re-enabled. All floating UI and global listeners now bind to the editor's own window (`view.dom.ownerDocument` / `defaultView`), and badge singletons are rebuilt when their host document changes or disconnects. Opening, switching, or closing popout windows no longer breaks the plugin.
- **Line-start badge shifted slightly left to clear heading fold arrows.** The default horizontal offset (`--line-actions-badge-shift-x`) is now `-9px` instead of `-6px`, so the badge no longer overlaps the fold icon before headings while staying close to the line start.

No new settings and no settings schema change. Includes all features from 0.8.1 and earlier. No breaking changes.

Full Changelog / 完整变更记录：`0.8.1...0.8.2`

---

## 中文

Line Actions 0.8.2 是 0.8.1 之后的一个兼容性修复版本，针对 Obsidian 1.13.4 起的独立设置窗口（已在 1.16.2 实测验证）。

### 修复

- **设置窗口独立弹出时，行首徽标与工具栏不再失效。** Obsidian 1.13.4 起「设置」默认在新窗口打开，1.16.2 中 `activeDocument` 会持续指向设置窗口的 document（即使焦点回到主窗口也不切回），导致主窗口的行首徽标、工具栏、选区面板、链接输入框与剪贴板回退失效；关闭设置窗口也不会自行恢复，必须禁用/重载插件。现在所有浮层与全局监听都绑定到编辑器自身所在窗口（`view.dom.ownerDocument` / `defaultView`），并在徽标所属文档变化或脱离文档时自动重建。打开、切换或关闭弹出窗口后无需重载即可正常使用。
- **行首徽标小幅左移，避开标题前的折叠图标。** 默认横向偏移（`--line-actions-badge-shift-x`）由 `-6px` 调整为 `-9px`，不再遮挡标题折叠箭头，同时与行首保持较近距离。

不新增设置项，配置 schema 未变。包含 0.8.1 及之前的全部功能。无破坏性变更。

完整变更记录：`0.8.1...0.8.2`
