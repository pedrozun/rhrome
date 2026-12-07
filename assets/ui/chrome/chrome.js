// Browser chrome: tab strip, toolbar, omnibox and bookmarks bar.
'use strict';

const $ = (id) => document.getElementById(id);
const els = {
  app: $('app'),
  tabs: $('tabs'),
  address: $('address'),
  omnibox: $('omnibox'),
  site: $('site'),
  star: $('star'),
  shield: $('shield-btn'),
  shieldCount: $('shield-count'),
  extPins: $('ext-pins'),
  extBtn: $('ext-btn'),
  progress: $('progress'),
  downloads: $('downloads'),
  ring: document.querySelector('#dl-ring circle'),
  bookmarks: $('bookmarks'),
  toolbar: $('toolbar'),
  toast: $('toast'),
};

// The same document renders two surfaces: the top chrome and, for vertical tabs, the
// sidebar (loaded as rhrome://chrome/?sidebar).
const SIDEBAR = new URLSearchParams(location.search).has('sidebar');
const VERTICAL = SIDEBAR;
let sideLayout = false; // top chrome: tabs are shown in the sidebar instead

let state = null;
let settings = null;
const favicons = new Map();
const tabEls = new Map();

if (SIDEBAR) {
  document.body.classList.add('sidebar-surface');
  const newTab = h('button', { class: 'vt-new', title: 'New tab (Ctrl+T)' }, h('span', { class: 'vt-plus' }, icon('plus')), h('span', { class: 'vt-label', text: 'New tab' }));
  newTab.addEventListener('click', () => rhrome.send('new_tab'));
  const collapse = h('button', { class: 'vt-collapse', title: 'Collapse sidebar' }, icon('chevron-right'));
  collapse.addEventListener('click', () => rhrome.send('sidebar_toggle'));
  // Tabs and the "New tab" button scroll together, so the button always sits under the last tab.
  els.pinZone = h('div', { class: 'vt-pin-zone', hidden: true }, icon('pin'), h('span', { text: 'Drop here to pin' }));
  const list = h('div', { id: 'vt-list' }, els.pinZone, els.tabs, newTab);
  list.addEventListener('dblclick', (e) => {
    if (e.target === list || e.target === els.tabs) rhrome.send('new_tab');
  });
  // Drag the right edge to resize; double-click resets the width.
  const grip = h('div', { class: 'vt-grip', title: 'Drag to resize' });
  grip.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || document.body.classList.contains('collapsed')) return;
    e.preventDefault();
    grip.setPointerCapture(e.pointerId);
    grip.classList.add('active');
    // Screen coordinates stay valid while the view itself changes size.
    const startX = e.screenX;
    const startW = window.innerWidth;
    let pending = 0;
    let last = startW;
    const move = (ev) => {
      last = Math.max(160, Math.min(520, startW + (ev.screenX - startX) / (window.devicePixelRatio || 1) * (window.devicePixelRatio || 1)));
      if (pending) return;
      pending = requestAnimationFrame(() => {
        pending = 0;
        rhrome.send('sidebar_resize', { width: last, commit: false });
      });
    };
    const up = () => {
      grip.removeEventListener('pointermove', move);
      grip.removeEventListener('pointerup', up);
      grip.removeEventListener('pointercancel', up);
      grip.classList.remove('active');
      rhrome.send('sidebar_resize', { width: last, commit: true });
    };
    grip.addEventListener('pointermove', move);
    grip.addEventListener('pointerup', up);
    grip.addEventListener('pointercancel', up);
  });
  grip.addEventListener('dblclick', () => rhrome.send('sidebar_resize', { width: 252, commit: true }));
  const count = h('span', { class: 'vt-count' });
  els.spaces = h('div', { class: 'vt-spaces' });
  // The top-chrome parts stay in the DOM (listeners below expect them) but are hidden by CSS.
  els.app.append(h('div', { id: 'vt' }, list, h('div', { class: 'vt-foot' }, h('div', { class: 'vt-foot-row' }, count, collapse), els.spaces)), grip);
}

els.space = h('div', { id: 'space', hidden: true });
// (In the sidebar the tab list has moved into the sidebar, which has its own switcher.)
if (!SIDEBAR) document.getElementById('tabstrip').insertBefore(els.space, els.tabs);

// ── Static buttons ───────────────────────────────────────────
$('new-tab').append(icon('plus'));
$('tab-search').append(icon('chevron-down'));
$('back').append(icon('back'));
$('forward').append(icon('forward'));
$('reload').append(icon('reload'));
$('home').append(icon('home'));
els.star.append(icon('star'));
els.shield.prepend(icon('shield'));
els.extBtn.append(icon('puzzle'));
els.extBtn.addEventListener('click', () => flyout('extensions', els.extBtn));
els.downloads.append(icon('download'));
$('menu').append(icon('menu'));
$('cap-min').append(icon('minimize'));
$('cap-max').append(icon('maximize'));
$('cap-close').append(icon('close'));

const rect = (el) => {
  const r = el.getBoundingClientRect();
  return { x: r.left, y: r.top, width: r.width, height: r.height };
};
const flyout = (kind, el, extra = {}) => rhrome.send('show_flyout', { kind, anchor: rect(el), ...extra });

$('new-tab').addEventListener('click', () => rhrome.send('new_tab'));
$('back').addEventListener('click', () => rhrome.send('back'));
$('forward').addEventListener('click', () => rhrome.send('forward'));
$('reload').addEventListener('click', (e) => {
  if (state?.nav?.loading) rhrome.send('stop');
  else rhrome.send('reload', { bypass_cache: e.shiftKey || e.ctrlKey });
});
$('home').addEventListener('click', () => rhrome.send('home'));
$('menu').addEventListener('click', () => flyout('menu', $('menu')));
els.downloads.addEventListener('click', () => flyout('downloads', els.downloads));
const mediaBtn = document.getElementById('media-btn');
if (mediaBtn) {
  mediaBtn.prepend(icon('music'));
  mediaBtn.addEventListener('click', () => flyout('media', mediaBtn));
}
els.shield.addEventListener('click', () => flyout('shield', els.shield));
els.site.addEventListener('click', () => flyout('site_info', els.site));
const pwBtn = $('pw-btn');
pwBtn.append(icon('key'));
pwBtn.addEventListener('click', () => flyout('logins', pwBtn));
const extInstall = $('ext-install');
extInstall.append(icon('puzzle'), h('span', { text: 'Add to Rhrome' }));
extInstall.addEventListener('click', () => {
  extInstall.disabled = true;
  toast('Installing extension…');
  rhrome
    .request('extension_install_from_store', { url: state?.nav?.url || '' })
    .then((r) => toast(`${r.name} added to Rhrome`))
    .catch((e) => toast(e.message))
    .finally(() => (extInstall.disabled = false));
});
els.star.addEventListener('click', () => {
  if (!state?.nav?.bookmarked) rhrome.send('toggle_bookmark');
  flyout('bookmark', els.star);
});
$('cap-min').addEventListener('click', () => rhrome.send('window', { action: 'minimize' }));
$('cap-max').addEventListener('click', () => rhrome.send('window', { action: 'maximize' }));
$('cap-close').addEventListener('click', () => rhrome.send('window', { action: 'close' }));
document.querySelector('.drag-fill').addEventListener('dblclick', () => rhrome.send('new_tab'));
els.tabs.addEventListener('dblclick', (e) => {
  if (e.target === els.tabs) rhrome.send('new_tab');
});

// ── Metrics: tell the browser how tall the chrome is and where the omnibox sits ──
let lastMetrics = '';
function reportMetrics() {
  if (SIDEBAR) return;
  const m = { height: Math.ceil(els.app.getBoundingClientRect().height), omnibox: rect(els.omnibox) };
  const key = JSON.stringify(m);
  if (key !== lastMetrics) {
    lastMetrics = key;
    rhrome.send('chrome_metrics', m);
  }
}
new ResizeObserver(reportMetrics).observe(els.app);
new ResizeObserver(reportMetrics).observe(els.omnibox);

// ── Toasts ──────────────────────────────────────────────────
let chromeToastTimer = 0;
function toast(message) {
  els.toast.textContent = message;
  els.toast.classList.add('show');
  clearTimeout(chromeToastTimer);
  // Long messages stay up long enough to read.
  chromeToastTimer = setTimeout(() => els.toast.classList.remove('show'), Math.max(2600, String(message).length * 55));
}

