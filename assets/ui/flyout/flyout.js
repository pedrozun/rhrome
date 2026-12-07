// Flyout surface: renders whichever menu/panel the browser asks for and reports its size.
'use strict';

const root = document.getElementById('root');
let kind = null;
let data = null;

const close = () => rhrome.send('close_flyout');
const open = (url, disposition = 'new_tab') => {
  rhrome.send('open_url', { url, disposition });
  close();
};

// Measure synchronously: the flyout window is hidden until it knows its size, and hidden
// web views do not run requestAnimationFrame callbacks.
function reportSize() {
  // The popup's current size caps an inline-block root; content wider than that (the
  // suggestions list follows the address bar width) shows up in scrollWidth.
  // Layout sizes, not getBoundingClientRect: the opening animation scales the panel, and a
  // size measured mid-animation would cut off its last row.
  const width = Math.max(root.offsetWidth, root.scrollWidth);
  const height = Math.max(root.offsetHeight, root.scrollHeight);
  rhrome.send('flyout_size', { width: Math.ceil(width), height: Math.ceil(height) });
}

// Chrome's nine group colours, in its order.
const GROUP_COLOR_NAMES = { grey: 'Grey', blue: 'Blue', red: 'Red', yellow: 'Yellow', green: 'Green', pink: 'Pink', purple: 'Purple', cyan: 'Cyan', orange: 'Orange' };
const groupColorName = (c) => i18n.tr(GROUP_COLOR_NAMES[c] || 'Group');

function item(iconName, label, onClick, opts = {}) {
  const lead = opts.dot ? h('span', { class: `gdot g-${opts.dot}` }) : iconName ? icon(iconName) : h('span', { style: { width: '16px' } });
  const keys = opts.kbd ? h('span', { class: 'kbd' }, ...opts.kbd.split('+').filter(Boolean).map((k) => h('kbd', { text: k }))) : null;
  const el = h('button', { class: `item${opts.danger ? ' danger' : ''}` }, lead, h('span', { class: 'label', text: label }), keys);
  el.addEventListener('click', () => {
    onClick();
    if (!opts.keepOpen) close();
  });
  return el;
}
const sep = () => h('div', { class: 'sep' });

// ── Main menu (⋮): Chrome's entries, order and shortcuts ────
// Rows with an icon, the label and the shortcut in grey on the right; "Bookmarks", "More tools"
// and "Help" open their entries in place (a popup cannot show a side submenu).
function citem(iconName, label, onClick, kbd, opts = {}) {
  const lead = iconName ? icon(iconName) : h('span', { class: 'ci-space' });
  const el = h('button', { class: 'item ci' }, lead, h('span', { class: 'label', text: label }), kbd ? h('span', { class: 'ck', text: kbd }) : null);
  el.addEventListener('click', () => {
    onClick();
    if (!opts.keepOpen) close();
  });
  return el;
}

function csub(iconName, label, children) {
  const kids = h('div', { class: 'cm-sub', hidden: true }, ...children);
  const head = h('button', { class: 'item ci cm-subhead' }, icon(iconName), h('span', { class: 'label', text: label }), icon('chevron-right', { class: 'cm-chev' }));
  head.addEventListener('click', () => {
    kids.hidden = !kids.hidden;
    head.classList.toggle('open', !kids.hidden);
    reportSize();
  });
  return [head, kids];
}

function renderMenu(d) {
  const act = (id) => () => rhrome.send('menu_action', { id });
  const zoomDefault = d.zoom_default || 100;
  const zoomVal = h('span', { class: 'val', text: `${d.zoom || zoomDefault}%` });
  const zoomBtn = (name, delta, title) => {
    const b = h('button', { class: 'mini', title }, icon(name));
    b.addEventListener('click', () => {
      rhrome.send('zoom', { delta });
      const steps = [25, 33, 50, 67, 75, 80, 90, 100, 110, 125, 150, 175, 200];
      let z = parseInt(zoomVal.textContent, 10) || 100;
      if (delta === 0) z = zoomDefault;
      else if (delta > 0) z = steps.find((s) => s > z) || 300;
      else z = [...steps].reverse().find((s) => s < z) || 25;
      zoomVal.textContent = `${z}%`;
    });
    return b;
  };
  zoomVal.title = i18n.tr('Reset zoom (Ctrl+0)');
  zoomVal.addEventListener('click', () => {
    rhrome.send('zoom', { delta: 0 });
    zoomVal.textContent = `${zoomDefault}%`;
  });
  const fs = h('button', { class: 'mini', title: 'Full screen (F11)' }, icon('fullscreen'));
  fs.addEventListener('click', () => {
    rhrome.send('window', { action: 'fullscreen' });
    close();
  });
  return h(
    'div',
    { class: 'menu cmenu' },
    citem('plus', 'New tab', () => rhrome.send('new_tab'), 'Ctrl+T'),
    citem('window', 'New window', () => rhrome.send('new_window', { private: false }), 'Ctrl+N'),
    citem('private', 'New private window', () => rhrome.send('new_window', { private: true }), 'Ctrl+Shift+N'),
    sep(),
    citem('key', 'Passwords', () => open('rhrome://passwords/')),
    citem('history', 'History', () => open('rhrome://history/'), 'Ctrl+H'),
    citem('download', 'Downloads', () => open('rhrome://downloads/'), 'Ctrl+J'),
    ...csub('star', 'Bookmarks', [
      citem(null, 'Bookmark this tab…', act('bookmark_page'), 'Ctrl+D'),
      citem(d.bookmarks_bar ? 'check' : null, 'Show bookmarks bar', act('bookmarks-bar'), 'Ctrl+Shift+B'),
      citem(null, 'Bookmark manager', () => open('rhrome://bookmarks/'), 'Ctrl+Shift+O'),
      d.private ? null : citem(null, 'Import bookmarks and settings…', () => open('rhrome://import/')),
    ]),
    citem('puzzle', 'Extensions', () => open('rhrome://scripts/')),
    citem('shield', 'Rhrome Shield', () => open('rhrome://shield/')),
    citem('trash', 'Delete browsing data…', act('clear_data'), 'Ctrl+Shift+Del'),
    sep(),
    h('div', { class: 'zoom-row cm-zoom' }, icon('zoom-in'), h('span', { class: 'label', text: 'Zoom' }),
      h('div', { class: 'zoom-ctl' }, zoomBtn('zoom-out', -1, 'Zoom out (Ctrl+−)'), zoomVal, zoomBtn('zoom-in', 1, 'Zoom in (Ctrl++)')), fs),
    sep(),
    citem('print', 'Print…', () => rhrome.send('print'), 'Ctrl+P'),
    citem('search', 'Find…', act('find'), 'Ctrl+F'),
    ...csub('more', 'More tools', [
      citem(null, 'Task manager', () => rhrome.send('task_manager'), 'Shift+Esc'),
      d.devtools ? citem(null, 'Developer tools', () => rhrome.send('devtools'), 'F12') : null,
      // Rhrome extra (from Mizu), kept out of Chrome's main list.
      d.private ? null : citem(null, 'New space', () => rhrome.send('space_create', {})),
    ]),
    sep(),
    ...csub('info', 'Help', [
      citem(null, 'About Rhrome', () => open('rhrome://about/')),
      citem(null, 'What’s new', () => open('rhrome://whatsnew/')),
    ]),
    citem('settings', 'Settings', () => open('rhrome://settings/')),
    citem('close', 'Exit', act('exit')),
  );
}

