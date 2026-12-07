// Welcome to Rhrome: shown once on first run and after updating to a new major version.
// A short tour, how Rhrome should look, default browser, import. Every step can be skipped
// and everything here is also in Settings.
'use strict';

const main = document.getElementById('main');
let step = 0;
let s = null; // settings working copy
let info = { default: false, registered: false };
let sources = null;
let engines = []; // the built-in search engines and the user's own

const STEPS = ['Welcome', 'Your style', 'Search engine', 'Default browser', 'Your data', 'Ready'];

const BENEFITS = [
  ['shield-check', 'Ads and trackers blocked', 'Rhrome Shield works out of the box, with uBlock Origin–style lists.'],
  ['cookie', 'Privacy by default', 'Third-party cookies blocked, no telemetry, everything stays on this PC.'],
  ['music', 'Music and video hub', 'Control what plays in any tab, with a volume per site.'],
  ['tabs', 'Tabs your way', 'On top or in a sidebar, with pinned sites and a find bar.'],
  ['sun', 'Make it yours', 'Nine palettes, accent colours, fonts, backgrounds and widgets.'],
  ['key', 'Passwords and scripts', 'An encrypted password manager and userscripts per site.'],
];

function save() {
  return rhrome.request('set_settings', { settings: s }).catch(() => {});
}

function dots() {
  return h('div', { class: 'wl-dots' }, ...STEPS.map((_, i) => h('span', { class: i === step ? 'on' : i < step ? 'done' : '' })));
}

function nav(primaryLabel, onPrimary, opts = {}) {
  const row = h('div', { class: 'wl-nav' });
  if (step > 0) {
    const back = h('button', { class: 'btn ghost', text: 'Back' });
    back.addEventListener('click', () => go(step - 1));
    row.append(back);
  } else {
    row.append(h('span'));
  }
  const right = h('div', { class: 'wl-nav-r' });
  if (opts.skip) {
    const skip = h('button', { class: 'btn ghost', text: opts.skip });
    skip.addEventListener('click', () => go(step + 1));
    right.append(skip);
  }
  const p = h('button', { class: 'btn primary', text: primaryLabel });
  p.addEventListener('click', onPrimary);
  right.append(p);
  row.append(right);
  return row;
}

function choice(options, value, onPick) {
  const el = h('div', { class: 'wl-choice' });
  for (const [v, label, ic] of options) {
    const b = h('button', { class: v === value ? 'on' : '' }, icon(ic, { size: 22 }), h('span', { text: label }));
    b.addEventListener('click', () => {
      for (const x of el.children) x.classList.toggle('on', x === b);
      onPick(v);
    });
    el.append(b);
  }
  return el;
}

function screen() {
  switch (step) {
    case 0:
      return [
        langSwitch(),
        h('div', { class: 'wl-hero' },
          h('div', { class: 'wl-name' }, h('img', { src: '/_/logo.svg', alt: '' }), h('span', { class: 'wl-word', text: 'Rhrome' })),
          h('h1', { text: 'Welcome to Rhrome' }),
          h('div', { class: 'wl-motto', text: 'Go with the current.' }),
          h('p', { text: 'A calm, fast browser that keeps your data to yourself. Here is what it does, then a few quick choices.' })),
        h('div', { class: 'wl-grid' }, ...BENEFITS.map(([ic, t, d]) => h('div', { class: 'wl-card' }, h('div', { class: 'wl-ic' }, icon(ic, { size: 20 })), h('div', { class: 't', text: t }), h('div', { class: 'd', text: d })))),
        nav("Let's go", () => go(1)),
      ];
    case 1:
      return styleStep();
    case 2:
      return searchStep();
    case 3: {
      const status = info.default ? h('div', { class: 'wl-ok' }, icon('check', { size: 18 }), h('span', { text: 'Rhrome is your default browser.' })) : null;
      const make = h('button', { class: 'btn primary wl-big' }, icon('globe', { size: 18 }), h('span', { text: 'Make Rhrome the default browser' }));
      make.addEventListener('click', () => {
        rhrome.request('make_default_browser').then(() => setTimeout(refreshDefault, 4000));
      });
      return [
        h('h2', { text: 'Use Rhrome for every link?' }),
        h('p', { class: 'wl-sub', text: 'Links from other apps (mail, messengers, documents) will open in Rhrome. Windows asks you to confirm in its own settings.' }),
        status || h('div', { class: 'wl-center' }, make),
        h('p', { class: 'wl-later' }, icon('info', { size: 14 }), h('span', { text: 'You can do this any time in Settings → General → Default browser.' })),
        nav('Next', () => go(4), { skip: info.default ? null : 'Not now' }),
      ];
    }
    case 4: {
      const list = h('div', { class: 'wl-sources' });
      const fill = () => {
        list.replaceChildren();
        if (sources === null) return list.append(h('div', { class: 'wl-muted', text: 'Looking for browsers…' }));
        const useful = sources.filter((x) => x.counts.bookmarks + x.counts.history > 0);
        if (!useful.length) return list.append(h('div', { class: 'wl-muted', text: 'No other browsers with data were found on this PC.' }));
        for (const src of useful) {
          const btn = h('button', { class: 'btn', text: 'Import' });
          btn.addEventListener('click', async () => {
            btn.disabled = true;
            btn.textContent = i18n.tr('Importing…');
            try {
              const r = await rhrome.request('import_run', { id: src.id, bookmarks: true, history: true, engines: true, to_bar: true, bar_name: i18n.tr('Bookmarks bar') });
              btn.replaceWith(h('span', { class: 'wl-done-chip' }, icon('check', { size: 14 }), h('span', { text: `${r.bookmarks + r.history} items` })));
            } catch (e) {
              btn.disabled = false;
              btn.textContent = e.message;
            }
          });
          list.append(h('div', { class: 'wl-src' }, h('div', { class: 'wl-src-m' }, h('div', { class: 't', translate: 'no', text: `${src.browser} · ${src.profile}` }), h('div', { class: 'd', text: `${src.counts.bookmarks} bookmarks, ${src.counts.history} history` })), btn));
        }
      };
      fill();
      if (sources === null) {
        rhrome.request('import_sources').then((l) => {
          sources = l || [];
          fill();
        });
      }
      return [
        h('h2', { text: 'Bring your bookmarks and history?' }),
        h('p', { class: 'wl-sub', text: 'From another browser on this PC. It stays as it is and can stay open.' }),
        list,
        h('p', { class: 'wl-later' }, icon('info', { size: 14 }), h('span', { text: 'You can import later whenever you like: Settings → General → Import, or the import button in Bookmarks.' })),
        nav('Next', () => go(5), { skip: 'Skip' }),
      ];
    }
    default:
      return [
        h('div', { class: 'wl-hero' }, h('div', { class: 'wl-check' }, icon('check', { size: 34 })), h('h1', { text: 'All set' }), h('p', { text: 'Enjoy Rhrome. Press Ctrl+T for a new tab, Ctrl+F to find on a page, and look for the music button while something plays.' })),
        h('label', { class: 'wl-opt' }, switchInput(s.general.whats_new !== false, (v) => {
          s.general.whats_new = v;
          save();
        }, { label: 'Show what’s new after each update' }), h('span', null, h('b', { text: 'Show what’s new after each update' }), h('small', { text: 'A short page once per update. You can change this in Settings → General.' }))),
        nav('Start browsing', finish),
      ];
  }
}