// ── Tabs ────────────────────────────────────────────────────
function favNode(t) {
  if (t.loading) return h('div', { class: 'spinner' });
  if (t.crashed) return icon('warning');
  // Rhrome's own pages carry its logo, like Chrome's pages carry Chrome's.
  if (t.internal) return h('img', { src: '/_/logo.svg', alt: '' });
  const data = favicons.get(t.id);
  if (data) return h('img', { src: data, alt: '' });
  const letter = (hostOf(t.url) || t.title || '?').charAt(0).toUpperCase();
  return t.url.startsWith('http') ? h('div', { class: 'letter', text: letter }) : icon('globe');
}

// Tabs are built once and then updated in place. Rebuilding children on every update
// (titles, favicons, loading) would replace the close button between mouse-down and
// mouse-up and lose clicks.
function buildTab(t) {
  const el = h('div', { class: 'tab', role: 'tab', dataset: { id: t.id } });
  const fav = h('div', { class: 'fav' });
  const title = h('div', { class: 'title' });
  const audio = h('button', { class: 'audio' });
  const close = h('button', { class: 'close', title: 'Close tab (Ctrl+W)' }, icon('close'));
  // Tree tabs (sidebar): the arrow folds or unfolds the tabs opened from this one.
  const twisty = h('button', { class: 'twisty', title: 'Fold or unfold' }, icon('chevron-down'));
  twisty.addEventListener('click', (e) => {
    e.stopPropagation();
    rhrome.send('tab_tree_toggle', { id: Number(el.dataset.id) });
  });
  el.append(twisty, fav, title, audio, close);
  el._parts = { fav, title, audio, close, twisty, favKey: '', audioKey: '' };

  for (const b of [audio, close, twisty]) b.addEventListener('pointerdown', (e) => e.stopPropagation());
  audio.addEventListener('click', (e) => {
    e.stopPropagation();
    rhrome.send('mute_tab', { id: Number(el.dataset.id), muted: !el._muted });
  });
  close.addEventListener('click', (e) => {
    e.stopPropagation();
    closeTab(el);
  });
  el.addEventListener('pointerdown', (e) => onTabPointerDown(e, el));
  // Experimental: double-click closes the tab.
  el.addEventListener('dblclick', (e) => {
    if (!settings?.labs?.double_click_closes_tab || e.target.closest('button')) return;
    e.preventDefault();
    closeTab(el);
  });
  el.addEventListener('auxclick', (e) => {
    if (e.button === 1) {
      e.preventDefault();
      closeTab(el);
    }
  });
  el.addEventListener('mousedown', (e) => {
    if (e.button === 1) e.preventDefault();
  });
  el.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    rhrome.send('show_flyout', {
      kind: 'tab_menu',
      anchor: { x: e.clientX, y: e.clientY, width: 1, height: 1 },
      tab_id: Number(el.dataset.id),
    });
  });
  observeTab(el);
  return el;
}

function fillTab(el, t) {
  const p = el._parts;
  const favKey = [t.loading, t.crashed, t.internal, favicons.get(t.id) || '', hostOf(t.url)].join('|');
  if (p.favKey !== favKey) {
    p.favKey = favKey;
    p.fav.replaceChildren(favNode(t));
  }
  const text = t.title || 'New Tab';
  if (t.internal || !t.title) p.title.removeAttribute('translate');
  else p.title.setAttribute('translate', 'no');
  if (p.title.textContent !== text) p.title.textContent = text;
  const tip = t.title + (t.url && !t.internal ? `\n${t.url}` : '');
  if (el.title !== tip) el.title = tip;
  el._muted = !!t.muted;
  let audioKey = t.audible || t.muted ? (t.muted ? 'mute' : 'volume') : '';
  // Sites flip "playing" on and off (ads, buffering): keep the icon a moment so the tab
  // title doesn't jump back and forth.
  clearTimeout(p.audioHold);
  if (!audioKey && p.audioKey === 'volume') {
    audioKey = 'volume';
    p.audioHold = setTimeout(() => {
      p.audioKey = '';
      p.audio.classList.remove('on');
    }, 3000);
  }
  if (p.audioKey !== audioKey) {
    p.audioKey = audioKey;
    p.audio.classList.toggle('on', !!audioKey);
    if (audioKey) {
      p.audio.replaceChildren(icon(audioKey));
      p.audio.title = t.muted ? 'Unmute tab' : 'Mute tab';
    }
  }
}

// ── Tab animations (FLIP) ───────────────────────────────────
function motionMs(base) {
  if (document.documentElement.dataset.motion === 'off') return 0;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return 0;
  return base;
}
const EASE_OUT = 'cubic-bezier(0.2, 0.8, 0.2, 1)';

// Records tab positions, runs `mutate`, then animates every tab from its old position.
function flip(mutate) {
  const dur = motionMs(220);
  const before = new Map();
  const pos = (el) => {
    const r = el.getBoundingClientRect();
    return [r.left, r.top];
  };
  if (dur) for (const el of els.tabs.children) if (!el._out) before.set(el, pos(el));
  const follower = VERTICAL && document.querySelector('#vt-list > .vt-new');
  if (dur && follower) before.set(follower, pos(follower));
  mutate();
  if (!dur) return;
  for (const [el, old] of before) {
    if (!el.isConnected || el._out) continue;
    const now = pos(el);
    const dx = old[0] - now[0];
    const dy = old[1] - now[1];
    if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) continue;
    el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration: dur, easing: EASE_OUT });
  }
}

// Takes a tab out of the layout immediately and fades it out where it stood.
function ghostOut(el) {
  if (el._out) return;
  el._out = true;
  const strip = els.tabs.getBoundingClientRect();
  const r = el.getBoundingClientRect();
  el.classList.add('ghost');
  el.classList.remove('active');
  Object.assign(el.style, {
    left: `${r.left - strip.left + (VERTICAL ? 0 : els.tabs.scrollLeft)}px`,
    top: VERTICAL ? `${r.top - strip.top + els.tabs.scrollTop}px` : '',
    bottom: VERTICAL ? 'auto' : '',
    width: `${r.width}px`,
    height: `${r.height}px`,
  });
  const dur = motionMs(160);
  if (!dur) return el.remove();
  el.animate(
    [{ opacity: 1, transform: 'scale(1)' }, { opacity: 0, transform: VERTICAL ? 'translateX(-12px) scale(0.96)' : 'scale(0.92) translateY(2px)' }],
    { duration: dur, easing: 'ease-in', fill: 'forwards' },
  ).onfinish = () => el.remove();
  // The animation's finish can arrive late while the window is busy: never let a closed tab
  // linger on screen.
  setTimeout(() => el.remove(), dur + 60);
}

function animateIn(el) {
  const dur = motionMs(240);
  if (!dur) return;
  el.animate(
    [{ opacity: 0, transform: VERTICAL ? 'translateX(-14px)' : 'translateY(8px) scale(0.94)' }, { opacity: 1, transform: 'none' }],
    { duration: dur, easing: 'cubic-bezier(0.34, 1.25, 0.5, 1)' },
  );
}

function closeTab(el) {
  const id = Number(el.dataset.id);
  tabEls.delete(id);
  flip(() => ghostOut(el));
  rhrome.send('close_tab', { id });
}

let lastOrder = '';
let lastGroupSig = '';

// The chip that names a group (Chrome's group header): click to collapse or expand,
// right-click for its editor (name, colour, new tab, close, ungroup, delete).
function groupChip(g) {
  const count = (state.tabs || []).filter((t) => t.group === g.id).length;
  const cls = `gchip g-${g.color}${g.collapsed ? ' collapsed' : ''}${g.name ? '' : ' unnamed'}`;
  const chip = h('div', { class: cls, title: g.name || i18n.tr('Unnamed group'), role: 'button', translate: 'no', dataset: { group: String(g.id) } },
    h('span', { class: 'gchip-dot' }),
    g.name ? h('span', { class: 'gchip-name', text: g.name }) : null,
    g.collapsed ? h('span', { class: 'gchip-count', text: String(count) }) : null);
  chip.addEventListener('click', () => rhrome.send('group_update', { id: g.id, collapsed: !g.collapsed }));
  chip.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    groupEditor(chip, g.id);
  });
  return chip;
}

function groupEditor(chip, id) {
  const r = chip.getBoundingClientRect();
  rhrome.send('show_flyout', { kind: 'group_menu', anchor: { x: r.left, y: r.bottom, width: r.width, height: 1 }, tab_id: id });
}