// ── Tab context menu ─────────────────────────────────────────
// Chrome's group entries: "Add tab to group" opens (in place) "New group" and the other
// groups, each with its colour; with no other group it is "Add tab to new group".
const groupMenuName = (g) => g.name || (g.count === 1 ? `"${g.first}"` : i18n.tr(g.count === 2 ? `"${g.first}" and 1 other tab` : `"${g.first}" and ${g.count - 1} other tabs`));
function groupItems(d) {
  const id = d.id;
  const others = (d.groups || []).filter((g) => g.id !== d.group);
  const newGroup = () => rhrome.send('group_create', { tab: id });
  if (!others.length) return [item('group-add', 'Add tab to new group', newGroup)];
  const kids = h('div', { class: 'pm-sub', hidden: true },
    item('plus', 'New group', newGroup),
    sep(),
    ...others.map((g) => {
      const el = item(null, groupMenuName(g), () => rhrome.send('group_set', { tab: id, group: g.id }), { dot: g.color });
      el.querySelector('.label').setAttribute('translate', 'no');
      return el;
    }));
  const head = h('button', { class: 'item pm-subhead' }, icon('group-add'), h('span', { class: 'label', text: 'Add tab to group' }), icon('chevron-right', { class: 'pm-chev' }));
  head.addEventListener('click', () => {
    kids.hidden = !kids.hidden;
    head.classList.toggle('open', !kids.hidden);
    reportSize();
  });
  return [head, kids];
}

// Chrome's "Move tab to new window" (a window's only tab stays) and, with other windows open,
// "Move tab to another window" with New window and each window by its active tab.
function windowItems(d) {
  const id = d.id;
  const toNew = () => rhrome.send('tab_to_window', { tab: id });
  const windows = d.windows || [];
  if (!windows.length) return d.total > 1 ? [item('window', 'Move tab to new window', toNew)] : [];
  const kids = h('div', { class: 'pm-sub', hidden: true },
    d.total > 1 ? item('plus', 'New window', toNew) : null,
    d.total > 1 ? sep() : null,
    ...windows.map((w) => {
      const el = item(null, groupMenuName(w), () => rhrome.send('tab_to_window', { tab: id, window: w.id }));
      el.querySelector('.label').setAttribute('translate', 'no');
      return el;
    }));
  const head = h('button', { class: 'item pm-subhead' }, icon('window'), h('span', { class: 'label', text: 'Move tab to another window' }), icon('chevron-right', { class: 'pm-chev' }));
  head.addEventListener('click', () => {
    kids.hidden = !kids.hidden;
    head.classList.toggle('open', !kids.hidden);
    reportSize();
  });
  return [head, kids];
}

function renderTabMenu(d) {
  const id = d.id;
  return h(
    'div',
    { class: 'menu' },
    item('plus', 'New tab', () => rhrome.send('new_tab'), { kbd: 'Ctrl+T' }),
    sep(),
    item('reload', 'Reload', () => rhrome.send('reload_tab', { id }), { kbd: 'Ctrl+R' }),
    item('copy', 'Duplicate', () => rhrome.send('duplicate_tab', { id })),
    item('pin', d.pinned ? 'Unpin' : 'Pin', () => rhrome.send('pin_tab', { id, pinned: !d.pinned })),
    ...splitItems(d),
    ...spaceItems(d),
    !d.pinned ? sep() : null,
    ...(!d.pinned ? groupItems(d) : []),
    d.group != null ? item('close', 'Remove from group', () => rhrome.send('group_set', { tab: id, group: null })) : null,
    ...windowItems(d),
    !d.pinned ? sep() : null,
    d.away ? item('home', 'Back to pinned page', () => rhrome.send('pinned_home', { id })) : null,
    d.away ? item(null, 'Pin this page instead', () => rhrome.send('pinned_home', { id, reset: true })) : null,
    item(d.muted ? 'volume' : 'mute', d.muted ? 'Unmute site' : 'Mute tab', () => rhrome.send('mute_tab', { id, muted: !d.muted })),
    sep(),
    !d.active && !d.unloaded ? item('pause', 'Unload tab', () => rhrome.send('discard_tab', { id })) : null,
    d.others > 0 ? item(null, 'Unload other tabs', () => rhrome.send('discard_tab', { id, others: true })) : null,
    sep(),
    item('close', 'Close tab', () => rhrome.send('close_tab', { id }), { kbd: 'Ctrl+W' }),
    d.kids > 0 ? item(null, 'Close tab and the tabs opened from it', () => rhrome.send('close_branch', { id })) : null,
    d.count > 1 ? item(null, 'Close other tabs', () => rhrome.send('close_other_tabs', { id })) : null,
    d.count > 1 ? item(null, 'Close tabs to the right', () => rhrome.send('close_tabs_right', { id })) : null,
    d.closed ? item('history', 'Reopen closed tab', () => rhrome.send('reopen_closed_tab'), { kbd: 'Ctrl+Shift+T' }) : null,
  );
}

// ── Page context menu (the engine's entries, drawn by Rhrome) ──
const PAGE_ICONS = {
  back: 'back', forward: 'forward', reload: 'reload', saveAs: 'download', print: 'print', createQrCode: 'sparkle',
  inspectElement: 'devtools', emoji: 'sparkle', cut: 'edit', copy: 'copy', paste: 'clipboard', pasteAndMatchStyle: 'clipboard',
  selectAll: 'check', openLinkInNewWindow: 'window', copyLinkLocation: 'copy', saveLinkAs: 'download', saveImageAs: 'download',
  copyImage: 'copy', copyImageLocation: 'copy', saveMediaAs: 'download', copyVideoLocation: 'copy', copyAudioLocation: 'copy',
  loop: 'reload', showAllControls: 'sliders', pictureInPicture: 'media', mute: 'mute', unmute: 'volume', webCapture: 'camera',
  readAloud: 'volume', translate: 'globe', search: 'search', custom: 'external', other: null,
};
function pageEntries(items, depth = 0) {
  const out = [];
  for (const it of items) {
    if (it.kind === 'separator') {
      if (out.length && !out[out.length - 1].classList.contains('sep')) out.push(sep());
      continue;
    }
    if (it.kind === 'submenu') {
      const kids = h('div', { class: 'pm-sub', hidden: true }, ...pageEntries(it.children || [], depth + 1));
      const head = h('button', { class: 'item pm-subhead' }, icon(PAGE_ICONS[it.name] || 'more'), h('span', { class: 'label', text: it.label }), icon('chevron-right', { class: 'pm-chev' }));
      head.addEventListener('click', () => {
        kids.hidden = !kids.hidden;
        head.classList.toggle('open', !kids.hidden);
        reportSize();
      });
      out.push(head, kids);
      continue;
    }
    const lead = it.kind === 'check' || it.kind === 'radio' ? (it.checked ? icon('check') : h('span', { style: { width: '16px' } })) : PAGE_ICONS[it.name] ? icon(PAGE_ICONS[it.name]) : h('span', { style: { width: '16px' } });
    const short = (k) => ({ 'left arrow': '←', 'right arrow': '→', 'up arrow': '↑', 'down arrow': '↓', 'стрелка влево': '←', 'стрелка вправо': '→', 'стрелка вверх': '↑', 'стрелка вниз': '↓' })[k.trim().toLowerCase()] || k.trim();
    const keys = it.shortcut ? h('span', { class: 'kbd' }, ...it.shortcut.split('+').filter(Boolean).map((k) => h('kbd', { text: short(k) }))) : null;
    const el = h('button', { class: `item${it.enabled ? '' : ' disabled'}`, disabled: !it.enabled }, lead, h('span', { class: 'label', text: it.label }), keys);
    if (it.enabled) el.addEventListener('click', () => rhrome.send('page_menu_select', { id: it.id }));
    out.push(el);
  }
  while (out.length && out[out.length - 1].classList.contains('sep')) out.pop();
  return out;
}
function renderPageMenu(d) {
  return h('div', { class: 'menu page-menu' }, ...pageEntries(d.items || []));
}