const PALETTES = [
  ['rhrome', 'Rhrome', '#2f7de1', '#e9eff5'],
  ['washi', 'Washi', '#b07a3c', '#f1ede6'],
  ['matcha', 'Matcha', '#4f8a4b', '#e9efe6'],
  ['sumi', 'Sumi', '#333333', '#eeeeee'],
  ['sakura', 'Sakura', '#d0607b', '#f6ecee'],
  ['fuji', 'Fuji', '#8a63d2', '#eeebf6'],
  ['umi', 'Umi', '#14919b', '#e6f1f1'],
  ['kohaku', 'Kohaku', '#d9822b', '#f6eee2'],
  ['yoru', 'Yoru', '#5b6cf0', '#e7e9f2'],
];

// A choice shows at once: the page restyles itself (and the waves behind it take the new
// colour), and the browser saves it and restyles its own windows.
function restyle() {
  theme.apply(s);
  save();
}

// A small browser drawn with the current tokens: it changes with every choice.
function livePreview() {
  return h('div', { class: 'wl-demo' },
    h('div', { class: 'theme-preview', 'aria-hidden': 'true' },
      h('div', { class: 'tp-tabs' }, h('span', { class: 'tp-tab on' }, h('i'), h('b')), h('span', { class: 'tp-tab' }, h('i'), h('b'))),
      h('div', { class: 'tp-bar' }, h('span', { class: 'tp-dot' }), h('span', { class: 'tp-dot' }), h('span', { class: 'tp-url' }, h('i'), h('b')), h('span', { class: 'tp-btn' })),
      h('div', { class: 'tp-page' },
        h('div', { class: 'tp-card' }, h('b'), h('i'), h('i', { class: 'short' }), h('span', { class: 'tp-cta' })),
        h('div', { class: 'tp-side' }, h('span', { class: 'tp-chip on' }), h('span', { class: 'tp-chip' }), h('span', { class: 'tp-toggle' })))),
    h('div', { class: 'wl-demo-cap', text: 'Live preview' }));
}

// Which search engine the address bar uses for what is not an address. Google is the default;
// picking one (or just pressing Next here) counts as the user's own choice.
function searchStep() {
  const sr = s.search;
  const shown = engines.filter((e) => !['wikipedia', 'github'].includes(e.id));
  const grid = h('div', { class: 'wl-engines' });
  for (const e of shown) {
    const b = h('button', { class: sr.engine === e.id ? 'on' : '', dataset: { id: e.id }, translate: 'no' },
      h('span', { class: 'wl-eng-name', text: e.name }),
      e.keyword ? h('span', { class: 'wl-eng-kw', text: e.keyword }) : null);
    b.addEventListener('click', () => {
      sr.engine = e.id;
      sr.engine_chosen = true;
      for (const x of grid.children) x.classList.toggle('on', x === b);
      save();
    });
    grid.append(b);
  }
  return [
    h('h2', { text: 'Which search engine do you prefer?' }),
    h('p', { class: 'wl-sub', text: 'Used when you type something that isn’t an address. You can change it any time in Settings → Search engine.' }),
    grid,
    h('p', { class: 'wl-later' }, icon('info', { size: 14 }), h('span', { text: 'Type a keyword like @w before a search to use another engine just once.' })),
    nav('Next', () => {
      sr.engine_chosen = true;
      save();
      go(3);
    }),
  ];
}