// A group just made (Alt+Shift+P, "Add tab to new group") opens its editor, like Chrome. The
// request can come before the state that holds the group, so it waits for a render; only the
// surface that shows the tabs (strip or sidebar) answers.
let pendingGroupEdit = null;
function openPendingGroupEdit() {
  if (!pendingGroupEdit) return;
  if (Date.now() > pendingGroupEdit.until) {
    pendingGroupEdit = null;
    return;
  }
  const chip = els.tabs.querySelector(`.gchip[data-group="${pendingGroupEdit.id}"]`);
  if (!chip || !chip.offsetParent) return;
  pendingGroupEdit = null;
  chip.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  groupEditor(chip, Number(chip.dataset.group));
}
// Chrome's tab search: the ⌄ at the far left of the strip, or Ctrl+Shift+A.
const tabSearchBtn = $('tab-search');
tabSearchBtn.addEventListener('click', () => flyout('tab_search', tabSearchBtn));
rhrome.on('tab_search_show', () => {
  if (SIDEBAR) return;
  // With side tabs the strip has no tabs: open it under the start of the toolbar instead.
  flyout('tab_search', tabSearchBtn.offsetParent ? tabSearchBtn : els.toolbar.firstElementChild);
});

rhrome.on('group_edit', (m) => {
  pendingGroupEdit = { id: m.id, until: Date.now() + 2000 };
  openPendingGroupEdit();
});

// Spaces: the strip shows the current space's tabs only.
const spaceTabs = () => (state?.tabs || []).filter((t) => (t.space ?? 0) === (state.active_space ?? 0));
const spaceName = (s) => s.name || (s.id === 0 ? i18n.tr('Main') : i18n.tr(`Space ${s.id + 1}`));

// The switcher: a button per space (sidebar footer) or one button for the current space
// (top strip, only once there is more than one). Right-click opens the space menu.
function spaceButton(s, active) {
  const b = h('button', { class: `space-btn g-${s.color}${active ? ' on' : ''}`, title: spaceName(s), dataset: { space: String(s.id) } }, icon(s.icon || 'home'));
  b.addEventListener('click', () => (active ? flyout('space_menu', b) : rhrome.send('space_switch', { id: s.id })));
  b.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    if (!active) rhrome.send('space_switch', { id: s.id });
    flyout('space_menu', b);
  });
  return b;
}
let lastSpaceSig = '';
function renderSpaces() {
  const spaces = state.spaces || [];
  const sig = JSON.stringify(spaces) + (state.active_space ?? 0) + (SIDEBAR ? 's' : sideLayout ? 'h' : 't');
  if (sig === lastSpaceSig) return;
  lastSpaceSig = sig;
  if (SIDEBAR) {
    const add = h('button', { class: 'space-btn space-add', title: 'New space' }, icon('plus'));
    add.addEventListener('click', () => rhrome.send('space_create', {}));
    els.spaces.replaceChildren(...spaces.map((s) => spaceButton(s, s.id === (state.active_space ?? 0))), add);
    // One space: nothing to switch between (Menu → New space adds one).
    els.spaces.hidden = spaces.length < 2;
    return;
  }
  const cur = spaces.find((s) => s.id === (state.active_space ?? 0));
  const show = !sideLayout && spaces.length > 1 && cur;
  els.space.hidden = !show;
  if (show) {
    const b = spaceButton(cur, true);
    b.append(h('span', { class: 'space-name', text: spaceName(cur) }));
    els.space.replaceChildren(b);
  }
}

function renderTabs() {
  renderSpaces();
  const tabs = spaceTabs();
  const order = tabs.map((t) => t.id).join(',');
  const structural = order !== lastOrder;
  lastOrder = order;

  const update = () => {
    const seen = new Set();
    const fresh = [];
    for (const t of tabs) {
      seen.add(t.id);
      let el = tabEls.get(t.id);
      if (!el) {
        el = buildTab(t);
        tabEls.set(t.id, el);
        if (rendered) fresh.push(el);
      }
      el.classList.toggle('active', t.id === state.active);
      el.classList.toggle('pinned', !!t.pinned);
      el.classList.toggle('away', !!t.away);
      el.classList.toggle('sleeping', !!t.sleeping);
      el.setAttribute('aria-selected', t.id === state.active ? 'true' : 'false');
      fillTab(el, t);
    }
    for (const [id, el] of tabEls) {
      if (!seen.has(id)) {
        tabEls.delete(id);
        ghostOut(el);
      }
    }
    // Tab groups: a chip before each group's first tab; tabs carry the group's colour and
    // hide while the group is collapsed (the active tab always shows).
    const groups = new Map((state.groups || []).map((g) => [g.id, g]));
    for (const [i, t] of tabs.entries()) {
      const el = tabEls.get(t.id);
      const g = t.group != null ? groups.get(t.group) : null;
      el.dataset.group = g ? String(g.id) : '';
      el.classList.toggle('grouped', !!g);
      for (const c of [...el.classList]) if (c.startsWith('g-')) el.classList.remove(c);
      if (g) el.classList.add(`g-${g.color}`);
      el.classList.toggle('g-hidden', !!(g && g.collapsed && t.id !== state.active));
      // Chrome's group line under the tab (ending inside the group's last tab) and the
      // outline of the group's active tab.
      el.classList.toggle('g-end', !!g && tabs[i + 1]?.group !== t.group);
      if (g && !el._gline) {
        el._gline = h('span', { class: 'gline' });
        el._gstroke = h('span', { class: 'gstroke' });
        el.append(el._gline, el._gstroke);
      }
      el.classList.toggle('in-split', Array.isArray(state.split) && state.split.includes(t.id));
      if (VERTICAL) {
        el.style.setProperty('--depth', String(t.depth || 0));
        el.classList.toggle('tree-kid', (t.depth || 0) > 0);
        el.classList.toggle('tree-parent', (t.kids || 0) > 0);
        el.classList.toggle('tree-folded', !!t.tree_collapsed);
        el.classList.toggle('tree-hidden', !!t.tree_hidden && t.id !== state.active);
        el._parts.twisty.title = t.tree_collapsed ? i18n.tr(t.kids === 1 ? 'Show 1 tab' : `Show ${t.kids} tabs`) : i18n.tr('Fold');
      }
    }
    const sig = JSON.stringify(state.groups || []) + order + tabs.map((t) => t.group).join(',');
    if (structural || sig !== lastGroupSig) {
      lastGroupSig = sig;
      for (const chip of els.tabs.querySelectorAll('.gchip')) chip.remove();
      // One linear pass: append live tabs in order (ghosts are absolutely positioned).
      let prev = null;
      for (const t of tabs) {
        const el = tabEls.get(t.id);
        if (t.group != null && t.group !== prev && groups.has(t.group)) els.tabs.append(groupChip(groups.get(t.group)));
        prev = t.group;
        els.tabs.append(el);
      }
    }
    return fresh;
  };

  if (structural && rendered) {
    let fresh = [];
    flip(() => (fresh = update()));
    fresh.forEach(animateIn);
  } else {
    update();
  }
  rendered = true;
  openPendingGroupEdit();
  startPendingAttach();
  if (VERTICAL) els.tabs.classList.toggle('has-tree', tabs.some((t) => (t.kids || 0) > 0));
  if (!VERTICAL) {
    updateStripOverflow();
    const active = state.active;
    if (active !== lastActiveTab) {
      lastActiveTab = active;
      requestAnimationFrame(revealActiveTab);
    }
  }
}
let rendered = false;
let lastActiveTab = null;

// Narrow-tab layout follows the strip's size without forcing layout on every state update.
// The outer size does not depend on the padding `narrow` removes, and the gap between the
// two thresholds keeps a tab from flipping back and forth (that made the strip shake).
const narrowObserver = new ResizeObserver((entries) => {
  for (const e of entries) {
    const w = e.borderBoxSize?.[0]?.inlineSize ?? e.target.offsetWidth;
    const narrow = e.target.classList.contains('narrow');
    if (!narrow && w < 76) e.target.classList.add('narrow');
    else if (narrow && w > 88) e.target.classList.remove('narrow');
  }
});