// ── Bookmarks bar item menu ──────────────────────────────────
function renderBookmarkMenu(d) {
  const open = (disposition) => rhrome.send('open_url', { url: d.url, disposition });
  const remove = () => rhrome.request('bookmark_delete', { id: d.id }).catch(() => {});
  if (d.folder) {
    return h('div', { class: 'menu', style: { width: '240px' } },
      item('bookmark', 'Open bookmarks', () => rhrome.send('open_url', { url: 'rhrome://bookmarks/', disposition: 'new_tab' })),
      sep(),
      item('trash', 'Delete folder', remove, { danger: true }));
  }
  return h('div', { class: 'menu' },
    item('external', 'Open in new tab', () => open('background')),
    item('window', 'Open in new window', () => open('new_window')),
    d.private ? null : item('private', 'Open in private window', () => open('private_window')),
    sep(),
    item('copy', 'Copy link', () => navigator.clipboard.writeText(d.url).catch(() => {})),
    item('edit', 'Edit in bookmarks…', () => rhrome.send('open_url', { url: 'rhrome://bookmarks/', disposition: 'new_tab' })),
    sep(),
    item('trash', 'Delete', remove, { danger: true }));
}

// ── Bookmarks bar folder: drop-down list like Chrome's ───────
// A subfolder opens in a list beside this one when the pointer rests on it (or on a click), like a
// menu's submenu; the browser shows each list in its own popup. A long folder scrolls.
function renderBookmarkFolder(d) {
  const level = d.sub || 0;
  const box = h('div', { class: 'menu bm-folder' });
  const maxHeight = Math.max(240, (screen.availHeight || 800) - 180);
  const openUrl = (url, e) => {
    const disposition = e && (e.ctrlKey || e.button === 1) ? 'background' : e && e.shiftKey ? 'new_window' : 'current';
    rhrome.send('open_url', { url, disposition });
    close();
  };
  const items = d.items || d.children || [];
  const list = h('div', { class: 'bmf-list', style: { maxHeight: `${maxHeight}px` } });
  let openRow = null; // the folder row whose list is open beside this one
  let timer = 0;
  // Ask for a list beside this one: the rectangle is this list's edge and the row's height.
  const send = (folder, row) => {
    clearTimeout(timer);
    openRow?.classList.remove('sel');
    openRow = folder === null ? null : row;
    openRow?.classList.add('sel');
    const m = box.getBoundingClientRect();
    const r = (row || box).getBoundingClientRect();
    rhrome.send('bookmark_sub', { level, folder, x: m.left, y: r.top - 6, width: m.width, height: r.height });
  };
  const later = (fn) => {
    clearTimeout(timer);
    timer = setTimeout(fn, 260);
  };
  for (const b of items) {
    const title = (b.title || '').trim();
    if (b.kind === 'folder') {
      // "All bookmarks" lists the two built-in folders, named by Rhrome (ids 1 and 2), not by the user.
      const shown = b.id === 1 ? i18n.tr('Bookmarks bar') : b.id === 2 ? i18n.tr('Other bookmarks') : title || i18n.tr('Folder');
      const el = h('button', { class: 'item' }, icon('folder'), h('span', { class: 'label', translate: 'no', text: shown }), icon('chevron-right', { class: 'bmf-chev' }));
      el.addEventListener('click', () => send(b.id, el));
      el.addEventListener('mouseenter', () => {
        if (openRow !== el) later(() => send(b.id, el));
        else clearTimeout(timer);
      });
      list.append(el);
    } else {
      const lead = b.icon ? h('img', { class: 'bmf-fav', src: b.icon, alt: '' }) : icon('bookmark');
      const el = h('button', { class: 'item', title: title && title !== b.url ? `${title}\n${b.url}` : b.url }, lead, h('span', { class: 'label', translate: 'no', text: title || b.url }));
      el.addEventListener('click', (e) => openUrl(b.url, e));
      el.addEventListener('auxclick', (e) => {
        if (e.button === 1) openUrl(b.url, e);
      });
      // Resting on an ordinary bookmark closes the list that was open beside this one.
      el.addEventListener('mouseenter', () => {
        if (openRow) later(() => send(null, null));
        else clearTimeout(timer);
      });
      list.append(el);
    }
  }
  if (!items.length) list.append(h('div', { class: 'bmf-empty', text: '(empty)' }));
  const rows = [list];
  const urls = items.filter((b) => b.kind !== 'folder' && b.url).map((b) => b.url);
  // The overflow list is the bar's own tail, not a folder: no "Open all" at its top level.
  if (urls.length > 1 && !(d.overflow && level === 0)) {
    const all = item('external', `Open all (${urls.length})`, () => urls.forEach((url) => rhrome.send('open_url', { url, disposition: 'background' })));
    all.addEventListener('mouseenter', () => {
      if (openRow) later(() => send(null, null));
    });
    rows.push(sep(), all);
  }
  box.append(...rows);
  return box;
}

// ── Extensions (Chrome's puzzle menu) ─────────────────────────
function renderExtensions(d) {
  const items = (d.items || []).map((x) => ({ ...x }));
  const box = h('div', { class: 'menu ext-menu' });
  const draw = (measure) => {
    const rows = [h('div', { class: 'ext-head', text: 'Extensions' })];
    if (!d.enabled) {
      rows.push(h('div', { class: 'ext-empty', text: 'Extensions are turned off in Settings → System.' }));
    } else if (!items.length) {
      rows.push(h('div', { class: 'ext-empty', text: 'No extensions installed' }),
        item('external', 'Find extensions in the Chrome Web Store', () => rhrome.send('open_url', { url: 'https://chromewebstore.google.com/', disposition: 'new_tab' })));
    }
    for (const e of items) {
      const lead = e.icon ? h('img', { class: 'ext-ic', src: e.icon, alt: '' }) : h('span', { class: 'ext-ic ext-letter', text: (e.name || '?').charAt(0).toUpperCase() });
      const main = h('button', { class: 'item ext-open', title: e.popup ? e.name : `${e.name} — Options` }, lead, h('span', { class: 'label', translate: 'no', text: e.name }));
      main.addEventListener('click', () => {
        rhrome.send('extension_popup', { id: e.id });
      });
      const pin = h('button', { class: `mini ext-pinbtn${e.pinned ? ' on' : ''}`, title: e.pinned ? 'Unpin from toolbar' : 'Pin to toolbar' }, icon('pin'));
      pin.addEventListener('click', () => {
        e.pinned = !e.pinned;
        rhrome.send('extension_pin', { id: e.id, pinned: e.pinned });
        draw(false);
      });
      rows.push(h('div', { class: 'ext-row' }, main, pin));
    }
    rows.push(sep(), item('settings', 'Manage extensions', () => rhrome.send('open_url', { url: 'rhrome://scripts/', disposition: 'new_tab' })));
    box.replaceChildren(...rows);
    if (measure) reportSize();
  };
  draw(false);
  return box;
}

// ── Downloads ────────────────────────────────────────────────
function downloadStatus(d) {
  switch (d.state) {
    case 'in_progress': {
      const parts = [d.total > 0 ? `${formatBytes(d.received)} of ${formatBytes(d.total)}` : formatBytes(d.received)];
      if (d.speed > 0) parts.push(`${formatBytes(d.speed)}/s`);
      if (d.eta > 0) parts.push(`${formatDuration(d.eta)} left`);
      return parts.join(' · ');
    }
    case 'paused':
      return `Paused · ${formatBytes(d.received)}${d.total > 0 ? ` of ${formatBytes(d.total)}` : ''}`;
    case 'completed':
      return d.exists ? `${formatBytes(d.total > 0 ? d.total : d.received)} · ${hostOf(d.url)}` : 'File moved or deleted';
    case 'cancelled':
      return 'Cancelled';
    case 'interrupted':
      return 'Interrupted when Rhrome closed';
    default:
      return 'Failed';
  }
}

