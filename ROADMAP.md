# Rhrome roadmap

**Goal: Chrome, made in Rust.** Someone who uses Chrome should open Rhrome and find the same layout, menus, settings
and shortcuts, plus Rhrome Shield. Versions are ordered by what a Chrome user notices first. There are no dates: a
version ships when its "done when" checks pass.

**Principles** (kept from Mizu): stability → security → performance → maintainability → extensibility. Looking like
Chrome never makes the first three worse.

What already shipped is in the [changelog](CHANGELOG.md). Mizu's own roadmap, which Rhrome inherited (encrypted
backups, sync, Android, Linux/macOS), is kept in [docs/UPSTREAM-MIZU-ROADMAP.md](docs/UPSTREAM-MIZU-ROADMAP.md);
those plans come back after Chrome parity.

## At a glance

| Version | Name | Focus | Status |
|---|---|---|---|
| ≤ 0.4.2 | — | Mizu's history (see changelog) | ✅ Inherited |
| 0.5.0 | Oxide | Rebrand; Chrome's frame, tab strip, toolbar, bookmarks bar; Chrome's menu; Portuguese | ✅ Released |
| **0.5.x** | Oxide | Chrome's pages: settings, history, downloads, bookmarks manager, new tab | 🔜 Next |
| 0.6 | Alloy | Chrome's behaviour: tab search, tab hover cards, profiles, side panel, Chrome shortcut parity | Planned |
| 0.7 | Forge | Chrome's omnibox and menus in full: suggestions, site info, page context menu, find bar | Planned |
| 0.8 | Temper | Mizu's inherited plans: encrypted backups, passwords v2, sync | Planned |
| 1.0 | Steel | Stable: own logo and signing key, signed installer, accessibility | Planned |

---

## 0.5.0 — "Oxide" ✅

Released 2026-12-06.

Mizu becomes Rhrome and the window looks like Chrome's.

- ✅ Rebrand (program, installer, data folder, internal scheme `rhrome://`), with credits to Mizu.
- ✅ Chrome's colours (light and dark), tab strip, round toolbar buttons, outlined address bar.
- ✅ Rhrome Shield where Chrome shows pinned extensions, with a badge.
- ✅ Bookmarks bar like Chrome's: site icons, icon-only bookmarks, folder drop-downs; icons imported from Chrome.
- ✅ The ⋮ menu with Chrome's items, order and shortcuts.
- ✅ Portuguese (Brazil) interface.
- ✅ Own logo.
- ✅ First pass at Chrome's pages: new tab (logo, search box, tiles with site icons) and settings (Chrome's sections
  and order).

**Done when:** a screenshot of Rhrome next to Chrome shows the same frame, toolbar, bookmarks bar and menu, in light
and dark mode; all checks pass.

## 0.5.x — Chrome's pages

- Settings in full like `chrome://settings`: split "On startup and languages" into Default browser, On startup and
  Languages; add Accessibility and Reset settings; the rows themselves worded like Chrome's.
- History, Downloads and Bookmarks pages with Chrome's layout.
- New tab: a "Customize Rhrome" side panel like Chrome's (background, shortcuts, colours).
- Mizu extras (vertical tabs, spaces, media hub, split view, Japanese palettes) off or hidden by default.

## 0.6 — "Alloy": Chrome's behaviour

- ✅ Tab search button and list (Ctrl+Shift+A): open tabs of every window and recently closed ones.
- Tab hover cards.
- ✅ Tab groups like Chrome's: Chrome's nine colours, filled group chips, the group editor, the "Tab groups" button
  on the bookmarks bar (create, go to or reopen a group, its tabs) and Chrome's group shortcuts (Alt+Shift+P, C, W,
  X, Z). Still missing: moving a group to a new window, and extensions creating groups (`chrome.tabGroups`, which
  WebView2 cannot do on its own).
- Profiles with an avatar button in the toolbar.
- Side panel (reading list, bookmarks, history).
- Every Chrome keyboard shortcut works the same way.

## 0.7 — "Forge": omnibox and menus in full

- Address bar drop-down like Chrome's, site information panel, page context menu with Chrome's entries.
- Find bar, zoom bubble, download bubble like Chrome's.

## 0.8 — "Temper": Mizu's plans

- Encrypted backups, passwords v2, optional end-to-end encrypted sync (from Mizu's 0.4.x–0.5 plans).

## 1.0 — "Steel"

- Own logo and release signing key, code-signed installer, automatic updates from Rhrome's own releases.
- Accessibility (screen readers), long-term stability guarantees.