// Too many tabs to fit: the strip scrolls sideways (wheel or touchpad) with faded edges.
function updateStripOverflow() {
  const t = els.tabs;
  const over = t.scrollWidth > t.clientWidth + 1;
  t.classList.toggle('overflow', over);
  t.classList.toggle('at-start', t.scrollLeft <= 1);
  t.classList.toggle('at-end', t.scrollLeft + t.clientWidth >= t.scrollWidth - 1);
}
function revealActiveTab() {
  if (VERTICAL) return;
  const a = els.tabs.querySelector('.tab.active');
  if (a && els.tabs.scrollWidth > els.tabs.clientWidth) a.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: motionMs(1) ? 'smooth' : 'auto' });
}
// Experimental: the wheel over the tab strip switches tabs (top strip without overflow, and
// the sidebar with Shift held).
let wheelSwitchAt = 0;
els.tabs.addEventListener('wheel', (e) => {
  if (!settings?.labs?.wheel_switches_tabs || !state) return;
  const overflow = VERTICAL ? !e.shiftKey : els.tabs.scrollWidth > els.tabs.clientWidth;
  if (overflow) return;
  e.preventDefault();
  e.stopImmediatePropagation();
  const now = Date.now();
  if (now - wheelSwitchAt < 120) return;
  wheelSwitchAt = now;
  const tabs = spaceTabs().filter((t) => !t.tree_hidden);
  const i = tabs.findIndex((t) => t.id === state.active);
  const next = tabs[(i + (e.deltaY > 0 || e.deltaX > 0 ? 1 : -1) + tabs.length) % tabs.length];
  if (next && next.id !== state.active) {
    activateNow(next.id);
    rhrome.send('activate_tab', { id: next.id });
  }
}, { passive: false });
if (!VERTICAL) {
  els.tabs.addEventListener('wheel', (e) => {
    if (els.tabs.scrollWidth <= els.tabs.clientWidth) return;
    e.preventDefault();
    els.tabs.scrollLeft += Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
  }, { passive: false });
  els.tabs.addEventListener('scroll', updateStripOverflow, { passive: true });
  new ResizeObserver(updateStripOverflow).observe(els.tabs);
}
const observeTab = (el) => narrowObserver.observe(el);

// Position of a tab element in the browser's tab list (hidden tabs of collapsed groups and
// group chips are not draggable targets, so on-screen order and list index can differ).
function stripIndex(el) {
  const id = Number(el.dataset.id);
  const i = (state.tabs || []).findIndex((t) => t.id === id);
  return i < 0 ? 0 : i;
}

// The group a dragged tab lands in, as Chrome decides it: between two tabs of a group it
// joins that group; just before a group's first tab it joins once it is past the middle of
// the group's chip; at a group's end a tab of that group stays in it unless dragged a quarter
// tab beyond its slot, and another tab joins only when pushed a quarter tab into the group.
function dropGroup(siblings, rects, from, target, dx, current) {
  const el = siblings[from];
  const order = siblings.filter((s) => s !== el);
  const left = order[target - 1];
  const right = order[target];
  const groupOf = (s) => (s ? ((state.tabs || []).find((t) => t.id === Number(s.dataset.id))?.group ?? null) : null);
  const gl = groupOf(left);
  const gr = groupOf(right);
  if (gl != null && gl === gr) return gl;
  const w = rects[from].width;
  const center = rects[from].left + w / 2 + dx;
  if (gr != null) {
    const chip = els.tabs.querySelector(`.gchip[data-group="${gr}"]`);
    const r = chip?.getBoundingClientRect();
    if (r && center > r.left + r.width / 2) return gr;
  }
  if (gl != null) {
    // Where the left neighbour is drawn now (tabs make room for the dragged one).
    const i = siblings.indexOf(left);
    // Neighbours move by the dragged tab's whole slot: its width and the 6px gap.
    const step = w + 6;
    const shift = from < target && i > from && i <= target ? -step : from > target && i < from && i >= target ? step : 0;
    // The middle of the dragged tab's new slot (6px between tab shapes, Chrome's spacing).
    const slot = rects[i].right + shift + 6 + w / 2;
    if (current === gl ? center < slot + w / 4 : center < slot - w / 4) return gl;
  }
  return null;
}

// Drag to reorder (within the strip). Pinned and unpinned tabs stay in their own groups;
// the browser enforces that too.
function onTabPointerDown(e, el) {
  if (VERTICAL) return onSidebarTabPointerDown(e, el);
  // The close and sound buttons act on their own, without selecting or dragging the tab.
  if (e.button !== 0 || e.target.closest('button')) return;
  const id = Number(el.dataset.id);
  // Like Chrome, a tab is selected as soon as it is pressed: the tab being dragged is the
  // active one, drawn with its background and shape over the others.
  if (state?.active !== id) {
    activateNow(id);
    rhrome.send('activate_tab', { id });
  }
  el.setPointerCapture(e.pointerId);
  dragTab(el, e.clientX, e.clientY, null);
}

// Chrome's kVerticalDetachMagnetism: this far (CSS px) above or below the strip, a dragged tab
// tears off into a window of its own.
const DETACH_MAGNETISM = 15;