function downloadRow(d, compact) {
  const act = (name, title, action) => {
    const b = h('button', { class: 'mini', title }, icon(name));
    b.addEventListener('click', (e) => {
      e.stopPropagation();
      rhrome.send('download_action', { id: d.id, action });
    });
    return b;
  };
  const acts = h('div', { class: 'acts' });
  if (d.state === 'in_progress' && d.live) acts.append(act('pause', 'Pause', 'pause'), act('close', 'Cancel', 'cancel'));
  else if (d.state === 'paused' && d.live) acts.append(act('play', 'Resume', 'resume'), act('close', 'Cancel', 'cancel'));
  else if (d.state === 'completed' && d.exists) acts.append(...(d.viewable ? [act('window', 'Open in Windows app', 'open_system')] : []), act('more', 'Open with…', 'open_with'), act('folder', 'Show in folder', 'show'));
  else if (d.state !== 'in_progress') acts.append(act('reload', 'Retry', 'retry'));
  const failed = ['failed', 'cancelled', 'interrupted'].includes(d.state);
  const name = h('div', { class: `name${d.state === 'completed' && d.exists ? ' done' : ''}`, text: d.file || d.url, title: d.path });
  if (d.state === 'completed' && d.exists) name.addEventListener('click', () => rhrome.send('download_action', { id: d.id, action: 'open' }));
  const meta = h('div', { class: 'meta' }, name);
  if (d.state === 'in_progress' || d.state === 'paused') {
    const pct = d.total > 0 ? (100 * d.received) / d.total : 0;
    meta.append(h('div', { class: `bar${d.total > 0 ? '' : ' indeterminate'}` }, h('div', { style: { width: `${pct}%` } })));
  }
  meta.append(h('div', { class: `status${failed ? ' err' : ''}`, text: downloadStatus(d) }));
  const row = h('div', { class: `dl${d.state === 'completed' && d.exists ? ' openable' : ''}`, title: d.state === 'completed' && d.exists ? 'Open' : '' }, fileBadge(d.file || d.url), meta, acts);
  if (d.state === 'completed' && d.exists) row.addEventListener('click', () => rhrome.send('download_action', { id: d.id, action: 'open' }));
  return row;
}

function renderDownloads(items) {
  const list = (items || []).slice(0, 7);
  const folder = h('button', { class: 'icon-btn', title: 'Open downloads folder' }, icon('folder'));
  folder.addEventListener('click', () => {
    rhrome.send('downloads_open_folder');
    close();
  });
  const active = (items || []).filter((d) => d.state === 'in_progress').length;
  const panel = h('div', { class: 'panel dl-panel' }, h('h2', null, h('span', { class: 'grow', text: 'Downloads' }), active ? h('span', { class: 'pill', text: `${active} active` }) : null, folder));
  if (!list.length) panel.append(h('div', { class: 'empty' }, icon('download', { size: 22 }), h('div', { text: 'Nothing downloaded yet.' })));
  for (const d of list) panel.append(downloadRow(d, true));
  const all = h('button', { class: 'link', text: 'All downloads' });
  all.addEventListener('click', () => open('rhrome://downloads/'));
  panel.append(h('div', { class: 'footer' }, all));
  return panel;
}

// ── Music and video ──────────────────────────────────────────
function fmtTime(s) {
  s = Math.max(0, Math.floor(s || 0));
  const m = Math.floor(s / 60);
  const h = Math.floor(m / 60);
  const ss = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m % 60).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
}
function mediaCard(m, big) {
  const send = (action, value) => rhrome.send('media_control', { tab: m.tab, action, value });
  const art = m.artwork
    ? h('div', { class: 'mh-art', style: { backgroundImage: `url("${m.artwork.replace(/"/g, '%22')}")` } })
    : h('div', { class: 'mh-art none' }, icon(m.video ? 'media' : 'music', { size: 22 }));
  const title = m.title || m.page_title || m.site;
  const sub = [m.artist, m.album].filter(Boolean).join(' — ') || m.site;
  const btn = (ic, label, action, cls = '') => {
    const b = h('button', { class: `mh-btn ${cls}`, title: label }, icon(ic, { size: cls.includes('main') ? 18 : 15 }));
    b.addEventListener('click', (e) => {
      e.stopPropagation();
      send(action);
    });
    return b;
  };
  const vol = h('input', { type: 'range', min: '0', max: '100', value: String(Math.round((m.muted ? 0 : m.volume) * 100)), class: 'mh-vol', title: 'Volume (remembered for this site)' });
  vol.addEventListener('input', () => send('volume', Number(vol.value) / 100));
  const go = h('button', { class: 'mh-link', title: 'Go to tab' }, h('span', { translate: 'no', text: m.site }), icon('chevron-right', { size: 12 }));
  go.addEventListener('click', () => {
    send('focus');
    close();
  });
  const progress = m.duration > 0 ? h('div', { class: 'mh-progress' }, h('div', { style: { width: `${Math.min(100, (100 * m.position) / m.duration)}%` } })) : null;
  const time = m.duration > 0 ? h('span', { class: 'mh-time', text: `${fmtTime(m.position)} / ${fmtTime(m.duration)}` }) : null;
  return h('div', { class: `mh-card${m.playing ? ' playing' : ''}${big ? ' big' : ''}` },
    art,
    h('div', { class: 'mh-meta' },
      h('div', { class: 'mh-title', translate: 'no', text: title, title }),
      h('div', { class: 'mh-sub', translate: 'no', text: sub }),
      progress,
      h('div', { class: 'mh-row' },
        btn('skip-back', 'Previous track', 'prev'),
        btn(m.playing ? 'pause' : 'play', m.playing ? 'Pause' : 'Play', 'toggle', 'main'),
        btn('skip-forward', 'Next track', 'next'),
        h('span', { class: 'mh-vol-wrap' }, icon(m.muted || m.volume === 0 ? 'mute' : 'volume', { size: 14 }), vol),
      ),
      h('div', { class: 'mh-foot' }, go, time)));
}
function renderMedia(d) {
  const items = d.items || [];
  const panel = h('div', { class: 'panel mh-panel' }, h('h2', null, icon('music', { size: 18 }), h('span', { class: 'grow', text: 'Music and video' })));
  if (!items.length) panel.append(h('div', { class: 'empty' }, icon('music', { size: 22 }), h('div', { text: 'Nothing is playing.' })));
  items.slice(0, 6).forEach((m, i) => panel.append(mediaCard(m, i === 0)));
  const settings = h('button', { class: 'link', text: 'Media settings' });
  settings.addEventListener('click', () => open('rhrome://settings/#media'));
  panel.append(h('div', { class: 'footer' }, settings));
  return panel;
}

// ── Shield ───────────────────────────────────────────────────
function renderShield(d) {
  const toggle = h('button', { class: `toggle${d.enabled ? ' on' : ''}`, title: d.enabled ? 'Turn off for this site' : 'Turn on for this site', disabled: !d.global });
  toggle.addEventListener('click', () => {
    rhrome.send('shield_toggle_site', { enabled: !d.enabled });
    close();
  });
  const level = { off: 'Off', basic: 'Basic', balanced: 'Balanced', strict: 'Strict' }[d.tracking_prevention] || d.tracking_prevention;
  const panel = h(
    'div',
    { class: 'panel' },
    h('h2', null, icon(d.enabled ? 'shield-check' : 'shield-off', { size: 20 }), h('span', { class: 'grow', text: d.host || 'Rhrome Shield' }), toggle),
    d.global
      ? h('div', { class: 'big' }, h('b', { text: String(d.blocked || 0) }), h('span', { class: 'muted', text: d.enabled ? 'ads and trackers blocked on this page' : 'Shield is off for this site' }))
      : h('div', { class: 'big' }, h('span', { class: 'muted', text: 'Content blocking is turned off in Settings.' })),
    h('div', { class: 'rows' }, h('div', { class: 'row' }, h('span', { class: 'k', text: 'Tracking prevention (engine)' }), h('span', { class: 'v', text: level })), ...(d.top || []).slice(0, 4).map(([host, n]) => h('div', { class: 'row' }, h('span', { class: 'k', text: host }), h('span', { class: 'v', text: String(n) })))),
  );
  if (/^https?:/.test(d.url || '')) panel.append(fingerprintReport(d));
  const dash = h('button', { class: 'link', text: 'Shield dashboard' });
  dash.addEventListener('click', () => open('rhrome://shield/'));
  panel.append(h('div', { class: 'footer' }, dash));
  return panel;
}

