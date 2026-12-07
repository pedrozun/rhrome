# Changelog

What changed in each version, newest first. **Added** is new, **Changed** works differently, **Fixed** was broken.
How to use a feature is in the [user guide](docs/GUIDE.md); what comes next is in the [roadmap](ROADMAP.md).

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses
[Semantic Versioning](https://semver.org/).

Rhrome is a fork of [Mizu](https://github.com/senzukisu/mizu) by Onibi Lab. Versions up to 0.4.2 below are Mizu's
own history, kept as it was written (so they still say "Mizu"). Rhrome's versions start at 0.5.0.

## [0.5.5-beta.15] — 2026-12-07 · Oxide (beta)

The fifteenth beta: bookmark folders open to the side on hover, and a tidier updates card. Only copies on the
**Beta** channel receive it; stable stays 0.5.4.

### Changed

- Bookmark folders now open to the side as you rest the pointer on them (or click them), like Chrome's menus, in the
  folder lists of the bookmarks bar, the "»" button and "All bookmarks". Lists cascade as deep as the folders go and
  open to the left when there is no room on the right. They no longer replace the list you were looking at.

### Fixed

- Settings → Updates: when a new version is available, the card no longer breaks into crooked lines in Portuguese. The
  version, the badge and the text keep their shape and the buttons sit under the text. The "available" state now has a
  "New version" badge too.

## [0.5.5-beta.14] — 2026-12-07 · Oxide (beta)

The fourteenth beta: the bookmarks bar's right end like Chrome's ("»" and "All bookmarks"). Only copies on the
**Beta** update channel receive it.

### Changed
- **The bookmarks bar's right end is like Chrome's**: the "»" for hidden bookmarks is now a round, bolder button at the
  far right of the bar (it used to sit right after the last bookmark, far from the rest), followed by a divider and
  **All bookmarks**.
- **"Other bookmarks" on the bar is now "All bookmarks"**, as in Chrome. It is always there, and its list shows **Bookmarks
  bar** and **Other bookmarks** as two folders (an empty one is left out), opening to the right-aligned list under the
  button.

## [0.5.5-beta.13] — 2026-12-07 · Oxide (beta)

The thirteenth beta: Google as the default search engine, a search engine step in the welcome tour, the "»" button
on the bookmarks bar, and tidier settings controls. Only copies on the **Beta** update channel receive it.

### Added
- **"»" on the bookmarks bar, like Chrome's**: when your bookmarks do not all fit in the window, the ones that do not are
  hidden and a "»" button appears after the last one shown. It opens a list of everything that is hidden, with your
  folders opening in place. It follows the window as you resize it.
- **The welcome tour asks which search engine you prefer** (Google, DuckDuckGo, Bing, Brave Search, Startpage or Ecosia),
  right after the appearance step.

### Changed
- **Google is the default search engine** (it was DuckDuckGo) and comes first in the list. Profiles that never chose an
  engine move from the old default to Google; if you picked DuckDuckGo yourself, in Settings or in the tour, it stays.
- **Settings with long or many options are laid out properly**: the choices of Media → Autoplay and the picture-in-picture
  button position now take the full row in equal cells (the four corners as a 2 x 2 grid) instead of squeezing beside
  the title and breaking into uneven lines.

## [0.5.5-beta.12] — 2026-12-07 · Oxide (beta)

The twelfth beta: gradient waves in your theme's colour for the welcome tour and About, and a live appearance step
in the tour. Only copies on the **Beta** update channel receive it.

### Changed
- **New background for the welcome tour and About Rhrome: soft gradient waves** in the colour of your theme, instead of
  the violet lines. The waves follow the light or dark theme, the palette and the accent colour, and change as soon as
  you pick another. With Windows animations off they show a still frame (turn on Settings → Appearance → Animated
  websites for them to move); without hardware acceleration a plain gradient stands in.
- **The welcome tour's "How should Rhrome look?" step has a live preview**: theme, palette (all nine), accent colour
  and tab position, with a small browser that changes as you click and the waves behind it taking the new colour.
  The tour page itself now follows the theme too (it was always dark violet).

## [0.5.5-beta.11] — 2026-12-07 · Oxide (beta)

The eleventh beta: a pulled-out tab's window stays in front while you drag it. Only copies on the **Beta** update
channel receive it.

### Fixed
- **A tab pulled out of its window still went behind it sometimes**: the window it came from could come back on top a
  moment later. The pulled-out window now stays in front the whole time you drag it.

## [0.5.5-beta.10] — 2026-12-07 · Oxide (beta)

The tenth beta: a torn-off tab's window opens in front, and the active tab's curved feet show whole. Only copies
on the **Beta** update channel receive it.

### Fixed
- **A tab pulled out of its window opened behind it**: its new window now comes up in front, as in Chrome.
- **The curved foot of the active tab was cut off** when that tab was the first or the last one: the tab strip clipped
  it at its edge. It now shows whole, flowing into the toolbar as in Chrome.

## [0.5.5-beta.9] — 2026-12-07 · Oxide (beta)

The ninth beta: pulling tabs out of the window no longer freezes Rhrome, and tab dragging behaves like Chrome's.
Only copies on the **Beta** update channel receive it.

### Fixed
- **Pulling a tab out made Rhrome flicker and freeze**: the new window took the focus while the old one still held the
  mouse, and the two kept activating each other. The torn-off window now follows the mouse without taking the focus
  (it comes forward when you let go), and Rhrome moves it itself instead of through Windows' window-move mode, which
  locked up. A tab also drops onto a strip only on the strip itself and tears off only 15px beyond it, so it cannot
  bounce between windows on the edge.
- **A window's only tab drags the window right away**, as in Chrome (it used to slide along the strip first).
- **The new tab button rides after the last tab** when that tab is dragged to the right, instead of the tab sliding
  under it, and a dragged tab stops before the window's buttons.

## [0.5.5-beta.8] — 2026-12-07 · Oxide (beta)

The eighth beta: drag tabs out of the window and back, like Chrome. Only copies on the **Beta** update channel
receive it.

### Added
- **Drag tabs out of the window and back, like Chrome**: pull a tab up or down out of the tab strip and it leaves in a
  window of its own that follows the mouse; drop it anywhere to keep that window. Bring it over another window's tab
  strip and it joins that window, where you can keep dragging it into place. A window's only tab drags the whole
  window. The page keeps running while it moves (a video keeps playing, nothing reloads).
- **Move tab to new window / Move tab to another window** in the tab menu, as in Chrome.

### Fixed
- **The group line had a small break between two of its tabs**, right under the separator. It now runs as one line
  under the whole group, as in Chrome.

## [0.5.5-beta.7] — 2026-12-06 · Oxide (beta)

The seventh beta: Chrome's exact tab shape and the group outline flowing into the group line. Only copies on the
**Beta** update channel receive it.

### Changed
- **Tabs have Chrome's exact shape**: 10px top corners and 12px curved feet on the active tab (they were 8px).
- **A grouped active tab's outline flows into the group line**, as in Chrome: its curved feet end on the line, which
  sits on the bottom edge and runs 2px past them, instead of ending in a small hook above it.

## [0.5.5-beta.6] — 2026-12-06 · Oxide (beta)

The sixth beta: the group outline and line while dragging tabs. Only copies on the **Beta** update channel
receive it.

### Fixed
- **The active tab kept only one foot under the mouse**: pointing at the active tab (or the tab before it) hid its
  left curved foot, so a grouped tab's outline ended in a loose hook. Only the separators hide on hover now.
- **The group line runs on while a tab is dragged**, as in Chrome: from the group's label through the empty slot to
  the dragged tab, instead of stopping at the label.

## [0.5.5-beta.5] — 2026-12-06 · Oxide (beta)

The fifth beta: tab dragging like Chrome's and the "Animated websites" option. Only copies on the **Beta** update
channel receive it.

### Added
- **Animated websites** (Settings → Appearance → Interface): lets sites animate even when Windows "Animation
  effects" is off (Accessibility → Visual effects). With it off, Windows asks sites to reduce motion, and many
  animated backgrounds (such as those on reactbits.dev) stand still. Off by default; requires restart.

### Fixed
- **Dragging a tab looks like Chrome**: the tab is selected as soon as you press it and keeps its shape while you
  drag it (no floating card); the other tabs and the group labels slide aside by the whole slot, so nothing passes
  under the dragged tab; and the group outline and line follow live the group the tab would join or leave.

## [0.5.5-beta.4] — 2026-12-06 · Oxide (beta)

The fourth beta: adding tabs to groups, groups drawn like Chrome's, and the group editor staying open on
Alt+Shift+P. Only copies on the **Beta** update channel receive it.

### Added
- **Add tab to group**, as in Chrome: right-click a tab → **Add tab to group** → **New group** or one of your groups
  (shown with its colour; an unnamed group by its first tab, "Title" and 2 other tabs). With no other group the entry
  is **Add tab to new group**; **Remove from group** stays.
- **Drag tabs into and out of groups like Chrome**: drop a tab right after a group's label or between its tabs to add
  it; push it into the end of a group to add it there; drag a group's last tab out past the end, or a tab before the
  label, to take it out.

### Changed
- **Tab groups are drawn like Chrome's**: a 2px line in the group's colour, with rounded ends, runs under the group
  from its label to its last tab, and the group's active tab is outlined in that colour, curved feet included. The
  label is 20px high, as in Chrome.

### Fixed
- **Alt+Shift+P keeps the group editor open**, as in Chrome, until you pick something or click away. It still flashed
  and closed in 0.5.5-beta.3: the new tab loading its page closed every open menu, the group's own editor included.

## [0.5.5-beta.3] — 2026-12-06 · Oxide (beta)

The third beta: tabs spaced like Chrome's and the group editor on Alt+Shift+P. Only copies on the **Beta** update
channel receive it.

### Changed
- **Tabs are spaced like Chrome's**: 6px between two tabs with the separator in the middle, and 8px from a tab's
  edge to its icon and to its close button (the × no longer sits against the next tab).
- **New tab groups pick colours in Chrome's order**: blue, purple, pink, red, orange, yellow, green, cyan, grey (the
  least used one first), and the group editor lists them in that order.

### Fixed
- **Alt+Shift+P opens the group editor**, as in Chrome: the editor (name, colours, options) opened and closed again
  at once, because the new tab took the focus when it finished loading.

## [0.5.5-beta.2] — 2026-12-06 · Oxide (beta)

The second beta: Chrome's tab groups and tab search. Only copies on the **Beta** update channel receive it.

### Added
- **Picture-in-picture button in a bottom corner:** Settings → Media → Button position now also offers bottom left
  and bottom right (kept above the player's own controls), besides top left and top right.
- **"Tab groups" button on the bookmarks bar**, like Chrome's: the grid button at the start of the bar opens a menu
  with **Create new tab group** and every group, each with its colour. Click an open group to go to it, or a closed
  one to bring back its tabs. The arrow next to a group (or a right-click) shows its own entries: open or close it,
  delete it, or pick one of its tabs.
- **Chrome's tab group shortcuts**: **Alt+Shift+P** creates a new tab group with a new tab in it, **Alt+Shift+C**
  opens a new tab in the current tab's group, **Alt+Shift+W** closes that group, **Alt+Shift+X** / **Alt+Shift+Z**
  go to the next / previous group. Change them in Settings → Shortcuts.
- **Tab search**, like Chrome's: the ⌄ button at the far left of the tab strip (or **Ctrl+Shift+A**) lists the open
  tabs of every window, most recently used first, and the recently closed tabs and groups. Type to filter, use ↑/↓
  and Enter to switch, or × to close a tab.
- **Closed groups can be reopened**: "Close group" (or closing a group's last tab) keeps the group, with its name,
  colour and pages, in the "Tab groups" menu. **Delete group** closes it for good.

### Changed
- **Picture in picture is now Alt+Shift+V** (it was Alt+Shift+P, which in Chrome creates a tab group and now does
  so in Rhrome too).
- **Tab groups look like Chrome's**: Chrome's nine colours (grey, blue, red, yellow, green, pink, purple, cyan,
  orange), a new group takes the least used one, and the group's label is filled with its colour (a small coloured
  square when it has no name). A new group opens its editor right away to name it.
- **The group editor has Chrome's entries**: name, colour, New tab in group, Close group, Ungroup, Delete group. The
  tab menu says "Add tab to new group".
- **Tabs reach the top of the screen when the window is maximised**, as in Chrome: throwing the mouse to the very
  top edge and clicking selects the tab under it, instead of grabbing the window (where a double click restored it).
- **The minimise, maximise and close buttons reach the top of the window**, as in Chrome: clicking their very top no
  longer grabs the window, and with the window maximised the screen's top-right corner closes it.
- **The Home button shows by default** in new profiles, next to Reload. Existing profiles keep their choice in
  Settings → Appearance.

### Removed
- **Three experiments**: dark mode for every site, thin scrollbars and parallel downloading are gone from
  Settings → Experimental (and turned off where they were on). Double-click closes a tab and Mouse wheel switches
  tabs stay.

## [0.5.5-beta.1] — 2026-12-06 · Oxide (beta)

The first beta: only copies whose **Update channel** setting is **Beta** receive it.

### Fixed
- **Tabs that could not be clicked:** after tabs opened, closed or slid into place, clicking some of them (or their ×)
  acted like clicking the title bar — it dragged the window, and a double click restored it from maximised. The
  window now drags only from empty space (the band above the tabs and the free space after them), as in Chrome.
- **Extensions whose button only opens a page** (such as Dólar Hoje → dolarhoje.com) did nothing but show a notice.
  The engine cannot deliver the click to them, so Rhrome now reads the address their click handler opens and opens
  it itself. Extensions whose click does something else still show the notice.

## [0.5.4] — 2026-12-06 · Oxide

### Fixed
- **Extensions with translated names** (such as Authenticator, "Autenticador" in Portuguese) said they were installed
  but did not appear in the puzzle menu. Rhrome now recognises each extension by its id instead of its name.
- **"Add to Rhrome"** no longer shows on the store page of an extension that is already installed (it could be
  installed again and again).

## [0.5.3] — 2026-12-06 · Oxide

### Fixed
- **Extensions without a popup or options page** (such as Dólar Hoje, which only shows a badge and reacts to clicks)
  opened a "File not found" page. Rhrome now explains that such an extension relies on Chrome's button click and
  badge, which the engine does not expose yet, and opens the extension's home page when it has one.

### Changed
- The extensions page shows each extension's icon, and its explanation now mentions the puzzle menu.

## [0.5.2] — 2026-12-06 · Oxide

### Added
- **Extensions on the toolbar, like Chrome:** a puzzle button lists your extensions; click one to open its popup,
  pin it to give it its own button next to the address bar, or go to **Manage extensions**. Popups size themselves
  to their page like Chrome's (up to 800 × 600) and close when you click elsewhere; links in them open in a new tab.

### Fixed
- The extension lists no longer show the engine's own components (Microsoft Edge PDF Viewer, Microsoft Clipboard
  Extension).

## [0.5.1] — 2026-12-06 · Oxide

### Fixed
- The installer and uninstaller still showed Mizu's water-drop logo and blue; they now show Rhrome's logo and Chrome's
  blue.
- Address bar suggestions for Rhrome's own pages showed the water drop; they show the Rhrome logo.

## [0.5.0] — 2026-12-06 · Oxide

The first Rhrome version: Mizu becomes Rhrome, and starts to look and work like Chrome.

### Changed
- **Mizu is now Rhrome.** New name for the program, installer, internal pages (`rhrome://`) and data folder
  (`%LOCALAPPDATA%\Rhrome\Rhrome\User Data`). Rhrome does not read Mizu's data: import from Chrome or another
  browser on first start.
- **Looks like Chrome.** Chrome's colours in light and dark mode, Chrome's tab strip (34 px tabs with curved corners,
  an inset highlight on hovered tabs, a close button on every tab), round toolbar buttons and Chrome's outlined
  address bar. The accent colour follows the theme like Chrome's blue; pick another one in Settings → Appearance.
- **Rhrome Shield** moved out of the address bar to where Chrome shows pinned extensions; the number of blocked
  requests shows as a badge.
- Window translucency (Mica) is off by default, like Chrome's flat frame. Settings → Appearance turns it on.
- **Chrome's ⋮ menu:** New tab, New window, New private window; Passwords, History, Downloads, Bookmarks, Extensions,
  Rhrome Shield, Delete browsing data; Zoom; Print, Find, More tools; Help, Settings and **Exit**, each with its
  shortcut. Bookmarks, More tools and Help open their entries in place.
- **New tab page like Chrome's:** the Rhrome logo, a search box and shortcut tiles with the sites' own icons. The
  clock, greeting, now playing and backgrounds are still there under Customize, off by default.
- **Settings laid out like Chrome's:** Autofill and passwords, Privacy and security, Performance, Appearance, Search
  engine, On startup and languages, Downloads and System, in Chrome's order; Rhrome's own sections (Shield, Tabs,
  Media, Shortcuts, Experiments) follow under "Rhrome".
- **New logo:** an R built on a gear, on a blue-to-indigo tile, in the interface and as the program icon.
- **Updates come from Rhrome:** automatic updates now check Rhrome's own releases on GitHub, signed with Rhrome's
  own key. Mizu's updates no longer apply.
- **What's new** shows this version's changes after the update.

### Added
- **Portuguese (Brazil)** interface, with Chrome's Brazilian wording (guia, favoritos, janela anônima). It is chosen
  automatically when Windows is in Portuguese, or in Settings → On startup and languages.
- **Bookmarks bar like Chrome's:** site icons, and bookmarks without a name show only their icon. Clicking a folder
  opens a drop-down list instead of the bookmarks page; subfolders open inside it, long folders scroll, and
  **Open all** opens every link in it.
- **Site icons are imported** with bookmarks from Chrome, Edge, Brave, Vivaldi and Opera, and remembered from the
  pages you visit. Clearing browsing history also clears the icons learned in that time.

### Fixed
- **Import:** the other browser's bookmarks bar now lands on Rhrome's bookmarks bar (it used to go into a folder in
  Other bookmarks, so the bar stayed hidden), and no empty "Imported from …" folder is left behind.

## [0.4.2] — 2026-11-26 · Deep Water

### Added
- **Fingerprinting report** in the Shield panel: which scripts on the page read details that can identify the browser
  (canvas, WebGL, audio, fonts, screen, hardware, cameras and microphones, voices, browser version). Scripts that read
  drawing or sound output, or three kinds of details or more, are marked **Fingerprinting**. Only the script's address
  and the kind of detail are noted, for the current page, and never leave Mizu.
- **Strict fingerprinting defence** (Settings → Privacy → Fingerprinting defence → Strict). On top of the standard
  defence: the same generic graphics card for every site (no WebGL debug details), a common screen size with no
  taskbar and no window position, and fixed processor and memory numbers. Some games, maps and video calls may look or
  work worse; turn it off for one site from the lock icon.
- `mizu://fingerprint` shows the screen size too, and the strict values when strict is on.

### Fixed
- **Default zoom:** with a default other than 100% (Settings → Appearance), the menu and the zoom badge showed 100%,
  and **Ctrl+0** or clicking the zoom value reset pages to 100% and remembered that for the site. Reset now returns
  to your default zoom.
- **Address bar suggestions** no longer replay their opening animation on every key press.
- The fingerprinting defence no longer runs in frames of Mizu's own pages, so the check page shows different values
  for "Site A" and "Site B" again.

## [0.4.1] — 2026-11-26 · Deep Water

### Added
- **Fingerprinting defence** (Settings → Privacy, on by default). Sites can recognise a browser without cookies from
  how it draws, plays sound and what hardware it reports. Mizu now gives each site slightly different values, so
  visits to different sites cannot be linked; a site sees the same values for the whole session, and new ones after
  Mizu restarts:
  - invisible noise in canvas and WebGL readback, inaudible noise in audio processing;
  - the graphics card's maker only, processor cores and memory rounded to common values;
  - no battery or installed-fonts API; one camera and microphone listed until you allow access; voices for your
    language and English only;
  - no exact Windows build, browser build or device model in user-agent hints (in scripts and request headers).

  It applies in every frame, keyed to the site in the address bar, so an embedded tracker sees different values on
  different sites. Turn it off for one site from the lock icon → Site settings.
- **`mizu://fingerprint`**: what websites can read about this PC — without protection and as two different sites.

## [0.4.0] — 2026-11-25 · Deep Water

### Added
- **HTTPS-First** (Settings → Privacy → Secure connections, on by default): when you go to an `http://` address, Mizu
  opens its `https://` version. If the site has none, a page explains the risk and offers **Continue to the site (not
  secure)**, remembered for that site if you like. Home-network addresses (IP addresses, `localhost`, names without a
  dot, `.local`, `.lan`, explicit ports) are left alone, and a site that sends you back to HTTP is respected.
  Exceptions are listed in Settings and on the site's page (lock icon → Site settings).
- **Shield dashboard v2** (`mizu://shield`): blocked today, in the last 30 days and in total; a 30-day timeline; the
  sites where Shield blocked the most (each opens its site settings); the trackers blocked most often this session.
  The counts are kept on this PC only.
- **Mizu-style page menus:** right-click menus on web pages are drawn like the rest of Mizu — the engine's own
  entries (copy, paste, save image, inspect…) with icons, keys and submenus. Settings → Appearance turns it off.

### Changed
- **The ⋮ menu** is redesigned: big buttons for a new tab, window and private window, a compact zoom control, quick
  buttons for history, downloads, bookmarks and passwords, and Settings / What's new / About at the bottom. The button
  stays lit while the menu is open. All menus got more room, keys drawn as keys and clearer hover.
- **Updates you can watch:** while a new version downloads, the toolbar shows a progress ring with the percentage,
  and Settings → General → Updates a progress bar with the size.

### Fixed
- Menus could have their last row cut off, because they were measured during their opening animation.

## [0.3.6] — 2026-11-25

### Added
- **What's new** (`mizu://whatsnew`): after every update Mizu opens a page with what the new version brings — once, in
  the language Mizu uses, with the versions you skipped listed as a timeline. Turn it off on the page itself, in
  Settings → General → Updates, or in the welcome tour. About Mizu links to it too.
- **Downloads open in Mizu:** clicking a finished PDF, picture, video, song or text file opens it in a new tab
  (Settings → Downloads to turn it off). Other files open in their Windows app; **Open in Windows app** and
  **Open with…** are always there.
- **"Prism"**: a new animated style for that page — a slow psychedelic sun of warm-to-violet bands, drawn in the
  background so the page stays smooth.

### Changed
- The experimental **Dark mode for every site** only applies with the dark theme; with the light theme sites stay as
  they are.
- The 0.4 plan in the roadmap is broken into steps (HTTPS-First and Shield dashboard, fingerprinting defence, report
  and strict mode, encrypted backup) with a test list of sites.

### Fixed
- Sites now follow Mizu's light or dark theme again: pages without a background of their own get the page colour of
  their own colour scheme once loaded, instead of a white backdrop from the start (which flashed white on dark sites).
- **Restart Mizu** after changing an engine setting could leave the browser unable to show anything: it now waits for
  the engine to close and, if needed, starts once more by itself.

## [0.3.5] — 2026-11-25

### Added
- **Updates roll back by themselves:** the installer keeps the previous version until the new one has opened its
  window. If the new version closes before that, Mizu goes back to the previous one, tells you, and doesn't offer that
  version again.
- **Beta channel** (Settings → General → Updates → Update channel): get test versions before release.
- **Faster loading:** **Connect while I type** opens the connection to the site you are typing (or your search engine)
  before you press Enter; **Load pinned tabs after start** gets pinned sites ready in the background, one by one.
- **Experimental** settings page: dark mode for every site, thin Windows 11–style scrollbars, parallel downloading,
  double-click to close a tab, mouse wheel to switch tabs.

### Changed
- **Settings are reorganised** into three groups (Browser, Protection, More), each page with a short description and,
  on long pages, links to its sections. Mizu Shield and Privacy are separate pages; passwords are in one place
  (Passwords & security); everything about tabs is in Tabs; memory and speed are in Performance. Duplicates are gone.
- **The loading bar** follows the page's real stages (request, response, document, loaded) instead of a fixed
  animation, so a slow server looks slow and a fast page finishes at once.
- A session of 300 tabs with groups opens its window in about 0.35 s.

### Fixed
- Web pages without a background of their own were drawn on Mizu's dark backdrop in the dark theme, leaving their
  black text unreadable; they now get a white page, like in other browsers.

## [0.3.4] — 2026-11-24

### Added
- **Mizu Shield hides more:**
  - **generic element hiding** — list rules that hide an ad element on every site (`##.ad-banner`) now work, including
    on elements a page adds later; `#@#` exceptions and `$generichide` are respected;
  - **procedural filters** — `:has-text()`, `:upward()`, `:xpath()`, `:matches-css()`, `:matches-attr()`,
    `:matches-path()`, `:min-text-length()`, and the actions `:remove()`, `:style()`, `:remove-attr()`,
    `:remove-class()`; they keep working as the page changes.
  - Invalid CSS selectors in lists are now dropped instead of being passed to the page.
- **Open in your media player:** right-click a video, or a link to a video or a song → **Open video in VLC** (or mpv,
  PotPlayer, MPC-HC, MPC-BE — whichever is installed). YouTube, Twitch, Vimeo and SoundCloud pages are handed over as
  pages, for players that can open them. Settings → Media → **Media player** picks the player or turns it off.

## [0.3.3] — 2026-11-24

### Added
- **Tree tabs** (side tabs): a tab opened from a page sits under it, indented. The arrow next to a tab with children
  folds or unfolds its branch; right-click → **Close tab and the tabs opened from it**. Closing a tab moves its
  children up a level. The tree is restored with the session; turn it off in Settings → Tabs.
- **Folders on the new tab page:** drag a tile onto the middle of another to make a folder (drag onto a folder's
  middle to add to it; onto a tile's edge to reorder). Click a folder to open it, rename it, add or reorder its
  shortcuts, or take one out. Removing a folder keeps its shortcuts.
- **Per-site zoom:** Mizu remembers the zoom you choose on a site (Ctrl+plus/minus, Ctrl+wheel) and uses it on every
  visit. The site page (lock icon → Site settings) shows it with a **Reset** button.

### Changed
- Tabs opened from links go right after the branch of the tab that opened them (with "Open new tabs: Next to
  current").
- The space switcher at the bottom of the side tabs only appears once there are two spaces.

## [0.3.2] — 2026-11-24

### Added
- **Spaces:** separate sets of tabs in one window (Work, Music, Study…), each with a name, a colour and an icon.
  Only the current space's tabs show; new tabs open in it, and each space remembers its last tab. Switch with the
  buttons at the bottom of the side tabs, or the space button at the start of the tab strip. Menu → **New space**;
  right-click a tab → **Move to…** another space. Spaces are restored with the session.
- **Split view:** two tabs side by side in one window. Right-click a tab → **Open in split view** (or **Split with a
  new tab**); drag the divider to resize, **Swap sides** or **Close split view** from the tab menu. The split is
  restored with the session.

### Changed
- **Importing bookmarks no longer fills Mizu's bookmarks bar.** Everything goes into an "Imported from…" folder in
  Other bookmarks (the other browser's bar becomes a subfolder). A new option on the import page puts its bar on
  Mizu's bar if you want that.
- "Close other tabs", "Close tabs to the right", Ctrl+Tab and Ctrl+1…9 work within the current space.

### Fixed
- A tab restored from the last session as half of a split now loads and shows right away.

## [0.3.1] — 2026-11-24

### Added
- **Site settings** (lock icon → "Site settings", or `mizu://site/?host=…`): one page per site with Mizu Shield on
  or off, third-party cookies, the site's cookies, **Keep me signed in**, **Forget this site** (cookies, local
  storage, IndexedDB, caches and service workers), permissions (Allow / Block / Ask) and when you last visited.
- **Automatic cookie cleanup** (Settings → Privacy): Mizu can forget the cookies and storage of sites you haven't
  visited for 7, 30 or 90 days, once a day. Sites marked "Keep me signed in" are never cleaned up.
- **Open with…** for downloaded files, in the downloads panel and page.
- **Local crash reports:** if Mizu crashes, a report (version, where it failed) is saved on this PC and never sent.
  About Mizu shows how many there are and opens the folder.

## [0.3.0] — 2026-11-23 · "Currents"

### Added
- **Welcome to Mizu.** A short tour in its own window on first start and once after this update: what Mizu does,
  theme / tab layout / accent colour, default browser, and importing from another browser. Every step can be
  skipped and says where to find it later; the language can be switched on the first screen. The browser window
  opens when the tour is finished or closed.
- **Import from other browsers** (`mizu://import/`, Settings → General, the bookmarks manager): Chrome, Edge,
  Brave, Vivaldi, Chromium, Opera, Opera GX and Firefox profiles on this PC. Bookmarks (the source's
  bar onto Mizu's bar without duplicates, the rest into an "Imported from …" folder), up to 50 000 recent history
  entries, and search engines from Chromium browsers. The other browser can stay open and is never changed.
- **Tab groups** in both layouts: Add to new group / Add to … / Remove from group in the tab menu; click the chip to
  collapse or expand, right-click it to rename, recolour, ungroup or close its tabs. Dragging a tab into or out of a
  group works too, and groups are kept with the session.
- **Quick actions** in the address bar: type `>` for clear this site's cookies and data, mute or unmute all tabs,
  unload or close other tabs, new group, private window, bookmarks bar, find, and Mizu's pages. Russian words work.
- **Unit conversion** in the address bar: length, mass, volume, speed, data size and temperature
  (`10 km in mi`, `70 f to c`, `5 ft в см`); Enter copies the answer.
- Settings → General: default browser status with a button, and "Show the welcome tour".

### Changed
- The About animation draws in a background worker at 60 fps, so the page reacts instantly while it plays.

### Fixed
- A closed tab could stay on screen for a few seconds while its fade-out waited for the window.
- Clicking a group chip twice quickly opened its menu instead of just collapsing and expanding.

## [0.2.2] — 2026-11-22

### Added
- **Music and video hub.** A music button appears in the toolbar while a tab plays (its bars move while something
  is playing). Its panel lists every tab with sound or video, with the track, artist and cover art the site
  publishes, a progress bar, previous / play-pause / next, a volume slider and "Go to tab".
  - Previous/next use the site's own controls (YouTube, YouTube Music, Spotify, SoundCloud and others), as the
    keyboard's media keys would.
  - **Volume per site**, remembered and applied every time the site plays; listed in Settings → Media.
  - **One sound at a time** (optional): when a tab starts playing, the others pause.
  - The keyboard's **media keys** work while Mizu is focused, and there are shortcuts: Ctrl+Alt+Space (play/pause),
    Ctrl+Alt+Right / Left (next / previous track).
- **New tab widgets:** "Now playing" with controls, "Recently closed" and a notepad kept on this PC. Tile size
  (small, medium, large) and your name in the greeting.
- **Interface font:** Mizu's standard, the Windows system font, or any font installed on the PC, with a preview.
- **Toolbar:** choose whether to show the bookmark star, the Shield button, the music button and the Home button, and
  whether the downloads button is always there.
- A third control style, **Round**, and an option to **tint the window with the accent colour**.

### Fixed
- **Doubled window buttons:** Windows drew its own minimise/maximise/close buttons under Mizu's when the window was
  translucent.
- **Pages that load very fast** (from the cache or the local network) missed Mizu's page scripts: cosmetic filtering,
  Global Privacy Control, userscripts and password saving. The scripts now run even when the page is quicker than
  their registration.
- Duplicate entries in the Russian dictionary; a few labels used a different translation than intended.

### Development
- **CI** on every push: interface script checks, Clippy with warnings as errors, and the test suite.
- `scripts/check-ui.mjs`: syntax of every interface script, duplicate translations, and global name clashes between
  shared and page scripts (the cause of the blank Settings page in 0.2.0 development).

## [0.2.1] — 2026-11-16

### Added
- **Four new palettes:** Fuji (lavender), Umi (sea teal), Kohaku (amber) and Yoru (deep night, near-black in dark
  mode), each in light and dark.
- **More accent colours** (17 plus your own), with a check mark on the chosen one, and a **live preview** of the browser
  in Settings → Appearance that follows every change.
- **New tab backgrounds:** Accent (follows your accent colour), Forest, Cherry blossom, Ember, Nebula, Glacier and
  Graphite, 13 in all.
- **Your own picture** as the new tab background. It is resized and kept only on this PC; a slider darkens it so the
  clock and tiles stay readable.
- The new tab Customize panel can hide the shortcut tiles and links to the colour and theme settings.

## [0.2.0] — 2026-11-15 · "Clear Water"

### Added
- **Cookies you can trust:**
  - with "Continue where I left off", session cookies are kept (encrypted with your Windows account), so sites stay
    signed in after a restart;
  - **third-party cookies are blocked** by default (Settings → Privacy); embedded ads and trackers can no longer set or
    read cookies;
  - the lock icon shows a site's cookies, and **Clear site data** removes its cookies and storage, then reloads it.
- **Links open apps:** `steam:`, `tg:`, `zoom:`, `mailto:` and other app links work. Mizu asks first and can always
  allow a site; allowed sites are listed in Settings → Privacy. Dangerous schemes stay blocked.
- **Find on page** (Ctrl+F) in Mizu's own bar: match counter, previous/next (Enter, Shift+Enter, F3), match case, Esc
  to close.
- **Pinned tabs in the sidebar:** a grid of icons above the list. Drag a tab up to pin it and down to unpin it. A
  pinned tab remembers its page: after you browse elsewhere its icon gets a dashed outline, and the tab menu offers
  "Back to pinned page" or "Pin this page instead".
- **Address bar:** a calculator (`2+2*3`, `15% * 80`; Enter copies the answer) and "Switch to this tab" for tabs that
  are already open, including in other windows.
- **New tab page:** drag tiles to reorder them, and a **Customize** panel with backgrounds (Wave, Dawn, Dusk, Aurora,
  Sea, None) and switches for the clock and the Shield counter.
- **Settings:** search across every section (Ctrl+F or /), and a **Restart Mizu** button for changes that need a
  restart (tabs come back).
- **Downloads:** coloured file-type badges, grouping by day, a summary of active downloads, and buttons that open the
  downloads folder.
- **About Mizu:** feature tiles that open their section, a "What's new" card (`mizu://about/#new`) and a link to all
  releases.

### Changed
- **Bookmarks bar, Other bookmarks and new tab shortcuts are three separate lists.** Ctrl+D saves to Other bookmarks
  (or the folder you last chose), the bar shows only what you put there, and the new tab tiles have their own list.
  Your existing tiles were copied once, so nothing disappeared.
- The bookmarks bar no longer appears just to show "Other bookmarks".
- Settings cards have calmer headings; the language setting is a single row.

### Fixed
- **The address bar updates immediately when you switch tabs**, in the same frame as the tab.
- Cookies and site data are flushed properly when Mizu closes.
- `mailto:` and other app links were refused instead of opening the app.

## [0.1.4] — 2026-11-12

### Improved
- **About Mizu scrolls smoothly.** The animated hero computes its streamlines once per resize and draws them in a
  single pass. It animates at 30 frames per second, pauses while you scroll and stops when it is off screen.
  Rendering cost on that page dropped by about 70% (page process about 15× less).
- Code clean-up: unused interface leftovers removed, and Clippy reports no warnings.

## [0.1.3] — 2026-11-12

### Changed
- **Vertical tabs use one top row:** back/forward/reload, the address bar, the menu and the window buttons, like other
  browsers with side tabs. The toolbar is a little lower in both layouts.
- **About Mizu** opens with an animated "current": violet streamlines flowing around a chrome drop.

### Fixed
- With translucency on, a strip of the desktop showed above the toolbar.
- Clicking ⋮ (or any panel button) while its menu is open now closes it instead of reopening it.
- Extensions installed from the Chrome Web Store keep their store ID, so their settings survive reinstalls and updates.

## [0.1.2] — 2026-11-11

### Fixed
- Tabs no longer twitch when a site keeps turning its sound on and off. The sound icon stays for a moment after the
  sound stops and slides in and out instead of popping.

### Added
- **Unload tab** and **Unload other tabs** in the tab context menu. These close the page to free memory; the tab stays
  and reloads when opened. Tabs playing sound are skipped.
- A user guide with a troubleshooting table: [docs/GUIDE.md](docs/GUIDE.md) and [docs/ru/GUIDE.md](docs/ru/GUIDE.md).

## [0.1.1] — 2026-11-11

### Fixed
- **Mizu no longer freezes with many tabs.** Web views are now hosted visually (DirectComposition):
  - there are no engine windows inside Mizu's window any more, so a busy engine can't block the interface;
  - opening, closing and switching tabs stays smooth while pages load.
- A hidden window could loop on focus at startup and stall Explorer.
- The tab strip no longer shakes near its minimum width. With many tabs it scrolls sideways (wheel or touchpad) and fades at the edges.
- The picture-in-picture button now appears on YouTube and other sites that use Trusted Types.
- Changing the default page zoom now applies to open tabs.
- Address bar suggestions span the full width of the address bar.

### Added
- **Customisable keyboard shortcuts** in Settings → Shortcuts. Each action can be re-recorded or reset, and conflicts are resolved automatically.
- **Search suggestions** from the selected search engine (DuckDuckGo, Google, Bing, Brave, Ecosia, Wikipedia). There is a separate switch, and they are never used in private windows.
- Picture in picture:
  - previous/next video and 10-second skip buttons in the floating window;
  - settings for the button position and an icon-only button.
- Settings → General → Updates: "Check for updates" and "Update" buttons. Mizu asks before installing a new version it finds at startup.
- A bookmarks bar context menu (open in a new tab, window or private window; copy the link; delete). The bar appears only when it has bookmarks.
- "Open password manager" in Settings → Security, and a bigger close confirmation.
- Installer and uninstaller in Mizu's style, with a choice of install folder.
- Per-script site rules in Mizu Scripts: run only on the sites you choose, or never on some sites.

## [0.1.0] — 2026-11-10

The first public release.

### Install & update
- `MizuSetup` installs Mizu for the current user into `%LOCALAPPDATA%\Programs\Mizu` without administrator rights:
  - Start menu and optional desktop shortcuts, and registration as a browser for "Default apps";
  - an uninstaller that can also delete your data.
- A portable zip is available as an alternative.
- Mizu updates itself:
  - it checks GitHub 90 seconds after start, then every 6 hours;
  - the release manifest is signed with ed25519 and the installer's SHA-256 is verified before "Restart to update" is offered;
  - the update installs silently and Mizu restarts.
- Windows opens Mizu maximized by default.

### Engine
- Microsoft Edge WebView2 (Chromium) with the Chromium sandbox and site isolation; Windows updates the runtime.
- One browser process tree per profile, and a separate in-memory profile for private windows.
- The internal `mizu://` scheme is served from assets compiled into the binary, with a strict Content Security Policy.

### Interface
- A custom frameless window with the tab strip in the title bar, Windows 11 Mica, and system resize borders.
- **Vertical tabs:**
  - a sidebar you can resize by dragging its edge (double-click resets it) and collapse to icons;
  - the "New tab" button sits under the last tab.
- Tabs:
  - create, close, drag to reorder, pin, duplicate, mute, and reopen closed tabs (the last 25 are kept);
  - a context menu, keyboard shortcuts, and smooth FLIP animations;
  - new tabs open instantly from a pre-created view.
- Omnibox:
  - recognises URLs or searches, suggests from history, bookmarks and internal pages, and supports `@keyword` search engines;
  - shows the security indicator, Shield counter, password key, bookmark star and zoom.
- New tab page: bookmark shortcuts with a "+" tile, and a search engine switcher.
- Themes: light, dark or system, five palettes, a custom accent colour, density, a soft or crisp style, and an animations switch.
- Flicker-free internal pages: the theme is applied before the first paint.
- **Russian translation** of the whole interface. The language follows Windows or is set in Settings.
- Internal pages: New Tab, Settings, History, Bookmarks, Downloads, Passwords, Mizu Shield, Scripts & extensions, Media diagnostics, About, and a blocked-page interstitial.

### Privacy & security
- **Mizu Shield** blocks content with adblock-rust:
  - uBlock Origin / Adblock Plus syntax, cosmetic filtering and scriptlets;
  - default lists: uBlock filters, Privacy, Unbreak, Badware, EasyList, EasyPrivacy and Peter Lowe's list;
  - optional lists: Annoyances and EasyList Cookie;
  - custom lists and rules, a per-site allowlist, and document-level blocking with an interstitial;
  - lists are downloaded with mirrors and retries.
- **Mizu Passwords:**
  - logins are encrypted with Windows DPAPI;
  - a styled "Save password?" prompt appears after sign-in, and logins are filled from the key icon in the address bar;
  - a management page with search, reveal, copy and edit;
  - CSV import and export for Chrome, Edge, Firefox and Bitwarden formats, plus a "never save for this site" list.
- Engine tracking prevention levels, and Global Privacy Control (the `Sec-GPC` header and `navigator.globalPrivacyControl`).
- Site permissions with prompts and remembered decisions; private windows never keep them.
- Clearing browsing data by category and time range, plus clear-on-exit options.
- Pop-ups without a user gesture are blocked, and dangerous external protocol handlers are refused.
- No telemetry.

### Media
- Built-in **picture in picture**: a hover button on videos and the Alt+Shift+P shortcut.
- `mizu://media` reports codecs, system decoders and hardware acceleration.

### Data
- A SQLite profile database with migrations, a WAL journal, automatic backup, and recovery from corruption.
- Session save and restore (periodic and on exit), crash detection with a restore offer, and lazy loading of restored tabs.
- History, bookmarks (folders, bar, drag and drop), download records and site permissions.
- Settings are stored in human-readable TOML with validation; corrupt files are moved aside.

### Downloads
- A download manager that replaces the engine's UI:
  - progress, speed, time left, pause and resume, cancel, retry, open, and show in folder;
  - a configurable folder and an "ask where to save" option.

### Userscripts & extensions
- **Mizu Scripts**, a Greasemonkey/Tampermonkey-compatible userscript manager:
  - `@match`, `@include`, `@exclude`, `@require`, `@run-at`, and the `GM_*` / `GM.*` API, with per-script storage protected by a per-page token;
  - installs from Greasy Fork, Sleazy Fork, OpenUserJS, GitHub (with a jsDelivr mirror), Gist, GitLab, Codeberg and Bitbucket links;
  - installs several links or files at once, with a preview to choose which scripts to add;
  - automatic daily updates through `@updateURL` and `@downloadURL`.
- Chromium MV3 extensions:
  - one-click "Add to Mizu" on Chrome Web Store pages, or paste a store link;
  - install from a `.crx`, `.zip` or unpacked folder;
  - enable, disable, remove, and open options.

### Performance
- Startup in under half a second on a typical PC; the window appears only once the interface is ready.
- Profile-wide engine settings are applied once, views are closed in the background, and low-memory mode applies only after 2 minutes idle.
- The browser UI renders at most once per frame; download progress is pushed about 4 times a second; the bookmarks bar is cached.
- Sleeping tabs (configurable delay), efficiency mode, and a hardware acceleration switch.

### Known limitations
- Restored tabs keep their URL but not their back/forward history, because the engine does not expose it.
- `GM_xmlhttpRequest` is subject to CORS, and `GM_registerMenuCommand` has no menu yet.
- Generic (class/id-based) cosmetic filters are not applied; site-specific ones are.
- Extensions have no toolbar buttons, so their options and popups open in a tab. Private windows run without extensions.
- Installing from Microsoft Edge Add-ons is not reliable yet; the Chrome Web Store works.
- Windows only.