// Drags a tab along the strip. `startX`/`startY`: where the pointer pressed it. `attachX`: the
// tab was torn off another window and dropped onto this strip while the button is still down;
// it follows the pointer from there (no press happened here, so the whole page listens).
function dragTab(el, startX, startY, attachX) {
  const id = Number(el.dataset.id);
  const external = attachX != null;
  const siblings = [...els.tabs.children].filter((c) => !c._out && c.classList.contains('tab') && !c.classList.contains('g-hidden'));
  const from = siblings.indexOf(el);
  const rects = siblings.map((s) => s.getBoundingClientRect());
  // Everything that makes room for the dragged tab: the other tabs and the group labels.
  const items = [...els.tabs.children].filter(
    (c) => !c._out && c.offsetParent && (c.classList.contains('gchip') || (c.classList.contains('tab') && !c.classList.contains('g-hidden'))),
  );
  const boxes = new Map(items.map((c) => [c, c.getBoundingClientRect()]));
  const centers = new Map(items.map((c) => [c, boxes.get(c).left + boxes.get(c).width / 2]));
  const shifts = new Map();
  const at = items.indexOf(el);
  let bridge = null;
  let lastInGroup = false;
  const cs = getComputedStyle(el);
  // The others move by the dragged tab's whole slot: its width and its margins (the gap).
  const step = rects[from].width + parseFloat(cs.marginLeft) + parseFloat(cs.marginRight);
  const saved = siblings.map((s) => s.className);
  const current = (state.tabs || []).find((t) => t.id === id)?.group ?? null;
  const colors = new Map((state.groups || []).map((g) => [g.id, g.color]));
  const groupOf = (s) => (state.tabs || []).find((t) => t.id === Number(s.dataset.id))?.group ?? null;
  let dragging = false;
  let target = from;
  let lastDx = 0;
  if (external) startX = centers.get(el);
  const host = external ? window : el;
  // Chrome: a window's only tab never slides along the strip; dragging it moves the window.
  const alone = !external && (state.tabs || []).length === 1;
  // The new tab button rides after the last tab when it is dragged to the right, and the tab
  // stops before the window's free space and buttons (the strip's drag area).
  const newTab = $('new-tab');
  const lastRight = rects[rects.length - 1].right;
  const ntbGap = newTab.getBoundingClientRect().left - lastRight;
  const maxRight = $('caption').getBoundingClientRect().left - newTab.offsetWidth - ntbGap - 40;
  const minLeft = rects[0].left;
  const scrolling = els.tabs.classList.contains('overflow');
  // Let the dragged tab leave the tab area's box (it would be cut off under the + button).
  if (!scrolling) els.tabs.style.overflow = 'visible';

  // Chrome shows the group a tab would join (or leave) while it is dragged: the dragged tab's
  // outline and the group lines follow the drop position.
  const previewGroup = (group) => {
    const order = siblings.filter((s) => s !== el);
    order.splice(target, 0, el);
    const g = (s) => (s === el ? group : groupOf(s));
    order.forEach((s, k) => s.classList.toggle('g-end', g(s) != null && (k + 1 >= order.length || g(order[k + 1]) !== g(s))));
    lastInGroup = el.classList.contains('g-end');
    for (const c of [...el.classList]) if (c.startsWith('g-') && c !== 'g-end' && c !== 'g-hidden') el.classList.remove(c);
    el.classList.toggle('grouped', group != null);
    if (group == null) return;
    el.classList.add(`g-${colors.get(group)}`);
    if (!el._gline) {
      el._gline = h('span', { class: 'gline' });
      el._gstroke = h('span', { class: 'gstroke' });
      el.append(el._gline, el._gstroke);
    }
  };

  // The group line across the slot the dragged tab would drop into and up to the tab itself,
  // so it stays continuous from the label to the tab, as in Chrome.
  const updateBridge = (group, dx) => {
    if (group == null) {
      bridge?.remove();
      bridge = null;
      return;
    }
    // A redraw during the drag may have taken it out of the strip.
    if (!bridge || !bridge.isConnected) {
      bridge = h('span', {});
      els.tabs.append(bridge);
    }
    bridge.className = `gbridge g-${colors.get(group)}`;
    const own = boxes.get(el);
    const center = centers.get(el) + dx;
    // The slot starts after the last item that ends up on the tab's left.
    let prev = null;
    items.forEach((s, i) => {
      if (s === el || !(i < at ? centers.get(s) <= center : centers.get(s) < center)) return;
      const right = boxes.get(s).right + (shifts.get(s) || 0);
      if (!prev || right > prev.right) prev = { s, right };
    });
    const slotLeft = prev ? prev.right + parseFloat(getComputedStyle(prev.s).marginRight) + parseFloat(cs.marginLeft) : own.left;
    const tabLeft = own.left + dx;
    const tabRight = tabLeft + own.width;
    // Like an active tab's own line: 2px past its 12px feet (the feet cover the rest).
    const x0 = Math.min(slotLeft - 3, tabLeft - 14);
    const x1 = lastInGroup ? tabRight + 14 : Math.max(slotLeft + own.width + 3, tabRight + 14);
    const box = els.tabs.getBoundingClientRect();
    bridge.style.left = `${x0 - box.left + els.tabs.scrollLeft}px`;
    bridge.style.width = `${Math.max(0, x1 - x0)}px`;
  };

  const move = (ev) => {
    if (external && !(ev.buttons & 1)) return up(ev);
    const strip = els.tabs.getBoundingClientRect();
    // Straight down counts too: a click never strays this far from the strip.
    if (ev.clientY < strip.top - DETACH_MAGNETISM || ev.clientY > strip.bottom + DETACH_MAGNETISM) {
      return tearOff(ev);
    }
    if (alone) {
      if (Math.abs(ev.clientX - startX) >= 5 || Math.abs(ev.clientY - startY) >= 5) tearOff(ev);
      return;
    }
    let dx = ev.clientX - startX;
    if (!scrolling) {
      const own = boxes.get(el);
      dx = Math.max(minLeft - own.left, Math.min(dx, Math.max(0, maxRight - own.right)));
    }
    lastDx = dx;
    if (!dragging && !external && Math.abs(dx) < 5) return;
    if (!dragging) {
      dragging = true;
      el.classList.add('dragging');
    }
    el.style.transform = `translateX(${dx}px)`;
    const center = centers.get(el) + dx;
    target = from;
    rects.forEach((r, i) => {
      if (i < from && center < r.left + r.width / 2) target = Math.min(target, i);
      if (i > from && center > r.left + r.width / 2) target = Math.max(target, i);
    });
    items.forEach((s, i) => {
      if (s === el) return;
      const c = centers.get(s);
      const shift = i > at && c < center ? -step : i < at && c > center ? step : 0;
      shifts.set(s, shift);
      s.style.transform = shift ? `translateX(${shift}px)` : '';
    });
    const group = dropGroup(siblings, rects, from, target, dx, current);
    previewGroup(group);
    updateBridge(group, dx);
    const push = Math.max(0, boxes.get(el).right + dx - lastRight);
    newTab.style.transform = push ? `translateX(${push}px)` : '';
  };
  const stop = () => {
    host.removeEventListener('pointermove', move);
    host.removeEventListener('pointerup', up);
    host.removeEventListener('pointercancel', up);
    if (activeDrag === stop) activeDrag = null;
    bridge?.remove();
    items.forEach((s) => (s.style.transform = ''));
    siblings.forEach((s, i) => (s.className = saved[i]));
    el.classList.remove('dragging');
    el.style.transform = '';
    newTab.style.transform = '';
    els.tabs.style.overflow = '';
  };
  // Out of the strip: the tab leaves in a window of its own that follows the pointer (the
  // browser runs the system's window-move loop). The new window shows it as its first tab,
  // held at the same point.
  const tearOff = (ev) => {
    const grab = external ? 20 : startX - boxes.get(el).left;
    const first = els.tabs.getBoundingClientRect().left + parseFloat(cs.marginLeft);
    const strip = els.tabs.getBoundingClientRect();
    stop();
    rhrome.send('tab_detach', { tab: id, grab_x: first + Math.max(8, grab), grab_y: external ? (strip.top + strip.bottom) / 2 : startY });
  };
  const up = (ev) => {
    stop();
    if (dragging || external) {
      const group = dropGroup(siblings, rects, from, target, lastDx, current);
      if (target !== from || group !== current) {
        if (target !== from) els.tabs.insertBefore(el, target > from ? siblings[target].nextSibling : siblings[target]);
        rhrome.send('move_tab', { id, index: stripIndex(siblings[target]), group, group_set: true });
      }
    }
  };
  activeDrag?.();
  activeDrag = stop;
  host.addEventListener('pointermove', move);
  host.addEventListener('pointerup', up);
  host.addEventListener('pointercancel', up);
  if (external) move({ clientX: attachX, clientY: (boxes.get(el).top + boxes.get(el).bottom) / 2, buttons: 1 });
}

// The drag in progress, ended (without dropping) when another one starts here.
let activeDrag = null;

// A tab torn off another window was dropped onto this strip (Chrome's attach): the drag goes on
// here. The tab may come with the next state, so this waits for a render.
let pendingAttach = null;
function startPendingAttach() {
  if (!pendingAttach || VERTICAL) return;
  if (Date.now() > pendingAttach.until) {
    pendingAttach = null;
    return;
  }
  const el = tabEls.get(pendingAttach.id);
  if (!el || !el.isConnected || el._out) return;
  const { x } = pendingAttach;
  pendingAttach = null;
  dragTab(el, 0, 0, x);
}
rhrome.on('drag_attach', (m) => {
  pendingAttach = { id: m.id, x: m.x, until: Date.now() + 2000 };
  startPendingAttach();
});

// Sidebar: pinned tabs are a grid of icons above the list. Dragging a tab onto the grid
// (or the "Drop here to pin" zone when there are no pins yet) pins it; dragging a pin into
// the list unpins it.
function onSidebarTabPointerDown(e, el) {
  if (e.button !== 0) return;
  const id = Number(el.dataset.id);
  const sx = e.clientX;
  const sy = e.clientY;
  const siblings = [...els.tabs.children].filter((c) => !c._out && c.classList.contains('tab') && !c.classList.contains('g-hidden'));
  const from = siblings.indexOf(el);
  const wasPinned = el.classList.contains('pinned');
  let rects = [];
  let dragging = false;
  let target = from;
  let pinTarget = wasPinned;
  let mark = null;
  el.setPointerCapture(e.pointerId);

  const setMark = (m, cls) => {
    if (mark) mark.classList.remove('drop-before', 'drop-after');
    mark = m;
    if (m) m.classList.add(cls);
  };
  const move = (ev) => {
    const dx = ev.clientX - sx;
    const dy = ev.clientY - sy;
    if (!dragging && Math.hypot(dx, dy) < 5) return;
    if (!dragging) {
      dragging = true;
      el.classList.add('dragging');
      if (!wasPinned && !state.tabs.some((t) => t.pinned)) els.pinZone.hidden = false;
      rects = siblings.map((s) => s.getBoundingClientRect());
    }
    el.style.transform = `translate(${dx}px, ${dy}px)`;
    const x = ev.clientX;
    const y = ev.clientY;
    if (!els.pinZone.hidden) {
      const over = y < els.pinZone.getBoundingClientRect().bottom + 4;
      els.pinZone.classList.toggle('over', over);
      if (over) {
        target = 0;
        pinTarget = true;
        setMark(null);
        return;
      }
    }
    let best = -1;
    let bestD = Infinity;
    rects.forEach((r, i) => {
      if (i === from) return;
      const d = Math.hypot(x - Math.max(r.left, Math.min(x, r.right)), y - Math.max(r.top, Math.min(y, r.bottom)));
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    });
    if (best < 0) {
      target = from;
      pinTarget = wasPinned;
      return setMark(null);
    }
    const r = rects[best];
    const pinnedThere = siblings[best].classList.contains('pinned');
    const after = pinnedThere ? x > r.left + r.width / 2 : y > r.top + r.height / 2;
    pinTarget = pinnedThere;
    let index = best + (after ? 1 : 0);
    if (from < index) index -= 1;
    target = index;
    setMark(siblings[best], after ? 'drop-after' : 'drop-before');
  };
  const up = () => {
    el.removeEventListener('pointermove', move);
    el.removeEventListener('pointerup', up);
    el.removeEventListener('pointercancel', up);
    el.style.transform = '';
    el.classList.remove('dragging');
    els.pinZone.hidden = true;
    els.pinZone.classList.remove('over');
    setMark(null);
    if (!dragging) {
      activateNow(id);
      rhrome.send('activate_tab', { id });
      return;
    }
    if (pinTarget !== wasPinned) rhrome.send('pin_tab', { id, pinned: pinTarget });
    if (target !== from || pinTarget !== wasPinned) {
      const ref = siblings[Math.min(target + (target > from ? 0 : 0), siblings.length - 1)];
      rhrome.send('move_tab', { id, index: target === from ? stripIndex(el) : stripIndex(ref) });
    }
  };
  el.addEventListener('pointermove', move);
  el.addEventListener('pointerup', up);
  el.addEventListener('pointercancel', up);
}