// Which scripts on this page read APIs that can fingerprint the browser (canvas, WebGL…).
const FP_API_NAMES = { canvas: 'Canvas', webgl: 'WebGL', audio: 'Audio', fonts: 'Fonts', screen: 'Screen', hardware: 'Hardware info', devices: 'Cameras and mics', voices: 'Voices', ua: 'Browser version' };
function fingerprintReport(d) {
  const list = d.fp || [];
  const level = d.fp_level || 'off';
  const levelName = d.fp_excepted ? 'Off for this site' : { standard: 'Standard', strict: 'Strict', off: 'Off' }[level] || level;
  const box = h('div', { class: 'rows fp-rows' },
    h('div', { class: 'row' }, h('span', { class: 'k' }, icon('eye', { size: 14 }), h('span', { style: { marginLeft: '6px' }, text: 'Fingerprinting defence' })), h('span', { class: 'v', text: levelName })));
  if (level === 'off') return box;
  if (!list.length) {
    box.append(h('div', { class: 'fp-none muted', text: 'No script on this page has read fingerprintable details yet.' }));
    return box;
  }
  const likely = list.filter((x) => x.likely).length;
  box.append(h('div', { class: 'fp-sum muted', text: likely ? `${list.length} scripts read device details · ${likely} look like fingerprinting` : `${list.length} scripts read device details` }));
  const items = h('div', { class: 'fp-list' });
  const item = (x) => {
    let name = 'This page (inline code)';
    let where = '';
    try {
      if (x.script) {
        const u = new URL(x.script);
        name = u.pathname.split('/').filter(Boolean).pop() || u.hostname;
        where = u.hostname;
      }
    } catch {}
    return h('div', { class: `fp-item${x.likely ? ' likely' : ''}`, title: x.script || '' },
      h('div', { class: 'fp-name' }, h('b', { translate: x.script ? 'no' : null, text: name }), where ? h('span', { class: 'muted', translate: 'no', text: where }) : null, x.likely ? h('i', { class: 'fp-flag', text: 'Fingerprinting' }) : null),
      h('div', { class: 'fp-apis' }, ...x.apis.map((a) => h('span', { class: 'fp-api', text: FP_API_NAMES[a] || a }))));
  };
  const draw = (all) => {
    items.replaceChildren(...(all ? list : list.slice(0, 3)).map(item));
    if (!all && list.length > 3) {
      const more = h('button', { class: 'link fp-more', text: `Show all ${list.length}` });
      more.addEventListener('click', () => {
        draw(true);
        reportSize();
      });
      items.append(more);
    }
  };
  draw(false);
  box.append(items);
  return box;
}

// ── Site info ────────────────────────────────────────────────
const PERM_ICONS = { camera: 'camera', microphone: 'mic', geolocation: 'location', notifications: 'bell', clipboard_read: 'clipboard' };
function renderSiteInfo(d) {
  const panel = h(
    'div',
    { class: 'panel' },
    h('h2', null, icon(d.secure ? 'lock' : 'warning', { size: 18 }), h('span', { class: 'grow', text: d.host || d.url })),
    h('div', { class: 'muted', style: { margin: '0 4px 10px' }, text: d.private ? 'Private window: nothing from this site is kept after you close it.' : d.secure ? 'Connection is secure. Information you send to this site is encrypted.' : 'Connection is not secure. Do not enter passwords or payment details here.' }),
  );
  if (d.permissions?.length) {
    const rows = h('div', { class: 'rows' });
    for (const p of d.permissions) {
      const reset = h('button', { class: 'link', text: 'Reset' });
      reset.addEventListener('click', () => {
        rhrome.request('permission_set', { origin: d.origin, kind: p.kind, state: 'reset' }).then(() => reset.closest('.row').remove());
      });
      rows.append(h('div', { class: 'row' }, h('span', { class: 'k' }, icon(PERM_ICONS[p.kind] || 'key', { size: 14 }), ` ${p.kind.replace(/_/g, ' ')}: ${p.state}`), reset));
    }
    panel.append(rows);
  }
  if (!d.private && /^https?:/.test(d.url || '')) panel.append(siteCookies());
  const settings = h('button', { class: 'link', text: 'Site settings' });
  settings.addEventListener('click', () => open(d.host && /^https?:/.test(d.url || '') ? `rhrome://site/?host=${encodeURIComponent(d.host)}` : 'rhrome://settings/#privacy'));
  panel.append(h('div', { class: 'footer' }, settings));
  return panel;
}

// Cookies the site can read, with one button that signs you out of it (cookies + storage).
function siteCookies() {
  const label = h('span', { class: 'k' }, icon('cookie', { size: 14 }), h('span', { style: { marginLeft: '6px' }, text: 'Cookies…' }));
  const list = h('div', { class: 'cookie-list muted' });
  const clear = h('button', { class: 'link', text: 'Clear site data' });
  clear.disabled = true;
  const box = h('div', { class: 'rows' }, h('div', { class: 'row' }, label, clear), list);
  let open = false;
  label.style.cursor = 'pointer';
  label.addEventListener('click', () => {
    open = !open;
    list.style.display = open ? 'block' : 'none';
    reportSize();
  });
  list.style.display = 'none';
  rhrome.request('site_cookies', {}).then((r) => {
    const cookies = r?.cookies || [];
    label.lastChild.textContent = cookies.length === 1 ? '1 cookie' : `${cookies.length} cookies`;
    clear.disabled = false;
    list.replaceChildren(...cookies.slice(0, 40).map((c) => h('div', { translate: 'no', text: `${c.name} · ${c.domain}${c.session ? ' · session' : ''}` })));
    reportSize();
  });
  clear.addEventListener('click', () => {
    clear.disabled = true;
    rhrome.request('site_data_clear', {}).then(() => close());
  });
  return box;
}

// Split view entries of the tab menu.
function splitItems(d) {
  const id = d.id;
  const inSplit = Array.isArray(d.split) && d.split.includes(id);
  if (inSplit) {
    return [
      item('swap', 'Swap sides', () => rhrome.send('split_swap')),
      item('close', 'Close split view', () => rhrome.send('split_close')),
    ];
  }
  if (d.active) return [item('split', 'Split with a new tab', () => rhrome.send('split_open', { tab: id }))];
  return [item('split', 'Open in split view', () => rhrome.send('split_open', { tab: id }))];
}

// "Move to space" entries of the tab menu.
const spaceLabel = (s) => s.name || (s.id === 0 ? i18n.tr('Main') : i18n.tr(`Space ${s.id + 1}`));
function spaceItems(d) {
  const others = (d.spaces || []).filter((s) => s.id !== d.space);
  return [
    ...others.slice(0, 6).map((s) => item(s.icon || 'home', i18n.tr(`Move to ${spaceLabel(s)}`), () => rhrome.send('tab_to_space', { tab: d.id, space: s.id }))),
    item('plus', 'Move to a new space', () => rhrome.send('space_create', { tab: d.id })),
  ];
}