function styleStep() {
  const a = s.appearance;
  const marks = (row, test) => {
    for (const x of row.children) x.classList.toggle('on', test(x));
  };
  const modes = choice([['light', 'Light', 'sun'], ['dark', 'Dark', 'moon'], ['system', 'Like Windows', 'window']], a.theme, (v) => {
    a.theme = v;
    restyle();
  });
  const pals = h('div', { class: 'wl-pals' });
  for (const [id, label, accent, bg] of PALETTES) {
    const b = h('button', { class: a.palette === id ? 'on' : '', title: label, dataset: { id } },
      h('span', { class: 'chip', style: { background: `linear-gradient(135deg, ${bg} 50%, ${accent} 50%)` } }),
      h('span', { text: label }));
    b.addEventListener('click', () => {
      a.palette = id;
      // A palette brings its own accent colour (Sumi is plain graphite: it keeps yours).
      if (accent !== '#333333') a.accent = accent;
      marks(pals, (x) => x.dataset.id === id);
      marks(accents, (x) => x.dataset.c === a.accent.toLowerCase());
      restyle();
    });
    pals.append(b);
  }
  const accents = accentRow(a, restyle);
  return [
    h('h2', { text: 'How should Rhrome look?' }),
    h('p', { class: 'wl-sub', text: 'You can change all of this later in Settings → Appearance.' }),
    h('div', { class: 'wl-style' },
      h('div', { class: 'wl-style-controls' },
        h('div', { class: 'wl-label', text: 'Theme' }),
        modes,
        h('div', { class: 'wl-label', text: 'Palette' }),
        pals,
        h('div', { class: 'wl-label', text: 'Accent colour' }),
        accents,
        h('div', { class: 'wl-label', text: 'Tabs' }),
        choice([['top', 'On top', 'tabs'], ['side', 'In a sidebar', 'sidebar']], a.tab_layout || 'top', (v) => {
          a.tab_layout = v;
          save();
        })),
      livePreview()),
    nav('Next', () => go(2)),
  ];
}

// Interface language right on the first screen: like Windows, English or Russian.
function langSwitch() {
  const g = s.general;
  const row = h('div', { class: 'wl-lang' }, icon('globe', { size: 14 }));
  for (const [v, label] of [['auto', 'Like Windows'], ['en', 'English'], ['pt', 'Português'], ['ru', 'Русский']]) {
    const b = h('button', { class: (g.language || 'auto') === v ? 'on' : '', text: label, translate: v === 'auto' ? null : 'no' });
    b.addEventListener('click', () => {
      if ((g.language || 'auto') === v) return;
      g.language = v;
      // The page reloads itself in the new language once the browser confirms.
      save();
    });
    row.append(b);
  }
  return row;
}

function accentRow(a, restyleFn) {
  const colors = ['#2f7de1', '#14919b', '#2e9d6a', '#d9822b', '#e5484d', '#db2777', '#7a5af5', '#4b5563'];
  const row = h('div', { class: 'wl-accents' });
  for (const c of colors) {
    const b = h('button', { class: a.accent.toLowerCase() === c ? 'on' : '', style: { background: c }, title: c, dataset: { c } }, icon('check', { size: 14 }));
    b.addEventListener('click', () => {
      a.accent = c;
      for (const x of row.children) x.classList.toggle('on', x === b);
      restyleFn();
    });
    row.append(b);
  }
  return row;
}

function refreshDefault() {
  return rhrome.request('default_browser_status').then((r) => {
    info = r || info;
    if (step === 3) render();
  });
}

// The tour has its own window: finishing closes it (the browser window is already open).
function finish() {
  rhrome.request('welcome_done');
}

function go(n) {
  step = Math.max(0, Math.min(STEPS.length - 1, n));
  if (step === 3) refreshDefault();
  render();
}

// The living background, created once and kept across steps.
let bg = null;
function render() {
  if (!bg) {
    bg = wavesCanvas();
    bg.classList.add('wl-bg');
    document.body.prepend(bg, h('div', { class: 'wl-veil', 'aria-hidden': 'true' }));
  }
  main.replaceChildren(h('div', { class: 'wl' }, h('div', { class: 'wl-panel', key: step }, dots(), ...screen().filter(Boolean))));
}

bootPage(() => {
  rhrome.request('get_settings').then((p) => {
    s = structuredClone(p.settings);
    engines = p.engines || [];
    // rhrome://welcome/#3 opens a given step (links from Settings, checks).
    const n = Number(location.hash.slice(1));
    if (n > 0) step = Math.min(STEPS.length - 1, n);
    refreshDefault();
    render();
  });
});