// ── Omnibox ─────────────────────────────────────────────────
let suggestions = [];
let selected = -1;
let editing = false;
let blurTimer = 0;

function showUrl() {
  if (editing) return;
  const nav = state?.nav;
  els.address.value = nav ? nav.display : '';
  els.address.classList.toggle('dim-scheme', false);
}

els.address.addEventListener('focus', () => {
  clearTimeout(blurTimer);
  els.omnibox.classList.add('focused');
  requestAnimationFrame(() => els.address.select());
});
els.address.addEventListener('blur', () => {
  els.omnibox.classList.remove('focused');
  blurTimer = setTimeout(() => {
    editing = false;
    suggestions = [];
    selected = -1;
    rhrome.send('omnibox_close');
    showUrl();
  }, 180);
});
els.address.addEventListener('input', () => {
  editing = true;
  selected = 0;
  rhrome.send('omnibox_input', { text: els.address.value });
});
els.address.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    if (!suggestions.length) return;
    e.preventDefault();
    const n = suggestions.length;
    selected = e.key === 'ArrowDown' ? (selected + 1) % n : (selected - 1 + n) % n;
    rhrome.send('omnibox_highlight', { index: selected });
    return;
  }
  if (e.key === 'Enter') {
    e.preventDefault();
    const text = els.address.value.trim();
    if (!text) return;
    if (e.altKey) {
      rhrome.send('open_url', { url: text, disposition: 'new_tab' });
    } else if (editing && suggestions.length && selected >= 0) {
      rhrome.send('omnibox_commit', { index: selected });
    } else {
      rhrome.send('navigate', { input: text });
    }
    editing = false;
    suggestions = [];
    els.address.blur();
    return;
  }
  if (e.key === 'Escape') {
    e.preventDefault();
    if (editing) {
      editing = false;
      suggestions = [];
      rhrome.send('omnibox_close');
      showUrl();
      els.address.select();
    } else {
      els.address.blur();
    }
  }
});

// ── Rendering ───────────────────────────────────────────────
// `internal` is drawn as the Rhrome logo where the site button is filled.
const SITE_ICONS = { secure: 'lock', insecure: 'warning', internal: 'globe', file: 'file', other: 'globe' };
let lastSite = '';
// The loading bar follows the page's real stages (request sent → response → document ready →
// loaded) and creeps towards the next stage meanwhile, so a slow server looks slow and a fast
// page finishes at once.
const STAGES = [0.1, 0.35, 0.75, 1];
let progTab = null;
let progStage = -1;
let progLoading = false;
function drawProgress(nav) {
  const bar = els.progress;
  const tab = state.active;
  if (tab !== progTab) {
    // Another tab: jump to its state without animating from the old one.
    progTab = tab;
    progStage = -1;
    progLoading = false;
    bar.className = '';
    bar.style.width = '0';
  }
  if (nav.loading) {
    const p = Math.max(0.1, nav.progress || 0.1);
    if (!progLoading) {
      bar.className = '';
      bar.style.width = '0';
      void bar.offsetWidth;
    }
    if (p !== progStage) {
      progStage = p;
      const next = STAGES.find((x) => x > p + 0.001) || 0.97;
      bar.className = 'loading';
      bar.style.width = `${Math.round((p + (next - p) * 0.85) * 100)}%`;
    }
    progLoading = true;
  } else if (progLoading) {
    progLoading = false;
    progStage = -1;
    bar.className = 'done';
    bar.style.width = '100%';
  }
}

function renderNav() {
  const nav = state.nav || {};
  $('back').disabled = !nav.can_go_back;
  $('forward').disabled = !nav.can_go_forward;
  const reload = $('reload');
  const loadingIcon = nav.loading ? 'stop' : 'reload';
  if (reload.dataset.icon !== loadingIcon) {
    reload.dataset.icon = loadingIcon;
    reload.replaceChildren(icon(loadingIcon));
    reload.title = nav.loading ? 'Stop (Esc)' : 'Reload (Ctrl+R)';
  }

  const site = nav.security || 'other';
  if (site !== lastSite) {
    lastSite = site;
    els.site.className = site;
    els.site.replaceChildren(site === 'internal' ? h('img', { src: '/_/logo.svg', alt: '' }) : icon(SITE_ICONS[site] || 'globe'));
    els.site.title = {
      secure: 'Connection is secure',
      insecure: 'Connection is not secure',
      internal: 'Rhrome page',
      file: 'Local file',
    }[site] || 'Site information';
  }

  els.star.hidden = state.private || !nav.url || nav.security === 'internal';
  els.star.classList.toggle('on', !!nav.bookmarked);
  els.star.replaceChildren(icon(nav.bookmarked ? 'star-filled' : 'star'));

  const install = $('ext-install');
  install.hidden = !nav.store_extension;
  pwBtn.hidden = !(nav.logins > 0);
  pwBtn.title = nav.logins > 1 ? `${nav.logins} saved passwords for this site` : 'Saved password for this site';

  const web = nav.security === 'secure' || nav.security === 'insecure';
  els.shield.hidden = !web;
  els.shield.classList.toggle('active', !!nav.shield);
  els.shield.classList.toggle('off', !nav.shield);
  els.shieldCount.textContent = nav.shield && nav.blocked ? String(nav.blocked > 999 ? '999+' : nav.blocked) : '';
  els.shield.title = nav.shield ? `Rhrome Shield: ${nav.blocked || 0} blocked on this page` : 'Rhrome Shield is off for this site';

  const zb = $('zoom-badge');
  zb.hidden = !nav.zoom || nav.zoom === (nav.zoom_default || 100);
  zb.textContent = `${nav.zoom}%`;

  drawProgress(nav);

  if (document.activeElement !== els.address) showUrl();
  els.address.placeholder = `Search ${settings?._engine || 'the web'} or enter address`;
}

const updateBtn = $('update-btn');
updateBtn.addEventListener('click', () => rhrome.request('update_install').catch((e) => toast(e.message)));
function renderUpdate() {
  const v = state.update;
  const dl = state.update_progress;
  updateBtn.hidden = !v && !dl;
  updateBtn.classList.toggle('downloading', !v && !!dl);
  if (!v && dl) {
    const pct = Math.round((dl.progress || 0) * 100);
    if (updateBtn.dataset.v !== `dl:${dl.version}`) {
      updateBtn.dataset.v = `dl:${dl.version}`;
      updateBtn.replaceChildren(h('span', { class: 'upd-ring' }, h('i')), h('span', { class: 'upd-pct', text: '0%' }));
    }
    updateBtn.style.setProperty('--p', String(pct));
    updateBtn.querySelector('.upd-pct').textContent = `${pct}%`;
    updateBtn.title = i18n.tr(`Downloading Rhrome ${dl.version}: ${pct}%`);
    return;
  }
  updateBtn.style.removeProperty('--p');
  if (v && updateBtn.dataset.v !== v) {
    updateBtn.dataset.v = v;
    updateBtn.replaceChildren(icon('upload', { size: 14 }), h('span', { text: 'Update' }));
    updateBtn.title = `Restart to update to Rhrome ${v}`;
  }
}