// ── Space menu ───────────────────────────────────────────────
function renderSpaceMenu(d) {
  const spaces = d.spaces || [];
  const cur = spaces.find((s) => s.id === d.active);
  if (!cur) return h('div', { class: 'menu' }, h('div', { class: 'empty', text: 'This space is gone.' }));
  const list = h('div', { class: 'sm-list' }, ...spaces.map((s) => {
    const b = h('button', { class: `item sm-row g-${s.color}${s.id === d.active ? ' on' : ''}` },
      h('span', { class: 'sm-icon' }, icon(s.icon || 'home')),
      h('span', { class: 'label', text: spaceLabel(s) }),
      h('span', { class: 'kbd', text: String(s.count) }));
    b.addEventListener('click', () => {
      if (s.id !== d.active) rhrome.send('space_switch', { id: s.id });
      close();
    });
    return b;
  }));
  const send = (patch) => rhrome.send('space_update', { id: cur.id, ...patch });
  const name = h('input', { type: 'text', value: cur.name || '', placeholder: spaceLabel(cur), maxlength: '30' });
  name.addEventListener('input', () => send({ name: name.value }));
  name.addEventListener('keydown', (e) => e.key === 'Enter' && close());
  const colors = h('div', { class: 'gcolors' }, ...(d.colors || []).map((c) => {
    const b = h('button', { class: `gdot big g-${c}${c === cur.color ? ' on' : ''}`, title: groupColorName(c) });
    b.addEventListener('click', () => {
      for (const x of colors.children) x.classList.toggle('on', x === b);
      for (const x of icons.children) x.className = x.className.replace(/g-\w+/, `g-${c}`);
      send({ color: c });
    });
    return b;
  }));
  const icons = h('div', { class: 'sm-icons' }, ...(d.icons || []).map((n) => {
    const b = h('button', { class: `sm-ico g-${cur.color}${n === cur.icon ? ' on' : ''}`, title: n }, icon(n));
    b.addEventListener('click', () => {
      for (const x of icons.children) x.classList.toggle('on', x === b);
      send({ icon: n });
    });
    return b;
  }));
  const others = spaces.filter((s) => s.id !== cur.id);
  return h('div', { class: 'menu gmenu smenu', style: { width: '280px' } },
    list,
    sep(),
    h('div', { class: 'gm-head' }, name, colors, icons),
    sep(),
    item('plus', 'New space', () => rhrome.send('space_create', {})),
    others.length ? item('trash', i18n.tr(`Delete space (tabs move to ${spaceLabel(others[Math.max(0, spaces.indexOf(cur) - 1)] || others[0])})`), () => rhrome.send('space_delete', { id: cur.id }), { danger: true }) : null);
}

// ── Tab group editor (right-click on a group's chip), laid out like Chrome's ──
function renderGroupMenu(d) {
  const g = d.group;
  if (!g) return h('div', { class: 'menu' }, h('div', { class: 'empty', text: 'This group is gone.' }));
  const name = h('input', { type: 'text', value: g.name || '', placeholder: i18n.tr('Name this group'), maxlength: '40', translate: 'no' });
  const send = (patch) => rhrome.send('group_update', { id: g.id, ...patch });
  name.addEventListener('input', () => send({ name: name.value }));
  name.addEventListener('keydown', (e) => e.key === 'Enter' && close());
  const colors = h('div', { class: 'gcolors' }, ...(d.colors || []).map((c) => {
    const b = h('button', { class: `gdot big g-${c}${c === g.color ? ' on' : ''}`, title: groupColorName(c) });
    b.addEventListener('click', () => {
      for (const x of colors.children) x.classList.toggle('on', x === b);
      send({ color: c });
    });
    return b;
  }));
  setTimeout(() => {
    name.focus();
    name.select();
  }, 30);
  return h('div', { class: 'menu cmenu gmenu' },
    h('div', { class: 'gm-head' }, name, colors),
    sep(),
    citem('plus', 'New tab in group', () => rhrome.send('group_new_tab', { id: g.id })),
    citem('close', 'Close group', () => rhrome.send('group_close', { id: g.id })),
    sep(),
    citem('tabs', 'Ungroup', () => rhrome.send('group_ungroup', { id: g.id })),
    citem('trash', 'Delete group', () => rhrome.send('group_delete', { id: g.id })));
}

// ── "Tab groups" menu (bookmarks bar), like Chrome's ─────────
// Create a group; click a group to go to it (or to bring a closed one back). Its arrow (or a
// right-click) opens the group's own entries in place, like Chrome's submenu: open or close,
// delete, and its tabs.
const groupTitle = (g) => g.name || i18n.tr(g.count === 1 ? '1 tab' : `${g.count} tabs`);
function renderTabGroups(d) {
  const open = d.open || [];
  const closed = d.closed || [];
  const send = (cmd, args) => () => rhrome.send(cmd, args);
  const group = (g, isOpen) => {
    const go = isOpen ? send('group_focus', { id: g.id }) : send('group_reopen', { index: g.index });
    const entries = [
      isOpen ? citem('close', 'Close group', send('group_close', { id: g.id })) : citem('external', 'Open group', go),
      citem('trash', 'Delete group', isOpen ? send('group_delete', { id: g.id }) : send('group_forget', { index: g.index })),
      (g.tabs || []).length ? sep() : null,
      ...(g.tabs || []).map((t) => {
        const el = citem(null, t.title || t.url, isOpen ? send('activate_tab', { id: t.id }) : go);
        el.setAttribute('translate', 'no');
        el.title = t.url;
        return el;
      }),
    ];
    const kids = h('div', { class: 'cm-sub tg-sub', hidden: true }, ...entries);
    const chev = h('span', { class: 'tg-more', role: 'button', title: i18n.tr('More options') }, icon('chevron-right', { class: 'cm-chev' }));
    const row = h('button', { class: 'item ci tg-row', title: groupTitle(g) }, h('span', { class: `gdot g-${g.color}` }), h('span', { class: 'label', translate: 'no', text: groupTitle(g) }), chev);
    const toggle = (e) => {
      e.preventDefault();
      e.stopPropagation();
      kids.hidden = !kids.hidden;
      row.classList.toggle('open', !kids.hidden);
      reportSize();
    };
    row.addEventListener('click', (e) => {
      if (chev.contains(e.target)) return toggle(e);
      go();
      close();
    });
    row.addEventListener('contextmenu', toggle);
    return [row, kids];
  };
  return h('div', { class: 'menu cmenu tgmenu' },
    citem('group-add', 'Create new tab group', send('group_new'), d.keys || ''),
    open.length || closed.length ? sep() : null,
    ...open.flatMap((g) => group(g, true)),
    ...closed.flatMap((g) => group(g, false)));
}

// ── Tab search (Ctrl+Shift+A), like Chrome's ─────────────────
// A search box over the open tabs of every window (most recently used first) and the recently
// closed tabs and groups. Type to filter, ↑/↓ to choose, Enter to switch, × to close.
function renderTabSearch(d) {
  const open = d.open || [];
  const closed = d.closed || [];
  const closedGroups = d.closed_groups || [];
  const input = h('input', { type: 'search', placeholder: i18n.tr('Search tabs'), spellcheck: 'false', autocomplete: 'off' });
  const list = h('div', { class: 'ts-list' });
  const terms = () => input.value.toLowerCase().split(/\s+/).filter(Boolean);
  const matches = (q, ...fields) => q.every((t) => fields.some((f) => (f || '').toLowerCase().includes(t)));
  // The title with the searched words in bold, built as text nodes (no HTML from pages).
  const marked = (text, q) => {
    const out = h('span', { class: 'ts-title', translate: 'no' });
    const lower = text.toLowerCase();
    const hits = [];
    for (const t of q) {
      const i = lower.indexOf(t);
      if (i >= 0) hits.push([i, i + t.length]);
    }
    hits.sort((a, b) => a[0] - b[0]);
    let at = 0;
    for (const [s, e] of hits) {
      if (s < at) continue;
      out.append(text.slice(at, s), h('b', { text: text.slice(s, e) }));
      at = e;
    }
    out.append(text.slice(at));
    return out;
  };
  const lead = (t) => (t.favicon ? h('img', { class: 'ts-fav', src: t.favicon, alt: '' }) : icon('globe', { class: 'ts-fav' }));
  const select = (el) => {
    for (const r of list.querySelectorAll('.ts-row.sel')) r.classList.remove('sel');
    if (el) {
      el.classList.add('sel');
      el.scrollIntoView({ block: 'nearest' });
    }
  };
  const row = (leadEl, title, sub, onClick, onClose) => {
    const el = h('div', { class: 'ts-row', role: 'option' }, leadEl, h('div', { class: 'ts-text' }, title, sub), onClose ? h('button', { class: 'ts-close', title: i18n.tr('Close tab') }, icon('close')) : null);
    el.addEventListener('click', (e) => {
      if (e.target.closest('.ts-close')) {
        e.stopPropagation();
        onClose();
        el.remove();
        reportSize();
        return;
      }
      onClick();
      close();
    });
    el.addEventListener('mousemove', () => select(el));
    return el;
  };
  const draw = () => {
    const q = terms();
    list.replaceChildren();
    const tabs = open.filter((t) => matches(q, t.title, t.url));
    const shut = closed.filter((t) => matches(q, t.title, t.url));
    const groups = closedGroups.filter((g) => matches(q, g.name));
    if (tabs.length) list.append(h('div', { class: 'ts-head', text: i18n.tr('Open tabs') }));
    for (const t of tabs) {
      const sub = h('div', { class: 'ts-sub', translate: 'no' },
        t.group ? h('span', { class: `gdot g-${t.group.color}` }) : null,
        t.group && t.group.name ? h('span', { class: 'ts-group', text: t.group.name }) : null,
        h('span', { text: t.host || t.url }),
        t.active ? h('span', { class: 'ts-now', text: i18n.tr('Current tab') }) : null);
      list.append(row(lead(t), marked(t.title || t.url, q), sub, () => rhrome.send('tab_search_switch', { id: t.id }), () => rhrome.send('tab_search_close', { id: t.id })));
    }
    if (shut.length || groups.length) list.append(h('div', { class: 'ts-head', text: i18n.tr('Recently closed') }));
    for (const g of groups) {
      const name = g.name || i18n.tr(g.count === 1 ? '1 tab' : `${g.count} tabs`);
      list.append(row(h('span', { class: `gdot ts-gdot g-${g.color}` }), marked(name, q), h('div', { class: 'ts-sub', text: i18n.tr('Tab group') }), () => rhrome.send('group_reopen', { index: g.index })));
    }
    for (const t of shut) {
      list.append(row(icon('history', { class: 'ts-fav' }), marked(t.title || t.url, q), h('div', { class: 'ts-sub', translate: 'no', text: t.host || t.url }), () => rhrome.send('reopen_closed_at', { index: t.index })));
    }
    if (!list.childElementCount) list.append(h('div', { class: 'empty', text: i18n.tr('No tabs found') }));
    select(list.querySelector('.ts-row'));
    reportSize();
  };
  input.addEventListener('input', draw);
  input.addEventListener('keydown', (e) => {
    const rows = [...list.querySelectorAll('.ts-row')];
    const cur = rows.findIndex((r) => r.classList.contains('sel'));
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!rows.length) return;
      const next = e.key === 'ArrowDown' ? (cur + 1) % rows.length : (cur - 1 + rows.length) % rows.length;
      select(rows[next]);
    } else if (e.key === 'Enter' && cur >= 0) {
      e.preventDefault();
      rows[cur].click();
    }
  });
  setTimeout(() => input.focus(), 30);
  const panel = h('div', { class: 'menu tsearch' }, h('div', { class: 'ts-box' }, icon('search'), input), list);
  // Draw once the panel is in the page, so sizes and the first selection are right.
  queueMicrotask(draw);
  return panel;
}

// ── Bookmark editor ──────────────────────────────────────────
function renderBookmark(d) {
  const bm = d.bookmark;
  if (!bm) return h('div', { class: 'panel' }, h('div', { class: 'empty', text: 'This page cannot be bookmarked.' }));
  const title = h('input', { value: bm.title });
  const folder = h('select');
  for (const f of d.folders || []) {
    const o = h('option', { value: f.id, text: f.title });
    if (f.id === bm.parent_id) o.selected = true;
    folder.append(o);
  }
  const remove = h('button', { class: 'btn', text: 'Remove' });
  remove.addEventListener('click', () => {
    rhrome.request('bookmark_delete', { id: bm.id }).finally(close);
  });
  const done = h('button', { class: 'btn primary', text: 'Done' });
  const save = async () => {
    await rhrome.request('bookmark_update', { id: bm.id, title: title.value.trim() || bm.title, url: null });
    const parent = Number(folder.value);
    if (parent && parent !== bm.parent_id) await rhrome.request('bookmark_move', { id: bm.id, parent, index: 1e6, remember: true });
    close();
  };
  done.addEventListener('click', save);
  title.addEventListener('keydown', (e) => e.key === 'Enter' && save());
  setTimeout(() => {
    title.focus();
    title.select();
  }, 30);
  return h(
    'div',
    { class: 'panel', style: { width: '320px' } },
    h('h2', null, icon('star-filled', { size: 18 }), h('span', { class: 'grow', text: 'Bookmark added' })),
    h('div', { class: 'field' }, h('label', { text: 'Name' }), title),
    h('div', { class: 'field' }, h('label', { text: 'Folder' }), folder),
    h('div', { class: 'footer' }, remove, done),
  );
}

// ── Omnibox suggestions ──────────────────────────────────────
const SUG_ICONS = {
  suggest: 'search', navigate: 'globe', search: 'search', history: 'history', bookmark: 'star', internal: null, tab: 'tabs', calc: 'sliders', command: 'sparkle' };
// Rhrome's own pages are shown with its logo, like Chrome's pages with Chrome's.
const sugIcon = (kind) => (kind === 'internal' ? h('img', { class: 'sug-logo', src: '/_/logo.svg', alt: '' }) : icon(SUG_ICONS[kind] || 'globe'));
function renderOmnibox(d) {
  const box = h('div', { class: 'omni', style: { width: `${Math.max(320, Math.round(d.width || 560)) - 12}px` } });
  (d.items || []).forEach((s, i) => {
    const hint = s.kind === 'tab' || s.kind === 'calc';
    const row = h('div', { class: `sug k-${s.kind}${i === d.selected ? ' sel' : ''}` }, sugIcon(s.kind), h('span', { class: 't', text: s.title, translate: s.kind === 'internal' || s.kind === 'command' ? null : 'no' }), s.display && s.display !== s.title ? h('span', { class: 'd', text: s.kind === 'calc' ? `${s.display} · Enter to copy` : s.display, translate: hint && s.kind !== 'tab' ? 'no' : null }) : null);
    row.addEventListener('mousedown', (e) => e.preventDefault());
    row.addEventListener('click', () => rhrome.send('omnibox_commit', { index: i }));
    box.append(row);
  });
  return box;
}