// Music button: shown while any tab has media; three bars dance while something plays.
function renderMedia() {
  if (!mediaBtn) return;
  const m = state.media || {};
  mediaBtn.hidden = !m.on || !m.count || settings?.appearance?.toolbar_media === false;
  mediaBtn.classList.toggle('playing', !!m.playing);
  mediaBtn.title = m.playing ? 'Music and video: playing' : 'Music and video';
}

function renderDownloads() {
  renderMedia();
  if (!SIDEBAR) {
    const appWin = !!state.app;
    if (document.body.classList.contains('app-window') !== appWin) {
      document.body.classList.toggle('app-window', appWin);
      if (appWin && !document.getElementById('app-title')) {
        document.getElementById('tabstrip').prepend(h('div', { id: 'app-title' }, h('img', { src: '/_/logo.svg', alt: '' }), h('span', { text: 'Rhrome' })));
      }
      reportMetrics();
    }
  }
  const d = state.downloads || {};
  els.downloads.hidden = !d.any && settings?.appearance?.toolbar_downloads !== 'always';
  els.downloads.classList.toggle('active', d.active > 0);
  const p = d.active > 0 && d.progress >= 0 ? d.progress : d.active > 0 ? 0.08 : 0;
  els.ring.style.strokeDashoffset = String(97.4 * (1 - p));
  els.downloads.title = d.active ? `Downloads — ${d.active} in progress` : 'Downloads (Ctrl+J)';
}

function renderBookmarks() {
  const items = state.bookmarks || [];
  const other = state.bookmarks_other || 0;
  // The bar appears with the first bookmark on it; a bar holding only "Other bookmarks"
  // would be a whole empty row (those stay one click away in the bookmarks manager).
  const show = !state.private && settings?.appearance?.show_bookmarks_bar !== false && items.length > 0;
  const changed = els.bookmarks.hidden === show;
  els.bookmarks.hidden = !show;
  els.toolbar.classList.toggle('no-bookmarks', !show);
  if (changed) reportMetrics();
  if (!show) return;
  const sig = JSON.stringify(items) + other;
  if (els.bookmarks._sig === sig) return;
  els.bookmarks._sig = sig;
  els.bookmarks.replaceChildren();
  // Chrome's "Tab groups" button: create a group, go to one, or reopen a closed one.
  const groupsBtn = h('button', { class: 'bm bm-groups icon-only', title: i18n.tr('Tab groups') }, icon('tab-groups'));
  groupsBtn.addEventListener('click', () => flyout('tab_groups', groupsBtn));
  els.bookmarks.append(groupsBtn, h('div', { class: 'bm-divider' }));
  for (const b of items) {
    const isFolder = b.kind === 'folder';
    // Like Chrome: an untitled bookmark (or one titled with its own address) shows only its icon.
    const title = (b.title || '').trim();
    const iconOnly = !isFolder && (!title || title === b.url);
    const lead = !isFolder && b.icon ? h('img', { class: 'bm-fav', src: b.icon, alt: '' }) : icon(isFolder ? 'folder' : 'bookmark');
    const tip = isFolder ? title : iconOnly ? b.url : `${title}\n${b.url}`;
    const el = h('button', { class: `bm bm-item${iconOnly ? ' icon-only' : ''}`, translate: 'no', title: tip }, lead, iconOnly ? null : h('span', { text: title || b.url }));
    el.addEventListener('click', (e) => {
      if (isFolder) flyout('bookmark_folder', el, { tab_id: b.id });
      else rhrome.send('open_url', { url: b.url, disposition: e.ctrlKey ? 'background' : e.shiftKey ? 'new_window' : 'current' });
    });
    el.addEventListener('auxclick', (e) => {
      if (e.button === 1 && !isFolder) rhrome.send('open_url', { url: b.url, disposition: 'background' });
    });
    el.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      rhrome.send('show_flyout', { kind: 'bookmark_menu', anchor: { x: e.clientX, y: e.clientY, width: 1, height: 1 }, tab_id: b.id });
    });
    els.bookmarks.append(el);
  }
  // Like Chrome's "»": what does not fit on the bar waits behind a button at its end.
  const more = h('button', { class: 'bm bm-more icon-only', title: i18n.tr('Show hidden bookmarks'), hidden: true }, icon('chevrons-right'));
  more.addEventListener('click', () => flyout('bookmark_overflow', more, { tab_id: Number(more.dataset.shown || 0) }));
  els.bookmarks.append(more);
  if (other > 0) {
    // Everything not on the bar lives in "Other bookmarks", at the far end like Chrome.
    els.bookmarks.append(h('div', { class: 'bm-spacer' }));
    const el = h('button', { class: 'bm bm-other', title: 'Other bookmarks' }, icon('folder'), h('span', { text: 'Other bookmarks' }));
    el.addEventListener('click', () => flyout('bookmark_folder', el, { tab_id: 2 }));
    els.bookmarks.append(el);
  }
  layoutBookmarkOverflow();
}

// Hides the bookmarks that do not fit and shows the "»" button after the last one that does.
// Items keep their natural width (`flex: none`), so each one is measured as it would sit.
function layoutBookmarkOverflow() {
  const bar = els.bookmarks;
  const more = bar.querySelector(':scope > .bm-more');
  if (bar.hidden || !more) return;
  const items = [...bar.querySelectorAll(':scope > .bm-item')];
  for (const el of items) el.classList.remove('bm-hidden');
  more.hidden = true;
  const cs = getComputedStyle(bar);
  const room = bar.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
  // Not laid out yet (a window that is not shown has no width): nothing is hidden for that.
  // The observer below measures again as soon as the bar has a size.
  if (room <= 0) return;
  const widthOf = (el) => {
    if (!el) return 0;
    const m = getComputedStyle(el);
    return el.offsetWidth + parseFloat(m.marginLeft) + parseFloat(m.marginRight);
  };
  // The tab-groups button, its divider, and "Other bookmarks" with its gap stay put.
  const fixed = [...bar.children].filter((c) => !c.classList.contains('bm-item') && !c.classList.contains('bm-more') && !c.classList.contains('bm-spacer'));
  const spacer = bar.querySelector(':scope > .bm-spacer');
  const reserved = fixed.reduce((n, c) => n + widthOf(c), 0) + (spacer ? 16 : 0);
  const total = items.reduce((n, el) => n + widthOf(el), 0);
  if (reserved + total <= room + 0.5) return;
  more.hidden = false;
  const budget = room - reserved - widthOf(more);
  let used = 0;
  let shown = 0;
  for (const el of items) {
    used += widthOf(el);
    if (used > budget) break;
    shown++;
  }
  items.forEach((el, i) => el.classList.toggle('bm-hidden', i >= shown));
  more.dataset.shown = String(shown);
  // The button sits right after the last bookmark that is still shown.
  const last = items[shown - 1];
  if (last) last.after(more);
  else bar.querySelector(':scope > .bm-divider')?.after(more);
}
new ResizeObserver(() => layoutBookmarkOverflow()).observe(els.bookmarks);

function renderSidebar() {
  document.documentElement.toggleAttribute('data-private', !!state.private);
  document.body.classList.toggle('collapsed', !!settings?.appearance?.sidebar_collapsed);
  const c = document.querySelector('.vt-collapse');
  if (c) c.title = settings?.appearance?.sidebar_collapsed ? 'Expand sidebar' : 'Collapse sidebar';
  const n = document.querySelector('.vt-count');
  const count = spaceTabs().length;
  if (n) n.textContent = `${count} ${count === 1 ? 'tab' : 'tabs'}`;
  renderTabs();
}

// With tabs in the sidebar there is no tab strip: the toolbar becomes the title bar, holding
// the window buttons (one row, like other browsers with vertical tabs).
let chromePlacement = null;
function placeChromeParts() {
  if (chromePlacement === sideLayout) return;
  chromePlacement = sideLayout;
  const strip = $('tabstrip');
  if (sideLayout) {
    els.toolbar.prepend($('private-badge'));
    els.toolbar.append($('toast'), $('caption'));
  } else {
    strip.prepend($('private-badge'));
    strip.append($('toast'), $('caption'));
  }
}

// Switching tabs should feel instant: draw the clicked tab as active with its address
// right away; the browser's state (back/forward, bookmark, Shield count) follows a frame later.
function activateNow(id) {
  if (!state || state.active === id) return;
  const t = state.tabs.find((x) => x.id === id);
  if (!t) return;
  const url = t.url || '';
  const security = t.internal ? 'internal' : url.startsWith('https://') ? 'secure' : url.startsWith('http://') ? 'insecure' : url.startsWith('file:') ? 'file' : 'other';
  state = {
    ...state,
    active: id,
    nav: { url, display: url.startsWith('rhrome://newtab') ? '' : url, security, loading: t.loading, zoom: state.nav?.zoom, zoom_default: state.nav?.zoom_default },
  };
  render();
}

let lastActiveRendered = null;
function render() {
  if (!state) return;
  if (SIDEBAR) return renderSidebar();
  els.app.classList.toggle('side-tabs', sideLayout);
  placeChromeParts();
  // A different tab is active: whatever was typed belonged to the old one.
  if (state.active !== lastActiveRendered) {
    if (lastActiveRendered !== null && find?.open) find.hide();
    lastActiveRendered = state.active;
    editing = false;
    showUrl();
    if (document.activeElement === els.address) els.address.select();
  }
  document.documentElement.toggleAttribute('data-private', !!state.private);
  document.documentElement.toggleAttribute('data-maximized', !!state.maximized);
  const badge = $('private-badge');
  badge.hidden = !state.private;
  if (state.private && !badge.childElementCount) badge.append(icon('private'), h('span', { text: 'Private' }));
  $('cap-max').replaceChildren(icon(state.maximized ? 'restore' : 'maximize'));
  $('cap-max').title = state.maximized ? 'Restore' : 'Maximize';
  if (!sideLayout) renderTabs();
  else renderSpaces();
  renderNav();
  renderDownloads();
  renderUpdate();
  $('menu').classList.toggle('open', !!state.menu_open);
  renderBookmarks();
  renderExtensions();
  reportMetrics();
}

// Extensions like Chrome: the puzzle button opens the list; pinned ones get their own button,
// which opens the extension's popup.
function renderExtensions() {
  const items = state.private ? [] : state.extensions || [];
  els.extBtn.hidden = items.length === 0;
  const pinned = items.filter((e) => e.pinned);
  const sig = JSON.stringify(pinned.map((e) => [e.id, e.name, e.icon]));
  if (els.extPins._sig === sig) return;
  els.extPins._sig = sig;
  els.extPins.replaceChildren(...pinned.map((e) => {
    const b = h('button', { class: 'icon-btn ext-pin', title: e.name, translate: 'no' },
      e.icon ? h('img', { src: e.icon, alt: '' }) : h('span', { class: 'ext-letter', text: (e.name || '?').charAt(0).toUpperCase() }));
    b.addEventListener('click', () => rhrome.send('extension_popup', { id: e.id, anchor: rect(b) }));
    b.addEventListener('contextmenu', (ev) => {
      ev.preventDefault();
      flyout('extensions', els.extBtn);
    });
    return b;
  }));
}

function applySettings(s) {
  settings = s;
  theme.apply(s, { private: state?.private, translucent: !SIDEBAR });
  $('home').hidden = !s.appearance?.show_home_button;
  els.star.hidden = s.appearance?.toolbar_star === false;
  els.shield.hidden = s.appearance?.toolbar_shield === false;
  if (state) {
    renderDownloads();
  }
  const side = s.appearance?.tab_layout === 'side';
  if (!SIDEBAR && side !== sideLayout) {
    sideLayout = side;
    // Switching layouts: rebuild the strip from scratch next time it is shown.
    lastOrder = '';
    rendered = false;
    for (const el of tabEls.values()) el.remove();
    tabEls.clear();
  }
  if (state) render();
}

// ── Browser events ──────────────────────────────────────────
// Many state updates can arrive per frame (loading, titles, favicons): render once per frame.
let renderQueued = false;
rhrome.on('state', (m) => {
  state = m.state;
  if (renderQueued) return;
  renderQueued = true;
  requestAnimationFrame(() => {
    renderQueued = false;
    render();
  });
});
rhrome.on('favicon', (m) => {
  if (m.data) favicons.set(m.id, m.data);
  else favicons.delete(m.id);
  const el = tabEls.get(m.id);
  const t = state?.tabs.find((x) => x.id === m.id);
  if (el && t) fillTab(el, t);
});
rhrome.on('suggestions', (m) => {
  suggestions = m.items || [];
  selected = suggestions.length ? 0 : -1;
});
rhrome.on('settings', (m) => applySettings(m.settings));
rhrome.on('focus_omnibox', () => {
  if (SIDEBAR) return;
  els.address.focus();
  els.address.select();
});
rhrome.on('toast', (m) => !SIDEBAR && toast(m.message));
rhrome.on('focus_content', () => {
  if (SIDEBAR) return;
  editing = false;
  els.address.blur();
  showUrl();
});
rhrome.on('copy_text', (m) => {
  if (SIDEBAR) return;
  navigator.clipboard.writeText(m.text).then(
    () => toast(`Copied: ${m.text}`),
    () => toast('Could not copy'),
  );
  editing = false;
  els.address.blur();
});

// ── Find in page ────────────────────────────────────────────
// A slim row under the toolbar; the engine highlights matches in the page.
const find = (() => {
  const bar = document.getElementById('findbar');
  if (!bar) return null;
  const input = h('input', { type: 'text', spellcheck: 'false', autocomplete: 'off', placeholder: 'Find on page', 'aria-label': 'Find on page' });
  const count = h('span', { class: 'find-count' });
  const btn = (ic, title, fn) => {
    const b = h('button', { class: 'icon-btn find-btn', title }, icon(ic));
    b.addEventListener('click', fn);
    return b;
  };
  let caseSensitive = false;
  const caseBtn = h('button', { class: 'find-case', title: 'Match case', 'aria-pressed': 'false', text: 'Aa' });
  caseBtn.addEventListener('click', () => {
    caseSensitive = !caseSensitive;
    caseBtn.classList.toggle('on', caseSensitive);
    caseBtn.setAttribute('aria-pressed', String(caseSensitive));
    search();
    input.focus();
  });
  const prev = btn('chevron-down', 'Previous match (Shift+Enter)', () => step(false));
  prev.classList.add('up');
  const next = btn('chevron-down', 'Next match (Enter)', () => step(true));
  const close = btn('close', 'Close (Esc)', () => hide());
  bar.append(h('div', { class: 'find-box' }, icon('search'), input, count, caseBtn), prev, next, close);

  let timer = 0;
  let open = false;
  function search() {
    clearTimeout(timer);
    timer = setTimeout(() => rhrome.send('find', { text: input.value, case_sensitive: caseSensitive }), 120);
  }
  function step(forward) {
    if (!input.value) return;
    rhrome.send('find_next', { forward });
  }
  function show(stepDir) {
    if (!open) {
      open = true;
      bar.hidden = false;
      reportMetrics();
      if (input.value) search();
    } else if (stepDir !== undefined && stepDir !== null) {
      step(stepDir);
    }
    // The toolbar view gets keyboard focus from Windows a moment after this message, so
    // focus again once it has it.
    const grab = () => {
      if (!open) return;
      input.focus();
      input.select();
    };
    grab();
    window.addEventListener('focus', grab, { once: true });
    setTimeout(grab, 60);
    setTimeout(grab, 200);
  }
  function hide() {
    if (!open) return;
    open = false;
    bar.hidden = true;
    count.textContent = '';
    bar.classList.remove('none');
    reportMetrics();
    rhrome.send('find_close');
  }
  input.addEventListener('input', search);
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      step(!e.shiftKey);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      hide();
    }
  });
  rhrome.on('find_show', (m) => !SIDEBAR && show(m.step));
  rhrome.on('find_result', (m) => {
    if (!open) return;
    const none = !!input.value && m.count === 0;
    bar.classList.toggle('none', none);
    count.textContent = !input.value ? '' : m.count ? `${m.active || 0} / ${m.count}` : 'No matches';
  });
  return { hide, get open() { return open; } };
})();
rhrome.on('download_started', () => !SIDEBAR && flyout('downloads', els.downloads));

window.addEventListener('keydown', (e) => {
  // Keep browser shortcuts inside the chrome from triggering page-like behaviour.
  if (e.key === 'F5' || (e.ctrlKey && e.key.toLowerCase() === 'r')) e.preventDefault();
});
document.addEventListener('contextmenu', (e) => {
  if (e.target !== els.address) e.preventDefault();
});

rhrome.request('ready').then((info) => {
  applySettings(info.settings);
  if (info.private) document.documentElement.dataset.private = '';
});