// ── Permission prompt ────────────────────────────────────────
function renderPermission(d) {
  const remember = h('input', { type: 'checkbox', checked: !d.private });
  const answer = (allow) => rhrome.send('permission_response', { prompt_id: d.prompt_id, allow, remember: remember.checked });
  const block = h('button', { class: 'btn', text: 'Block' });
  block.addEventListener('click', () => answer(false));
  const allow = h('button', { class: 'btn primary', text: 'Allow' });
  allow.addEventListener('click', () => answer(true));
  return h(
    'div',
    { class: 'perm' },
    h('div', { class: 'q' }, h('div', { class: 'ic' }, icon(PERM_ICONS[d.kind] || 'key', { size: 18 })), h('div', null, h('b', { text: d.host || d.origin }), h('div', { text: ` wants to ${d.description}` }))),
    h('label', { class: 'check' }, remember, d.private ? 'Remember until private windows are closed' : 'Remember this decision'),
    h('div', { class: 'footer' }, block, allow),
  );
}

// ── Passwords ────────────────────────────────────────────────
function siteBadge(host) {
  const s = host || '?';
  let hash = 0;
  for (const c of s) hash = (hash * 31 + c.charCodeAt(0)) | 0;
  const hue = Math.abs(hash) % 360;
  return h('div', { class: 'site-badge', text: s.charAt(0).toUpperCase(), style: { background: `hsl(${hue} 60% 50% / 0.18)`, color: `hsl(${hue} 55% 55%)` } });
}

function renderSavePassword(d) {
  const user = h('input', { type: 'text', value: d.username || '', placeholder: 'Username or email', spellcheck: 'false' });
  const pass = h('input', { type: 'password', value: d.password || '', readonly: true });
  const eye = h('button', { class: 'mini eye', title: 'Show password' }, icon('eye'));
  eye.addEventListener('click', () => {
    const show = pass.type === 'password';
    pass.type = show ? 'text' : 'password';
    eye.replaceChildren(icon(show ? 'eye-off' : 'eye'));
    eye.title = show ? 'Hide password' : 'Show password';
  });
  const respond = (action) => rhrome.send('password_prompt_response', { action, username: user.value });
  const never = h('button', { class: 'link subtle', text: 'Never for this site' });
  never.addEventListener('click', () => respond('never'));
  const later = h('button', { class: 'btn', text: 'Not now' });
  later.addEventListener('click', () => respond('dismiss'));
  const save = h('button', { class: 'btn primary', text: d.update ? 'Update' : 'Save' });
  save.addEventListener('click', () => respond('save'));
  user.addEventListener('keydown', (e) => e.key === 'Enter' && respond('save'));
  const close = h('button', { class: 'mini', title: 'Close' }, icon('close'));
  close.addEventListener('click', () => respond('dismiss'));
  setTimeout(() => save.focus(), 40);
  return h('div', { class: 'pwsave' },
    h('div', { class: 'pw-head' }, siteBadge(d.host),
      h('div', { class: 'pw-title' }, h('div', { class: 'ttl', text: d.update ? 'Update password?' : 'Save password?' }), h('div', { class: 'muted', translate: 'no', text: d.host })),
      close),
    h('label', { class: 'pw-field' }, h('span', { text: 'Username' }), h('div', { class: 'pw-input' }, icon('user'), user)),
    h('label', { class: 'pw-field' }, h('span', { text: 'Password' }), h('div', { class: 'pw-input' }, icon('key'), pass, eye)),
    h('div', { class: 'pw-note' }, icon('lock', { size: 13 }), h('span', { text: 'Encrypted with your Windows account. Only you can read it on this PC.' })),
    h('div', { class: 'pw-actions' }, never, h('div', { class: 'grow' }), later, save),
  );
}

function renderLogins(d) {
  const panel = h('div', { class: 'panel', style: { width: '320px' } },
    h('h2', null, siteBadge(d.host), h('span', { class: 'grow', translate: 'no', text: d.host })));
  for (const l of d.logins || []) {
    const row = h('button', { class: 'item acct' }, icon('user'), h('span', { class: 'label', translate: 'no', text: l.username || '(no username)' }), h('span', { class: 'kbd', text: 'Fill' }));
    row.addEventListener('click', () => rhrome.request('password_fill', { id: l.id }).catch(() => {}));
    panel.append(row);
  }
  const manage = h('button', { class: 'link', text: 'Manage passwords' });
  manage.addEventListener('click', () => open('rhrome://passwords/'));
  panel.append(h('div', { class: 'footer' }, manage));
  return panel;
}

// ── Confirmation (closing many tabs) ─────────────────────────
function renderConfirm(d) {
  const skip = h('input', { type: 'checkbox' });
  const cancel = h('button', { class: 'btn', text: d.cancel || 'Cancel' });
  cancel.addEventListener('click', () => rhrome.send('confirm_response', { accepted: false }));
  const ok = h('button', { class: d.primary ? 'btn primary' : 'btn danger', text: d.confirm || 'OK' });
  ok.addEventListener('click', () => rhrome.send('confirm_response', { accepted: true, dont_ask_again: skip.checked }));
  setTimeout(() => ok.focus(), 30);
  return h(
    'div',
    { class: 'confirm' },
    h('div', { class: 'q' }, h('div', { class: 'ic' }, icon(d.icon || 'tabs', { size: 20 })), h('div', null, h('div', { class: 'ct', text: d.title }), h('div', { class: 'muted', text: d.message }))),
    d.can_skip ? h('label', { class: 'check' }, skip, d.skip_label || "Don't ask again") : null,
    h('div', { class: 'footer' }, cancel, ok),
  );
}

const RENDERERS = {
  confirm: renderConfirm,
  save_password: renderSavePassword,
  logins: renderLogins,
  menu: renderMenu,
  tab_menu: renderTabMenu,
  group_menu: renderGroupMenu,
  tab_groups: renderTabGroups,
  tab_search: renderTabSearch,
  space_menu: renderSpaceMenu,
  page_menu: renderPageMenu,
  bookmark_menu: renderBookmarkMenu,
  bookmark_folder: renderBookmarkFolder,
  bookmark_overflow: renderBookmarkFolder,
  extensions: renderExtensions,
  downloads: renderDownloads,
  media: renderMedia,
  shield: renderShield,
  site_info: renderSiteInfo,
  bookmark: renderBookmark,
  omnibox: renderOmnibox,
  permission: renderPermission,
};

rhrome.on('flyout', (m) => {
  if (m.data === null || m.data === undefined) {
    if (m.kind !== 'omnibox' && m.kind !== 'menu' && m.kind !== 'tab_menu') {
      // Panels without data still render (e.g. empty downloads list).
    } else {
      kind = null;
      root.replaceChildren();
      return;
    }
  }
  // Suggestions update on every key press: only a panel that opens anew plays the opening
  // animation, an update of the one on screen just swaps its contents.
  const update = m.kind === 'omnibox' && kind === 'omnibox' && root.childElementCount > 0;
  kind = m.kind;
  data = m.data;
  const render = RENDERERS[kind];
  if (!render) return;
  if (update) {
    root.style.animation = 'none';
  } else {
    root.style.animation = 'none';
    void root.offsetWidth;
    root.style.animation = '';
  }
  root.replaceChildren(render(data || {}));
  reportSize();
});

rhrome.on('media', (m) => {
  if (kind !== 'media') return;
  // Keep a slider being dragged: only redraw when the pointer is not on one.
  if (document.querySelector('.mh-vol:active')) return;
  root.replaceChildren(renderMedia({ items: m.items }));
  reportSize();
});

rhrome.on('downloads', (m) => {
  if (kind === 'downloads') {
    root.replaceChildren(renderDownloads(m.items));
    reportSize();
  }
});

rhrome.on('settings', (m) => theme.apply(m.settings));

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    e.preventDefault();
    if (kind === 'permission' && data) rhrome.send('permission_response', { prompt_id: data.prompt_id, allow: false, remember: false });
    else close();
  }
});
document.addEventListener('contextmenu', (e) => {
  if (!(e.target instanceof HTMLInputElement)) e.preventDefault();
});

rhrome.request('ready').then((info) => theme.apply(info.settings, { private: info.private }));
