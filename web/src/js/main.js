// Landing: a fast, shuffled cut through every project image, seen through the
// mark. Frames are decoded off the main thread a couple of dozen ahead and
// drawn to a canvas on the display's own clock, so a cut never waits on a
// decode; if the next frame is not ready the current one simply holds.
// At rest, a click dives in by itself (with a modifier, it opens the project
// on screen, as a link).
//
// Scrolling dives into the mark, like the Marvel intro run backwards: the mark
// comes at you (on a log scale, so every stretch of the approach takes as long)
// through the gap between the M and the A, until its edges pass the edges of
// the screen and the pictures fill it, the cut running on all the while (with
// `land`, it slows instead and stops on one picture); the pictures, further
// back, grow a little less than the mark does. Reduced motion skips the dive.
// Landed, scrolling on reads the studio (landing.njk): the picture scrolls
// away above it. Past the footer the landing starts over: the footer scrolls
// up off the mark at rest, the film playing in it, and scrolling on dives
// again, without end. An offering's page runs on into the next offering's in
// the same way, and a project's into the next project (below).
// (v2's glass stays a single screen.)
//
// Keys on the landing page: H opens the tweak panel (the mark is drawn from
// parameters, see mark.js), A inverts the mask, S swaps black for white.
// Anywhere: G shows the grid, C steps through the colour palettes, D puts
// the type's colour in the accent's place, and T and B step through the
// typography round's heading and body faces (the type tester).

// The modules come from the same build as this script: its address carries
// the build's stamp (base.njk), and so do theirs.
const build = new URL(import.meta.url).search;
const [
  { DEFAULTS, UNITS, buildMark, markShape, paintMark, paintInfo, diveFocus, toDataUrl },
  { GLASS_DEFAULTS, createGlass },
  { createFeed, typeface },
] = await Promise.all([import(`./mark.js${build}`), import(`./glass.js${build}`), import(`./feed.js${build}`)]);

// The type tester (/typography/tester.js): the typography round's heading and
// body faces tried on the site's own text, an Aa button (bottom left) for its
// panel, T and B to step through them. Only on our own machines: the round's
// fonts are licensed to the desktop, kept out of the repo and off the live site
// (2026-12-06).
const LOCAL = /^(localhost|127\.0\.0\.1|\[::1\])$|\.local$/.test(location.hostname);
const tester = LOCAL
  ? import(`/typography/tester.js${build}`)
    .then((m) => m.start())
    .catch((e) => { console.error('[type tester]', e); return null; })
  : null;

// The colour tester (colours.js): the site's colours tried on its pages, a
// round button beside the Aa. On our own machines, and anywhere with ?colours=1
// (kept in this browser; ?colours=0 puts it away). It works on the H panel's
// colours (`colourState`, set where those are read, below).
const COLOURS_ON = (() => {
  const q = new URLSearchParams(location.search).get('colours');
  try {
    if (q === '0') localStorage.removeItem('smash-colours-on');
    else if (q !== null) localStorage.setItem('smash-colours-on', '1');
    return LOCAL || localStorage.getItem('smash-colours-on') === '1';
  } catch { return LOCAL; }
})();
let colourState = null; // { params, save }

// The site's mark: thinner slots, rounder bends, square ends set further in
// than mark.js's own (which the identity pages keep).
const MARK_DEFAULTS = { ...DEFAULTS, stroke: 12, corner: 16, caps: 'square', inset: 59 };

const AHEAD = 24;
const PARALLEL = 6;
const HOLD = 3000; // ms per image just before the dive lands
// The cut's tempo set by the scroll: at rest, slow, each picture fading into
// the next; the further into the dive, and the faster the scroll, the quicker,
// up to the cut's own speed (params.speed), hard cuts. (Jonas, 2026-12-06.)
const AT_REST = 1700; // ms a picture stays with the page still at the mark
const FADE = 800; // ms a picture takes to fade in at rest; none once a cut is this quick or quicker:
const CUT_FROM = 260;
// Without auto: the dive cuts to another hero by the scroll, one every
// SCRUB_PX of it (60 was too quick), each at random from those at hand, in
// and out alike (Jonas, 2026-12-06); past SCRUB_END of the dive, the last
// stays, to land on. POOL of them are kept decoded, one fetched for each gone.
const SCRUB_PX = 140;
const SCRUB_END = 0.85;
const POOL = 10;

const DIVE_DEFAULTS = {
  auto: false, // the pictures change by themselves (the tempo below); off, still at rest, a project's hero picked at random as the page opens (landing.njk), and the scroll cuts through the others as it dives in (scrub) (Jonas, 2026-12-06)
  film: false, // the reel (cut from the project films) behind the mark at all; off, the fast cut of every picture runs all the way
  videoFromStart: true, // with the film on: play it behind the mark from the start instead of the opening slideshow
  aperture: false, // on: the opening of /next/ in the dive's place (below), the mark on the grid, opened, not flown into
  fade: 'off', // without the dive, the yellow into the brown: 'mark', round the mark, the bottom row yellow on the brown; 'fold', under the mark (to try, Jonas, 2026-12-16; ?fade= or H)
  dive: true, // off: no zoom, the mark is the top of a plain page and scrolls away with it, and past the studio it comes up again and the page starts over (to try, Jonas, 2026-12-15; ?dive=0 or H)
  length: 2, // screens of scrolling from the mark to the pictures
  overlap: 0, // screens the page is already scrolling before the dive is through
  reel: 0.15, // how far into the dive (of its scroll) the reel takes over from the cut
  vignette: 0.4, // how dark the corners fall once the pictures fill the screen
  parallax: 1.15, // how much the pictures have grown when the mark has passed
  land: false, // slow the cut to a stop as the dive goes in, or let it run on
  light: true, // on the page's ground (white, or warm grey in dark mode), as the projects are (S)
  info: true, // who SMASH is, in rows of the mask along the top and bottom
  infoSize: 0.03, // each row's height, of the screen's (the room round the whole is a slot's width)
  infoGap: 0.012, // between the rows and the mark
};

// The page's colours, from the tweak panel (H): a palette of a ground (the
// page's background), the type on it and an accent, on every page. SMASH's
// own is main.css's; the others are to try. D puts the type's colour in the
// accent's place; C steps through the palettes, those kept in the panel too,
// and ?palette=<name> in the address picks one and keeps it (?palette=smash
// goes back). And the film grain over it all, stronger on the ground than over
// the mark.
// SMASH's own is the brown and yellow again (2026-12-05, Jonas). The grays of
// the CM.SUPPLY period (charcoal and concrete with lavender, coral, lime or
// blue-gray) were taken out on 2026-12-06 (Jonas).
// (SMASH yellow again, 2026-12-06; the soft warm white tried in its place is a palette of its own.)
const SMASH_COLOURS = { ground: '#251a12', ink: '#f3efe8', accent: '#f7be04' };
const PALETTES = {
  smash: { name: 'Brown · Yellow', ...SMASH_COLOURS },
  'brown-white': { name: 'Brown · Warm white', ground: '#251a12', ink: '#f3efe8', accent: '#ece5d8' },
  night: { name: 'Night', ground: '#0e0e0e', ink: '#f3efe8', accent: '#f7be04' },
  signal: { name: 'Signal', ground: '#141211', ink: '#f3efe8', accent: '#ff4d2e' },
  acid: { name: 'Acid', ground: '#1b1f17', ink: '#ece9dc', accent: '#c8f000' },
  ultramarine: { name: 'Ultramarine', ground: '#0f1633', ink: '#eef0f7', accent: '#f7be04' },
  plum: { name: 'Plum', ground: '#221520', ink: '#f5ece6', accent: '#ff8fb1' },
  paper: { name: 'Paper', ground: '#f3efe8', ink: '#1a1715', accent: '#e2462c', page: '#ebe5da' },
  concrete: { name: 'Concrete', ground: '#d9d6cf', ink: '#161616', accent: '#1f3cff', page: '#cfccc5' },
  // Light ones to try against the dark (Jonas, 2026-12-06): a ground, the
  // text and accent on it, and a project page a shade deeper than the ground.
  'light-black': { name: 'Light · Paper · Black', ground: '#f3efe8', ink: '#1a1715', accent: '#1a1715', page: '#ebe5da' },
  'light-yellow': { name: 'Light · Paper · Yellow', ground: '#f3efe8', ink: '#1a1715', accent: '#f7be04', page: '#ebe5da' },
  'light-white': { name: 'Light · White · Black', ground: '#ffffff', ink: '#111111', accent: '#111111', page: '#f2f2f2' },
  mono: { name: 'Mono', ground: '#000000', ink: '#ffffff', accent: '#ffffff' },
};
// A project's page (its own ground, and how much of the project's colour it
// takes) and the links' colour (each project's own, or one for all): main.css's,
// set otherwise only by the colour tester (colours.js).
const PAGE_COLOURS = { page: '#101016', pageTint: 32, linkOwn: true, link: '#f7be04' };
const GROUND_DEFAULTS = { palette: 'smash', ...SMASH_COLOURS, ...PAGE_COLOURS, kept: [], whiteAccent: false, grain: 0.08, grainGround: 0.14 };

const isHex = (c) => /^#[0-9a-f]{6}$/i.test(c ?? '');
const rgb = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)).join(' ');
const lum = (c) => rgb(c).split(' ').map((v) => v / 255)
  .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
  .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
// Light enough that black type reads better on it than white (WCAG contrast):
// so black on the light accents.
const isLight = (c) => (lum(c) + 0.05) / 0.05 >= 1.05 / (lum(c) + 0.05);

// The palettes to pick from: the ones above, then those kept in the panel.
const paletteList = (p) => [
  ...Object.entries(PALETTES).map(([value, c]) => ({ value, ...c })),
  ...(p.kept || []).map((c, i) => ({ value: `kept-${i}`, name: `kept ${i + 1}`, ...c })),
];
function usePalette(p, value) {
  const it = paletteList(p).find((x) => x.value === value);
  if (it) Object.assign(p, { palette: value, ground: it.ground, ink: it.ink, accent: it.accent, page: it.page ?? PAGE_COLOURS.page });
}
function stepPalette(p, dir) {
  const list = paletteList(p);
  const i = list.findIndex((x) => x.value === p.palette);
  usePalette(p, list[i < 0 ? (dir > 0 ? 0 : list.length - 1) : (i + dir + list.length) % list.length].value);
}

function paintGround(p) {
  const root = document.documentElement.style;
  // (Told to the colour tester, so its panel follows C and the H panel.)
  queueMicrotask(() => document.dispatchEvent(new CustomEvent('smash:colours')));
  if (isHex(p?.page) && p.page.toLowerCase() !== PAGE_COLOURS.page) root.setProperty('--page', p.page); else root.removeProperty('--page');
  if (typeof p?.pageTint === 'number' && p.pageTint !== PAGE_COLOURS.pageTint) root.setProperty('--page-tint', `${p.pageTint}%`); else root.removeProperty('--page-tint');
  if (p?.linkOwn === false && isHex(p.link)) root.setProperty('--link-fixed', p.link); else root.removeProperty('--link-fixed');
  for (const [k, v] of [['grain', '--grain'], ['grainGround', '--grain-ground']]) {
    if (typeof p?.[k] === 'number') root.setProperty(v, p[k]);
    else root.removeProperty(v);
  }
  const [ground, ink, accent] = ['ground', 'ink', 'accent'].map((k) => (isHex(p?.[k]) ? p[k].toLowerCase() : SMASH_COLOURS[k]));
  // A light ground: light controls, dark client logos, and SMASH yellow for
  // the words over pictures (an accent as dark as the text would vanish there).
  const light = isLight(ground);
  document.documentElement.classList.toggle('is-light', light);
  if (light) root.setProperty('--over', '#f7be04'); else root.removeProperty('--over');
  const shown = p?.whiteAccent ? ink : accent;
  const meta = document.querySelectorAll('meta[name="theme-color"]');
  if (ground === SMASH_COLOURS.ground && ink === SMASH_COLOURS.ink && shown === SMASH_COLOURS.accent) {
    for (const k of ['--bg', '--ground', '--ink', '--muted', '--line', '--tile', '--accent', '--on-accent']) root.removeProperty(k);
    meta.forEach((m) => m.content = m.dataset.content ?? m.content);
    return;
  }
  root.setProperty('--bg', ground);
  root.setProperty('--ground', ground);
  root.setProperty('--ink', ink);
  root.setProperty('--muted', `rgb(${rgb(ink)} / 0.55)`);
  root.setProperty('--line', `rgb(${rgb(ink)} / 0.14)`);
  root.setProperty('--tile', `color-mix(in oklab, ${ground}, ${ink} 8%)`);
  root.setProperty('--accent', shown);
  root.setProperty('--on-accent', isLight(shown) ? '#111' : '#fff');
  meta.forEach((m) => { m.dataset.content ??= m.content; m.content = ground; });
}

// Settings as stored: only what differs from the defaults. Before palettes, a
// background of one's own was a switch and a colour, the type turning dark or
// light to suit it.
function stored(key) {
  try {
    const s = JSON.parse(localStorage.getItem(key) || '{}');
    if ('ownGround' in s) {
      if (s.ownGround && isHex(s.ground)) Object.assign(s, { palette: 'custom', ink: isLight(s.ground) ? '#111111' : SMASH_COLOURS.ink });
      else delete s.ground;
      delete s.ownGround;
    }
    return s;
  } catch { return {}; }
}
// ?palette=<name>: that palette, kept for the pages after (the landing's store).
{
  const name = new URLSearchParams(location.search).get('palette');
  if (name && PALETTES[name]) {
    const s = stored('smash-mark');
    if (name === 'smash') for (const k of ['palette', 'ground', 'ink', 'accent']) delete s[k];
    else Object.assign(s, { palette: name, ground: PALETTES[name].ground, ink: PALETTES[name].ink, accent: PALETTES[name].accent });
    try { localStorage.setItem('smash-mark', JSON.stringify(s)); } catch {}
  }
}
paintGround(stored('smash-mark'));
// ?dive=0: the landing without the dive (DIVE_DEFAULTS.dive), kept in this
// browser; ?dive=1 goes back. ?fade=mark or ?fade=fold: the yellow into the
// brown (DIVE_DEFAULTS.fade); ?fade=off goes back.
{
  const q = new URLSearchParams(location.search);
  const dive = q.get('dive'), fade = q.get('fade');
  if (dive === '0' || dive === '1' || ['off', 'mark', 'fold'].includes(fade)) {
    const s = stored('smash-mark');
    if (dive === '0') s.dive = false; else if (dive === '1') delete s.dive;
    if (fade === 'off') delete s.fade; else if (fade) s.fade = fade;
    try { localStorage.setItem('smash-mark', JSON.stringify(s)); } catch {}
  }
}

// The Palette folder, in both panels: a palette picked from the list sets the
// three colours, and changing one of them makes them the viewer's own
// ('custom'), which Keep adds to the list. `changed` paints and saves.
function addPalette(pane, params, changed) {
  const f = pane.addFolder({ title: 'Palette' });
  let quiet = false; // the panel catching up, not the viewer
  const sync = () => { quiet = true; pane.refresh(); quiet = false; };
  let list = null;
  const addList = () => {
    list?.dispose();
    const options = Object.fromEntries([...paletteList(params).map((x) => [x.name, x.value]), ['custom', 'custom']]);
    list = f.addBinding(params, 'palette', { label: 'palette (C)', options, index: 0 });
    list.on('change', (e) => {
      if (quiet || e.value === 'custom') return;
      usePalette(params, e.value);
      sync();
      changed();
    });
  };
  addList();
  for (const [k, label] of [['ground', 'background'], ['ink', 'text'], ['accent', 'accent']]) {
    f.addBinding(params, k, { label }).on('change', () => {
      if (quiet) return;
      if (params.palette !== 'custom') { params.palette = 'custom'; sync(); }
      changed();
    });
  }
  f.addBinding(params, 'whiteAccent', { label: 'accent is text (D)' }).on('change', changed);
  f.addButton({ title: 'Keep palette' }).on('click', () => {
    params.kept = [...(params.kept || []), { ground: params.ground, ink: params.ink, accent: params.accent }];
    params.palette = `kept-${params.kept.length - 1}`;
    addList();
    changed();
  });
  f.addButton({ title: 'Forget kept palettes' }).on('click', () => {
    if (params.palette.startsWith('kept-')) params.palette = 'custom';
    params.kept = [];
    addList();
    changed();
  });
  f.addButton({ title: 'Copy palette' }).on('click', () => navigator.clipboard?.writeText(JSON.stringify({ ground: params.ground, ink: params.ink, accent: params.accent }, null, 2)));
  return addList; // after a reset, the list again
}


// The tweak panel stays open from page to page, once opened (for this tab).
const paneWasOpen = () => { try { return sessionStorage.getItem('smash-pane') === '1'; } catch { return false; } };
const remember = (open) => { try { open ? sessionStorage.setItem('smash-pane', '1') : sessionStorage.removeItem('smash-pane'); } catch {} };

const stage = document.querySelector('[data-stage]');
const framesEl = document.getElementById('frames');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const typing = (e) => e.target.closest?.('input, select, textarea, [contenteditable], dialog');
const clamp01 = (v) => Math.min(1, Math.max(0, v));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => 0.5 - Math.cos(Math.PI * t) / 2; // the aperture's: even, soft at both ends
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

if (stage && framesEl) {
  const slide = stage.querySelector('.slide');
  const poster = slide.querySelector('img');
  const posterSlug = stage.pathname.split('/').at(-2);
  const canvas = document.createElement('canvas');
  slide.append(canvas);

  // v2 draws the mark as liquid glass in WebGL; v1 (and v2 without WebGL 2)
  // draws it on a 2D canvas, over the picture.
  const glass = stage.dataset.renderer === 'glass' ? createGlass(canvas) : null;
  const ctx = glass ? null : canvas.getContext('2d');
  const mask = glass ? null : document.createElement('canvas');
  const mctx = mask?.getContext('2d');
  const dives = stage.dataset.renderer !== 'glass'; // v2 stays one screen, even without WebGL 2
  let studio = () => {}; // to the studio, under the logo (below)
  if (glass) {
    slide.classList.add('is-glass');
    poster.decode().then(() => { if (!current) glass.setImage(poster); }).catch(() => {});
  }
  const STORE = glass ? 'smash-mark-v2' : 'smash-mark';
  const BASE = glass ? { ...MARK_DEFAULTS, ...GLASS_DEFAULTS, ...GROUND_DEFAULTS } : { ...MARK_DEFAULTS, ...DIVE_DEFAULTS, ...GROUND_DEFAULTS };

  // Settings are a per-viewer convenience; the page works without them.
  const params = { ...BASE, ...stored(STORE) };
  // Only what differs from the defaults is kept, so a default changed later
  // still reaches whoever has not touched that setting.
  const save = () => {
    const changed = Object.fromEntries(Object.entries(params).filter(([k, v]) => v !== BASE[k]));
    try { localStorage.setItem(STORE, JSON.stringify(changed)); } catch {}
  };
  colourState = { params, save };

  let slow = reducedMotion.matches;
  reducedMotion.addEventListener('change', () => {
    slow = reducedMotion.matches;
    if (!slow) loadMedia();
    fit();
  });
  // The rows' words are in the page (for screen readers too); the email's link
  // lies over its painted letters.
  const rowEls = [...document.querySelectorAll('[data-info] [data-row]')];
  const infoRows = rowEls.map((p) => p.textContent.trim());
  const infoIcons = rowEls.map((p) => (p.dataset.icons || '').split(' ').filter(Boolean)); // drawn after the words
  const mails = [...document.querySelectorAll('[data-mail]')]; // links over their painted words
  let infoReady = false; // the typeface has loaded
  const trackEl = document.querySelector('[data-track]');
  const loopEl = document.querySelector('[data-loop]'); // past the footer, where the landing starts over

  // ---- the mark ---------------------------------------------------------

  let shape = null; // the mark laid out for the current size (v1)
  let focus = null; // where the dive goes, and how far it zooms
  let dirty = true; // the canvas needs drawing
  let maskDirty = true; // and the mark with it (not on every cut)
  let lastShape = '';
  function drawMark() {
    const W = slide.clientWidth, H = slide.clientHeight;
    document.body.classList.toggle('light', params.light);
    if (glass) {
      const g = Object.fromEntries(Object.keys(GLASS_DEFAULTS).map((k) => [k, params[k]]));
      glass.set({ ...g, light: params.light, bg: params.light ? [1, 1, 1] : [0, 0, 0] });
      const shape = JSON.stringify([params, W, H].map((x, i) => (i ? x : { ...x, ...Object.fromEntries(Object.keys(GLASS_DEFAULTS).map((k) => [k, 0])), speed: 0, paused: 0, light: 0 })));
      // The distance field only needs rebuilding when the shape changes.
      if (shape !== lastShape) { lastShape = shape; glass.setMask(buildMark(params, W, H), W, H); }
      return;
    }
    shape = markShape(params, W, H);
    if (!params.info) mails.forEach((m) => { m.hidden = true; });
    focus = diveFocus(params, shape);
    ap = aperture() ? placeAperture(W, H) : null; // and the rows of text round it
    document.body.classList.toggle('is-aperture', !!ap);
    document.body.classList.toggle('is-flat', flat());
    document.body.classList.toggle('fade-mark', flat() && params.fade === 'mark');
    document.body.classList.toggle('fade-fold', flat() && params.fade === 'fold');
    // Where the bottom row starts: the fade round the mark is brown by then (main.css).
    const contact = shape.rows?.[1];
    if (contact) stage.style.setProperty('--contact', `${contact.y}px`); else stage.style.removeProperty('--contact');
    document.body.style.setProperty('--dive', ap ? APERTURE_LENGTH : params.length);
    track();
    frame();
    dirty = maskDirty = true;
    // Until the canvas has a picture, the poster is masked with CSS (with the
    // aperture, not shown: a moment of the ground).
    if (!current) {
      const url = ap ? 'linear-gradient(transparent, transparent)' : toDataUrl(buildMark(params, W, H));
      slide.style.webkitMaskImage = url;
      slide.style.maskImage = url;
    }
    slide.classList.add('is-set'); // drawn with the viewer's settings
  }

  // ---- the aperture -----------------------------------------------------
  // The opening of /next/ (Jonas, 2026-10-15: "the landing page treatment of
  // the mask, how it changes when zooming in and what it looks like"), in the
  // dive's place. The original mark (mark.js's own measures, not the site's
  // thinner slots), its slots as wide as the stems between them (Jonas: "lets
  // have stems and gaps be same width"), stands on the page's ground, the
  // whole block across the full width, margin to margin as the rows of text
  // are (Jonas: "use the full width"), between the rows, at most twice as
  // tall as its own proportions; the film shows only in its slots. Scrolling, a
  // screen and a half in all, two things at once:
  //   1. door (the first quarter): every closed slot end runs out through the
  //      edge, and the rows of text go;
  //   2. open (all the way, from the first step: Jonas wants to see the
  //      stems thin as it zooms): the block grows to the screen's edges as
  //      its slots widen until they meet, and nothing of the ground is left.
  // Not with the glass: it dives as before.
  const PITCH = 52; // slot centre to slot centre, of the block's 552 units
  const REST = PITCH / 2; // the slots' width at rest: as wide as the stems
  const MET = PITCH + 2; // and when they meet
  const APERTURE_LENGTH = 1.5; // screens of scrolling
  const aperture = () => dives && !glass && params.aperture;
  const flat = () => dives && !params.dive; // no dive: a plain page (DIVE_DEFAULTS.dive)
  let ap = null; // the mark's place at rest
  const probe = document.createElement('div');
  probe.style.cssText = 'position:absolute;visibility:hidden;height:0';
  const px = (v) => { probe.style.width = v; document.body.append(probe); const w = probe.getBoundingClientRect().width; probe.remove(); return w; };
  function placeAperture(W, H) {
    // What shows, across the screen with a stem's width of ground at each
    // side, and over, under and between the rows of text and the mark
    // (Jonas: "the side margins should be same as the stem width", "the
    // sides and top and bottom"):
    // upright, the slots (the block's plain edge past them is the ground);
    // inverted, the whole block (with the slots alone, the edges "seem
    // cropped"), its plain edges trimmed to a stem's width too.
    const plain = 42 - REST / 2; // the block's plain edge, past the outer slots, of its 552 units
    const edge = params.invert ? plain - REST : plain; // of it, unseen at each side
    const k = W / (UNITS.w - 2 * edge + 2 * REST); // px to the block's unit, across the screen
    const fx = REST * k, field = W - 2 * fx;
    const w = UNITS.w * k;
    // Top to bottom: a stem, a row, a quarter of a stem (Jonas: "the margin
    // between the sentences and the word sign can be reduced to half", then
    // "a bit less still, and the letters can just extend": the rows taller by
    // what the gap gives up), the mark, a quarter of a stem, a row, a stem;
    // the mark at most twice as tall as its own proportions, and the whole
    // centred if that leaves room over.
    const rows = params.info ? shape.rows : [];
    const gap = fx / 4;
    for (const r of rows) r.h += fx / 4;
    const rh = rows.reduce((sum, r) => sum + r.h + gap, 0);
    const h = Math.max(1, Math.min(H - 2 * fx - rh, (2 * w * UNITS.h) / UNITS.w));
    let at = (H - h - rh) / 2;
    if (rows[0]) { rows[0].y = at; at += rows[0].h + gap; }
    const y = at;
    if (rows[1]) rows[1].y = y + h + gap;
    for (const r of rows) { r.x = fx; r.w = field; }
    return { W, H, w, h, x: fx - (edge * w) / UNITS.w, y, fx, field };
  }

  // The mask at view.door and view.open: the film in the slots, across their
  // columns, the block growing to the screen. Inverted (A, Jonas: "can i
  // invert the landing page image mask too?"), the film is in the stems and
  // the slots are the ground: they thin away instead, as the stems do upright.
  function paintAperture(c) {
    const { W, H, w, h, x, y, fx, field } = ap;
    const { door, open } = view;
    const inverted = params.invert;
    c.fillStyle = c.strokeStyle = '#fff';
    if (open >= 1) { c.fillRect(0, 0, W, H); return; } // the film alone
    const x0 = lerp(x, -2, open), y0 = lerp(y, -2, open);
    const bw = lerp(w, W + 4, open), bh = lerp(h, H + 4, open);
    const stroke = inverted ? REST * (1 - open) : REST + (MET - REST) * open;
    const p = { ...DEFAULTS, stroke, corner: (10 * stroke) / 20, inset: 42 * (1 - door), fit: 'stretch', padding: 0, info: false };
    const s = markShape(p, bw, bh);
    c.save();
    c.beginPath();
    c.rect(x0, y0, bw, bh);
    c.clip();
    // The film only across the slots' columns until they open, then out to the screen's edges.
    const cl = lerp(fx, -2, open), cr = lerp(fx + field, W + 2, open);
    c.beginPath();
    c.rect(cl, 0, cr - cl, H);
    c.clip();
    c.translate(x0, y0);
    if (inverted) {
      c.fillRect(0, 0, bw, bh);
      c.globalCompositeOperation = 'destination-out';
    }
    c.lineCap = 'butt';
    c.lineJoin = s.join;
    c.lineWidth = s.stroke;
    c.stroke(new Path2D(s.d));
    // The same slots with square bends, at the strength of the opening: the
    // ground outside each S's rounded turn thins away with the bars.
    if (open > 0 && !inverted) {
      c.globalAlpha = open;
      c.lineJoin = 'miter';
      c.stroke(new Path2D(markShape({ ...p, corner: 0 }, bw, bh).d));
      c.globalAlpha = 1;
    }
    c.beginPath();
    for (const [dx, dy, r = s.stroke / 2] of s.dots) { c.moveTo(dx + r, dy); c.arc(dx, dy, r, 0, Math.PI * 2); }
    c.fill();
    // The outer bars thin from outside too, until they are gone.
    const edge = inverted ? 0 : 17 * open * s.sx;
    if (edge > 0) { c.fillRect(0, 0, edge, bh); c.fillRect(bw - edge, 0, edge, bh); }
    c.restore();
  }

  // ---- the dive ---------------------------------------------------------

  // Scroll position (0 at the mark, 1 at the pictures), eased toward on each
  // frame so a mouse wheel's steps glide like a trackpad.
  let target = 0;
  let over = 0; // px scrolled past the dive, into the project
  let under = false; // and the pictures scrolled out of sight: the cut rests
  const intro = document.querySelector('.about-intro-wrap'); // its headline shows the film
  const introHead = intro?.querySelector('h2');
  const landedLogo = document.querySelector('[data-landed-logo]');
  const view = { t: 0, e: 0, s: 1, x: 0, y: 0, image: 1, fade: 0, door: 0, open: 0 };
  // Reveal the logo with the About headline: both start at the fold and
  // finish together. Keep a pinned interval before the page covers it.
  // How far the About scrolls up from the fold while the logo comes in:
  const logoDistance = (box) => {
    const headlineEnd = introHead ? introHead.getBoundingClientRect().bottom - box.top : box.height;
    const room = innerHeight - 2 * (landedLogo.offsetTop + landedLogo.offsetHeight);
    return Math.max(1, Math.min(headlineEnd, room));
  };
  const syncLogo = (tail) => {
    if (!landedLogo || !intro) return;
    if (tail) {
      landedLogo.classList.remove('is-visible');
      landedLogo.inert = true;
      return;
    }
    const box = intro.getBoundingClientRect();
    const progress = Math.min(1, Math.max(0, (innerHeight - box.top) / logoDistance(box)));
    landedLogo.style.setProperty('--logo-progress', progress);
    landedLogo.classList.toggle('is-visible', progress > 0);
    // A covered logo stays behind the page, without a hidden tab stop.
    landedLogo.inert = progress === 0; // over the page now, so never covered (main.css)
  };

  // Where the dive is through: `overlap` screens past the end of the track,
  // so the page below has begun to scroll up while the mark is still passing.
  const diveEnd = () => trackEl.offsetHeight - innerHeight + params.overlap * innerHeight;
  // The height of the studio's foot, its fade into the picture (main.css .about::after).
  const aboutEl = document.querySelector('.about');
  const footFade = () => (aboutEl ? parseFloat(getComputedStyle(aboutEl, '::after').height) || 0 : 0);
  let diveLength = 0; // px, as track() last measured it

  function track() {
    if (!trackEl) return;
    // A screen past the footer is the top of the page again, the same mark at
    // rest on the screen: go there, and whatever was scrolled beyond, on into
    // the dive. (Instant: main.css scrolls smoothly otherwise.)
    const at = loopEl ? loopEl.getBoundingClientRect().top + scrollY : Infinity;
    if (scrollY >= at) scrollTo({ top: scrollY - at, behavior: 'instant' });
    // The footer going up: under it, the mark at rest again, the film in it.
    // It was still covered a moment ago, so the dive comes back out at once:
    // as soon as the studio's foot, which fades into it, comes up (not when
    // the fade is past, which showed the fade over plain brown and then the
    // picture all at once: Jonas, 2026-12-06).
    const tail = scrollY + innerHeight > at - footFade();
    const max = trackEl.offsetHeight - innerHeight;
    const end = diveEnd();
    diveLength = end;
    // At fractional zoom innerHeight is rounded, and the real end can fall a
    // pixel short: the last pixel counts as the end.
    target = flat() || tail || end <= 0 ? 0 : scrollY >= end - 1 ? 1 : Math.max(0, scrollY / end);
    // Without the dive the mark lies at the top of the page (main.css .is-flat)
    // and scrolls away with it; under the studio's foot it lies again where
    // the page starts over, so it comes up from below and the jump to the top
    // above lands on it in place.
    stage.style.top = flat() && tail ? `${at}px` : '';
    if (tail && view.t) { view.t = 0; frame(); dirty = maskDirty = true; }
    // Past the track the film stays where it is, and the studio scrolls up
    // over it (main.css), until it covers the screen and the headline, which
    // shows the film through its letters, has gone by.
    over = tail ? 0 : Math.max(0, scrollY - max);
    under = over >= innerHeight && !(intro && intro.getBoundingClientRect().bottom > 0); // covered
    stage.style.visibility = under ? 'hidden' : '';
    if (!slow && reel && (target > 0 || tail)) wantReel();
    document.body.classList.toggle('is-reading', under);
    // Only the mark at rest is a link (not as the footer leaves it); once
    // scrolling in, the pictures are not, and the header and the studio's
    // line along the bottom go.
    const leaving = slow || flat() ? scrollY > 0 && !tail : target > 0;
    stage.inert = leaving || tail;
    document.body.classList.toggle('is-diving', leaving);
    syncLogo(tail);
  }

  // The mark's zoom and offset for the dive at view.t, and the pictures' zoom.
  function frame() {
    const e = (view.e = 0.5 - Math.cos(Math.PI * view.t) / 2);
    document.body.classList.toggle('is-through', view.t >= 0.999);
    if (ap) {
      // Reduced motion: the mark at rest, dissolving.
      const still = slow ? 0 : 1;
      Object.assign(view, { s: 1, x: 0, y: 0, image: 1, fade: slow ? e : 0 });
      view.door = still * ease(clamp01(view.t / 0.25));
      view.open = still * ease(view.t);
      return;
    }
    if (slow) { Object.assign(view, { s: 1, x: 0, y: 0, image: 1, fade: e }); return; }
    const W = slide.clientWidth, H = slide.clientHeight;
    const s = Math.exp(e * Math.log(focus.depth));
    // The focus drifts to the centre of the screen as the mark comes in.
    view.s = s;
    view.x = focus.x + (W / 2 - focus.x) * e - s * focus.x;
    view.y = focus.y + (H / 2 - focus.y) * e - s * focus.y;
    // A camera moving in on both: the pictures are further back, at a distance
    // that makes them `parallax` times larger by the time the mark has passed.
    const z = 1 - 1 / s, zEnd = 1 - 1 / focus.depth;
    const far = params.parallax > 1 ? (params.parallax * zEnd) / (params.parallax - 1) : Infinity;
    view.image = far / (far - z) || 1;
    // The mark is gone well before the end; fade what could be left, so it
    // never vanishes in one frame. If the gap never opens (slots thicker than
    // their spacing, or a zoom past the limit), dissolve it over the last stretch.
    view.fade = smooth(focus.open ? 0.97 : 0.75, 1, view.t);
  }

  // ---- the slideshow ----------------------------------------------------

  // The size the screen's real pixels need: a picture covers it, so a
  // landscape one on an upright phone is as tall as the screen (as landing.njk).
  const need = Math.max(innerWidth, innerHeight * 1.5) * Math.min(devicePixelRatio || 1, 3);
  const size = need > 2000 ? 'x' : need > 1280 ? 'l' : 's';
  const pool = size === 'x' ? 5 : POOL; // the largest held decoded: fewer of them
  const frames = JSON.parse(framesEl.textContent).filter(Boolean);

  // Shuffle, then break up runs from the same project.
  for (let i = frames.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [frames[i], frames[j]] = [frames[j], frames[i]];
  }
  for (let i = 1; i < frames.length; i++) {
    if (frames[i].slug !== frames[i - 1].slug) continue;
    const k = frames.findIndex((f, n) => n > i && f.slug !== frames[i - 1].slug);
    if (k > 0) [frames[i], frames[k]] = [frames[k], frames[i]];
  }
  // Still, the one picture is the poster's (the same, so the swap from the
  // poster to the canvas does not show).
  if (!params.auto) {
    const at = frames.findIndex((f) => f.slug === posterSlug);
    if (at > 0) frames.unshift(...frames.splice(at, 1));
  }

  const reel = params.film ? document.querySelector('[data-reel]') : null; // SMASH's reel, where the dive lands (when on)
  const videoAtStart = () => dives && reel && params.videoFromStart;
  // Normally fetched as the dive begins; opening with video requests it at once.
  const wantReel = () => { if (reel && reel.preload !== 'auto') { reel.preload = 'auto'; reel.load(); } };
  let onReel = false;
  const decoded = new Map(); // frame index -> ImageBitmap
  const pending = new Set();
  const broken = new Set();
  let next = 0; // the frame to cut to
  let current = null; // what is on screen: an ImageBitmap, or the poster
  let shown = -1; // its frame index
  let onScreen = ''; // and its project
  let sharpened = -1; // the frame last swapped for a bigger size

  let atStep = 0; // without auto: the stretch of the dive the picture is for
  let cursor = 0; // and the next frame to fetch, round the shuffled list
  const load = () => {
    if (slow || videoAtStart()) return;
    if (!params.auto) {
      // A pool to pick from, not all decoded at once (a few hundred MB).
      for (let tries = 0; decoded.size + pending.size < pool && pending.size < PARALLEL && tries < frames.length; tries++) {
        const i = cursor;
        cursor = (cursor + 1) % frames.length;
        if (i === shown || decoded.has(i) || pending.has(i) || broken.has(i)) continue;
        pending.add(i);
        fetch(frames[i][size])
          .then((r) => r.blob())
          .then((blob) => createImageBitmap(blob))
          .then((bitmap) => decoded.set(i, bitmap))
          .catch(() => broken.add(i))
          .finally(() => { pending.delete(i); load(); });
      }
      return;
    }
    for (let k = 0; k < (params.auto ? AHEAD : 1) && pending.size < PARALLEL; k++) {
      const i = (next + k) % frames.length;
      if (decoded.has(i) || pending.has(i) || broken.has(i)) continue;
      pending.add(i);
      fetch(frames[i][size])
        .then((r) => r.blob())
        .then((blob) => createImageBitmap(blob))
        .then((bitmap) => decoded.set(i, bitmap))
        .catch(() => broken.add(i))
        .finally(() => { pending.delete(i); load(); });
    }
  };
  const loadMedia = () => { if (videoAtStart()) wantReel(); else load(); };

  // The picture going, while the next fades in over it (render).
  let fading = null; // { from, start, dur }
  let fadeFor = 0; // ms the next picture fades in, from the tempo (tick)
  function show(picture, i, slug) {
    if (current !== picture) {
      if (fading) fading.from?.close?.();
      fading = current && fadeFor > 0 && !glass ? { from: current, start: performance.now(), dur: fadeFor } : null;
      if (!fading && ![...decoded.values()].includes(current)) current?.close?.(); // kept ones stay open
    }
    current = picture;
    shown = i;
    onScreen = slug;
    if (slug) stage.href = `/${slug}/`;
    if (glass) return glass.setImage(picture);
    dirty = true;
    if (!slide.classList.contains('is-drawn')) {
      slide.classList.add('is-drawn');
      slide.style.webkitMaskImage = slide.style.maskImage = '';
    }
  }

  // Landed: the picture fills the screen, so fetch it at its biggest (a
  // phone held upright crops a landscape picture to a third of its width).
  function sharpen() {
    const i = shown;
    if (i < 0 || sharpened === i) return;
    sharpened = i;
    const url = frames[i].x;
    if (!url || url === frames[i][size]) return;
    fetch(url)
      .then((r) => r.blob())
      .then((blob) => createImageBitmap(blob))
      .then((bitmap) => (shown === i ? show(bitmap, i, frames[i].slug) : bitmap.close()))
      .catch(() => {});
  }

  // object-fit: cover, by hand, `zoom` times larger about the centre.
  function cover(picture, zoom) {
    const cw = canvas.width, ch = canvas.height;
    const iw = picture.videoWidth || picture.naturalWidth || picture.width;
    const ih = picture.videoHeight || picture.naturalHeight || picture.height;
    const scale = Math.max(cw / iw, ch / ih) * zoom;
    const w = iw * scale, h = ih * scale;
    ctx.drawImage(picture, (cw - w) / 2, (ch - h) / 2, w, h);
  }

  // The picture, then the mark cut out of it: whatever the mask leaves clear
  // shows the page behind (black, or white with S).
  function render() {
    const cw = canvas.width, ch = canvas.height;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, cw, ch);
    if (!current) return;
    // A soft vignette on the pictures and the film once they fill the screen:
    // none in the mark at rest, coming in as the dive goes through it.
    if (fading) {
      const p = Math.min(1, (performance.now() - fading.start) / fading.dur);
      if (p < 1) {
        cover(fading.from, view.image);
        ctx.globalAlpha = p * p * (3 - 2 * p); // eased in and out
        cover(current, view.image);
        ctx.globalAlpha = 1;
        dirty = true; // and again next frame, until it is through
      } else {
        fading.from?.close?.();
        fading = null;
        cover(current, view.image);
      }
    } else cover(current, view.image);
    const vignette = ap ? 0 : (params.vignette || 0) * view.e;
    if (vignette > 0) {
      const v = ctx.createRadialGradient(cw / 2, ch / 2, Math.min(cw, ch) * 0.3, cw / 2, ch / 2, Math.hypot(cw, ch) / 2);
      v.addColorStop(0, 'rgba(0,0,0,0)');
      v.addColorStop(1, `rgba(0,0,0,${vignette})`);
      ctx.fillStyle = v;
      ctx.fillRect(0, 0, cw, ch);
    }
    if (view.t >= 1) return; // the mark has passed
    if (maskDirty) {
      const dpr = cw / slide.clientWidth;
      mctx.setTransform(1, 0, 0, 1, 0, 0);
      mctx.clearRect(0, 0, cw, ch);
      mctx.setTransform(dpr * view.s, 0, 0, dpr * view.s, dpr * view.x, dpr * view.y);
      if (ap) paintAperture(mctx);
      else paintMark(mctx, shape, params.invert);
      // With the aperture the rows stay where they are, and go as its ends
      // open; upright or inverted, the film is in their letters, on the
      // ground (Jonas, 2026-10-15: not cut out of a band of film).
      const rows = ap ? 1 - view.door : 1;
      if (params.info && infoReady && rows > 0) {
        mctx.globalAlpha = rows;
        // Taller with the aperture, its letters narrow as far as they need to fill the row.
        const laid = paintInfo(mctx, shape, infoRows, ap ? false : params.invert, ap ? 0.3 : undefined, infoIcons);
        mctx.globalAlpha = 1;
        if (view.t === 0) placeMail(laid);
      }
      if (view.fade > 0) {
        mctx.setTransform(1, 0, 0, 1, 0, 0);
        mctx.globalAlpha = view.fade;
        mctx.fillRect(0, 0, cw, ch);
        mctx.globalAlpha = 1;
      }
      maskDirty = false;
    }
    ctx.globalCompositeOperation = 'destination-in';
    ctx.drawImage(mask, 0, 0);
    // Keep the contact line solid while the picture shows through the mark.
    const contact = shape.rows[1];
    if (contact && params.light && !params.invert && !ap && !view.fade) {
      const px = cw / slide.clientWidth;
      ctx.globalCompositeOperation = 'source-atop';
      // Yellow on the brown when the yellow fades into it round the mark.
      ctx.fillStyle = flat() && params.fade === 'mark' ? getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || params.accent : params.ground;
      ctx.fillRect(0, (view.y + contact.y * view.s) * px - 1, cw, contact.h * view.s * px + 2);
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  // The links (the email; Instagram and LinkedIn) over their letters and
  // icons, where they lie with the mark at rest.
  function placeMail(laid) {
    for (const mail of mails) {
      if (mail.dataset.icon) {
        const box = laid.flatMap((r) => r?.icons || []).find((b) => b.name === mail.dataset.icon);
        mail.hidden = !box;
        if (!box) continue;
        const h = Math.max(24, box.h); // big enough to hit
        Object.assign(mail.style, { left: `${box.x - (h - box.w) / 2}px`, top: `${box.y - (h - box.h) / 2}px`, width: `${h}px`, height: `${h}px` });
        continue;
      }
      const address = mail.textContent.trim().toUpperCase();
      const row = laid.find((r) => r?.text.includes(address));
      mail.hidden = !row;
      if (!row) continue;
      mctx.save();
      mctx.font = row.font;
      const at = (n) => mctx.measureText(row.text.slice(0, n)).width * row.scale;
      const from = row.text.lastIndexOf(address);
      const left = row.x + at(from);
      const h = Math.max(24, row.h); // big enough to hit, however small the row
      Object.assign(mail.style, {
        left: `${left}px`,
        top: `${row.y - (h - row.h) / 2}px`,
        width: `${row.x + at(from + address.length) - left}px`,
        height: `${h}px`,
      });
      mctx.restore();
    }
  }

  const fit = () => {
    // The 2D canvas carries the mark's edges too, so it goes to 3x on phones.
    const dpr = Math.min(devicePixelRatio, glass ? 2 : 3);
    canvas.width = Math.round(slide.clientWidth * dpr);
    canvas.height = Math.round(slide.clientHeight * dpr);
    if (mask) { mask.width = canvas.width; mask.height = canvas.height; }
    if (glass && current) glass.setImage(current);
    drawMark();
  };

  // Cut on a whole number of display refreshes, so the rhythm is even:
  // 75 ms does not divide 60 Hz, and alternating 67/83 ms reads as a stagger.
  let refresh = 1000 / 60;
  let prev = 0;
  let ticks = 0;
  // How fast the page is scrolling, px per ms, eased off in tick.
  let speedNow = 0;
  let lastY = scrollY, lastT = performance.now();
  addEventListener('scroll', () => {
    const t = performance.now();
    const v = Math.abs(scrollY - lastY) / Math.max(1, t - lastT);
    if (v < 20) speedNow = Math.max(speedNow, v); // not a jump
    lastY = scrollY; lastT = t;
  }, { passive: true });

  function tick(now) {
    const dt = prev ? Math.min(now - prev, 50) : 0;
    if (prev) refresh += (dt - refresh) * 0.05;
    prev = now;

    if (dives && view.t !== target) {
      view.t += (target - view.t) * (1 - Math.exp(-dt / 110));
      if (slow || Math.abs(target - view.t) < 1e-4) view.t = target;
      frame();
      dirty = maskDirty = true;
    }

    // With `land`, the cut slows on a log scale as the dive goes in, and stops
    // once the scroll reaches the end of the dive (the picture follows a moment
    // later); without, it runs on at its pace.
    // The tempo: from AT_REST at the mark down to the cut's own speed, by how far
    // the dive has gone (on a log scale) and by how fast the page is moving,
    // whichever is quicker; the scroll's speed eases off when it stops.
    speedNow *= Math.exp(-dt / 400);
    const deep = Math.min(1, view.t * 1.6);
    const byDive = AT_REST * Math.pow(params.speed / AT_REST, deep);
    const byScroll = AT_REST / (1 + speedNow * 14);
    const tempo = Math.max(params.speed, Math.min(byDive, byScroll));
    fadeFor = params.auto && tempo > CUT_FROM ? Math.min(FADE, tempo * 0.55) : 0;
    const base = shown < 0 ? params.speed : tempo; // off the poster at once
    const landed = dives && params.land && target >= 1;
    const hold = landed ? 1 : dives && params.land ? view.e : 0;
    const every = Math.max(1, Math.round((base * Math.pow(Math.max(1, HOLD / base), hold)) / refresh));
    if (!slow && !params.auto && !document.hidden && !under && !onReel && !videoAtStart()) {
      // At rest, the poster's own (the first frame); then a hard cut to one
      // at random each time the scroll reaches another stretch, the one gone
      // let go and another fetched for the pool.
      const step = Math.floor((Math.min(view.t, SCRUB_END) * diveLength) / SCRUB_PX);
      if (shown < 0) {
        const bitmap = decoded.get(0);
        if (bitmap) { show(bitmap, 0, frames[0].slug); if (poster.isConnected) poster.remove(); atStep = step; }
      } else if (step !== atStep) {
        const pool = [...decoded.keys()].filter((i) => i !== shown);
        if (pool.length) {
          atStep = step;
          const was = shown;
          const i = pool[Math.floor(Math.random() * pool.length)];
          show(decoded.get(i), i, frames[i].slug);
          decoded.get(was)?.close();
          decoded.delete(was);
          load();
        }
      }
    } else if (!slow && params.auto && !document.hidden && !params.paused && !landed && !under && !onReel && !videoAtStart() && ++ticks >= every) {
      if (broken.has(next)) next = (next + 1) % frames.length;
      const bitmap = decoded.get(next);
      if (bitmap) {
        show(bitmap, next, frames[next].slug);
        if (poster.isConnected) poster.remove();
        decoded.delete(next);
        next = (next + 1) % frames.length;
        ticks = 0;
        load();
      }
    }
    if (landed) sharpen();

    // The reel either starts inside the mark or takes over during the dive.
    // It rests out of sight, and starts over when the slideshow comes back.
    if (reel && !glass) {
      const want = !slow && (videoAtStart() || view.t > params.reel);
      if (want && reel.readyState >= 2 && !onReel) { onReel = true; show(reel, -2, onScreen); }
      else if (onReel && !want) {
        onReel = false;
        reel.pause();
        reel.currentTime = 0;
        // Restore a still even when the slideshow is paused or its next image
        // has not loaded. The poster stays usable after being removed from the DOM.
        if (poster.complete && poster.naturalWidth) show(poster, -1, posterSlug);
        else { current = null; shown = -1; dirty = true; }
        ticks = every;
        load();
      }
      const play = onReel && !under && !document.hidden && (!slow || heard);
      if (play && reel.paused) reel.play().catch(() => {});
      else if (!play && !reel.paused) reel.pause();
      if (onReel && !reel.paused) dirty = true;
    }

    if (dirty && !glass) { dirty = false; render(); } // render may ask for the next frame (a fade)
    requestAnimationFrame(tick);
  }

  if (dives) {
    // The intro always starts at the mark.
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
    stage.setAttribute('aria-label', 'Enter the SMASH studio');
    document.body.classList.add('can-dive');
    addEventListener('scroll', track, { passive: true });
    addEventListener('scrollend', track); // a jump back to the top put off while a fling ran
    poster.decode().then(() => { if (!current) show(poster, -1, posterSlug); }).catch(() => {});
    // The rows wait for their typeface rather than flash another.
    typeface(infoRows.join(' ')).then(() => { infoReady = true; dirty = maskDirty = true; });
    // A click dives in by itself, as a scroll through the track would, on
    // until the studio has come up to just under the logo, settled in its
    // corner over a strip of the film (or, without it, a little past, so the
    // page below shows its edge); a scroll, touch or key of the
    // viewer's own takes over. At rest the click is on the mark; part way in,
    // or as the footer leaves, the mark is inert and the click falls through
    // to the track or the tail beneath, and from the tail it glides on round
    // the loop.
    const settled = () => {
      if (!landedLogo || !intro) return diveEnd() + innerHeight * 0.2;
      const box = intro.getBoundingClientRect();
      return Math.max(diveEnd(), box.top + scrollY - landedLogo.offsetTop);
    };
    // The logo on a project's or an offering's page leads here (/#studio):
    // straight to where a click would have dived to, the studio and its
    // offerings under the logo.
    // No dive on the way: the mark is through at once (Jonas, 2026-12-06: a
    // reload there ran the zoom in a flash).
    studio = () => { scrollTo({ top: Math.ceil(settled()), behavior: 'instant' }); track(); view.t = target; frame(); dirty = maskDirty = true; };
    // Settled there, it stays there when the window is resized or zoomed: the
    // margin, and with it the logo's corner, grows with the width, and the
    // dive's length with the height, so the scroll left as it was put the
    // headline off the logo (Jonas, 2026-12-07).
    let atRest = false;
    addEventListener('scroll', () => { atRest = Math.abs(scrollY - Math.ceil(settled())) <= 1; }, { passive: true });
    addEventListener('resize', () => { if (atRest) studio(); });
    document.addEventListener('click', (e) => {
      if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || !trackEl) return;
      if (!e.target.closest?.('[data-stage], [data-track], [data-loop]')) return;
      const to = settled();
      const at = loopEl ? loopEl.getBoundingClientRect().top + scrollY : Infinity;
      const tail = scrollY + innerHeight > at;
      if (!tail && scrollY >= to - 1) return;
      e.preventDefault();
      glide(Math.ceil(to), tail ? at : 0);
    });

    // A cursor of its own where a click dives in, as on gentilhomme.com: a
    // plus in the accent that follows the pointer, so the landing says a click
    // goes on (Jonas, 2026-12-06). With a mouse only; the pointer's own arrow
    // comes back over links, the studio and once a click would do nothing.
    if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
      const plus = Object.assign(document.createElement('div'), { className: 'dive-cursor' });
      plus.setAttribute('aria-hidden', 'true');
      document.body.append(plus);
      const root = document.documentElement;
      let x = -100, y = -100, px = x, py = y, shown = false, moving = 0;
      const wouldDive = () => {
        const at = loopEl ? loopEl.getBoundingClientRect().top + scrollY : Infinity;
        return scrollY + innerHeight > at || scrollY < settled() - 1;
      };
      const show = (on) => {
        if (on === shown) return;
        shown = on;
        plus.classList.toggle('is-on', on);
        root.classList.toggle('has-dive-cursor', on);
      };
      const follow = () => {
        px += (x - px) * 0.35;
        py += (y - py) * 0.35;
        plus.style.transform = `translate(${px}px, ${py}px)`;
        moving = Math.abs(x - px) + Math.abs(y - py) > 0.3 ? requestAnimationFrame(follow) : 0;
      };
      const update = (target) => {
        const link = target?.closest?.('a, button, input, select, textarea, label, dialog, [role="dialog"]');
        show(!!target?.closest?.('[data-stage], [data-track], [data-loop]') && (!link || link.matches('[data-stage]')) && wouldDive());
      };
      let last = null;
      addEventListener('pointermove', (e) => {
        if (e.pointerType !== 'mouse' && e.pointerType !== 'pen') return show(false);
        if (!shown) { px = e.clientX; py = e.clientY; } // no glide in from where it was hidden
        x = e.clientX; y = e.clientY; last = e.target;
        update(last);
        if (!moving) moving = requestAnimationFrame(follow);
      }, { passive: true });
      // The page moves under a still pointer: whether a click dives changes too.
      addEventListener('scroll', () => { if (last) update(document.elementFromPoint(x, y)); }, { passive: true });
      document.addEventListener('pointerleave', () => show(false));
      addEventListener('blur', () => show(false));
      addEventListener('pointerdown', () => plus.classList.add('is-down'));
      addEventListener('pointerup', () => plus.classList.remove('is-down'));
    }
  }

  // On the reel, a click gives it sound (and, with reduced motion, starts it).
  let heard = false;
  document.addEventListener('click', (e) => {
    if (!onReel || under || e.target.closest?.('a, button, .about, .cta, .tweak')) return;
    heard = true;
    reel.muted = !reel.muted;
    if (reel.paused) reel.play().catch(() => {});
  });

  // From the tail, `wrap` is where the loop starts over: the glide begins that
  // far before the top and passes through it, as the scroll would.
  let gliding = 0;
  function glide(to, wrap = 0) {
    if (slow) return studio();
    const run = ++gliding, from = scrollY - wrap, start = performance.now(), length = 2600;
    const root = document.documentElement.style;
    const stop = () => { gliding++; end(); };
    const end = () => {
      root.scrollBehavior = ''; // main.css scrolls smoothly otherwise
      for (const k of ['wheel', 'touchstart', 'keydown']) removeEventListener(k, stop);
    };
    root.scrollBehavior = 'auto';
    for (const k of ['wheel', 'touchstart', 'keydown']) addEventListener(k, stop, { passive: true });
    const step = (now) => {
      if (run !== gliding) return;
      const x = Math.min(1, (now - start) / length);
      const y = from + (to - from) * (0.5 - Math.cos(Math.PI * x) / 2);
      scrollTo(0, y < 0 ? y + wrap : y);
      if (x < 1) requestAnimationFrame(step);
      else end();
    };
    requestAnimationFrame(step);
  }
  fit();
  addEventListener('resize', fit);
  loadMedia();
  requestAnimationFrame(tick);
  // The way home (index.njk) is /#studio, but the address stays plain (Jonas,
  // 2026-12-07): the hash only says where to land, and goes once it has. From
  // the landing's own index it comes as a change of hash, the index open.
  const fromHash = () => {
    if (location.hash !== '#studio') return;
    history.replaceState(history.state, '', location.pathname + location.search);
    document.getElementById('index')?.close();
    requestAnimationFrame(() => studio());
  };
  fromHash();
  addEventListener('hashchange', fromHash);

  // ---- the tweak panel (H) -------------------------------------------------

  let pane = null;
  if (paneWasOpen()) openPane();

  async function openPane() {
    const { Pane } = await import('https://cdn.jsdelivr.net/npm/tweakpane@4.0.5/dist/tweakpane.min.js');
    pane = new Pane({ title: glass ? 'SMASH v2' : 'SMASH' });
    pane.element.parentElement.classList.add('tweak');
    const change = () => { drawMark(); loadMedia(); save(); };
    let relist = () => {};
    pane.addButton({ title: 'Reset all settings' }).on('click', () => {
      try { localStorage.removeItem(STORE); } catch {}
      Object.assign(params, BASE);
      relist();
      pane.refresh();
      paintGround(params);
      drawMark();
      loadMedia();
    });
    if (dives) pane.addBinding(params, 'film', { label: 'film (needs a reload)' });
    if (dives) pane.addBinding(params, 'videoFromStart', { label: 'video from start' });

    const mark = pane.addFolder({ title: 'Mark' });
    mark.addBinding(params, 'stroke', { label: 'thickness', min: 2, max: 48, step: 0.5 });
    mark.addBinding(params, 'corner', { label: 'corners', min: 0, max: 40, step: 0.5 });
    mark.addBinding(params, 'caps', { label: 'ends', options: { round: 'round', square: 'square', flat: 'butt' } });
    mark.addBinding(params, 'inset', { label: 'end margin', min: 0, max: 200, step: 1 });
    mark.addBinding(params, 'crossbar', { label: 'crossbar', min: 60, max: 411, step: 0.5 });
    mark.addBinding(params, 'gap', { label: 'crossbar gap', min: 20, max: 200, step: 0.5 });
    mark.addBinding(params, 'columns', { label: 'spread', min: 0.5, max: 1.12, step: 0.005 });

    const layout = pane.addFolder({ title: 'Layout' });
    layout.addBinding(params, 'fit', { options: { 'edge to edge': 'stretch', proportional: 'contain' } });
    layout.addBinding(params, 'padding', { min: 0, max: 200, step: 1 });
    layout.addBinding(params, 'invert', { label: 'invert (A)' });
    layout.addBinding(params, 'light', { label: 'white (S)' });

    if (glass) {
      const g = pane.addFolder({ title: 'Glass' });
      g.addBinding(params, 'bevel', { label: 'bevel (px)', min: 2, max: 120, step: 1 });
      g.addBinding(params, 'depth', { label: 'thickness (px)', min: 0, max: 240, step: 1 });
      g.addBinding(params, 'ior', { label: 'refraction index', min: 1, max: 2.2, step: 0.01 });
      g.addBinding(params, 'dispersion', { min: 0, max: 0.08, step: 0.001 });
      g.addBinding(params, 'frost', { min: 0, max: 4, step: 0.05 });
      g.addBinding(params, 'reflect', { label: 'reflections', min: 0, max: 2, step: 0.01 });
      g.addBinding(params, 'shine', { label: 'light sweep', min: 0, max: 2, step: 0.01 });
      g.addBinding(params, 'sweep', { label: 'sweep every (s)', min: 2, max: 20, step: 0.5 });
      g.addBinding(params, 'flow', { label: 'liquid', min: 0, max: 2, step: 0.01 });
    }

    if (dives) {
      const d = pane.addFolder({ title: 'Dive' });
      d.addBinding(params, 'dive', { label: 'dive (off: plain scroll)' }).on('change', fit);
      d.addBinding(params, 'fade', { label: 'yellow to brown', options: { off: 'off', 'round the mark': 'mark', 'under the fold': 'fold' } });
      if (!glass) d.addBinding(params, 'aperture', { label: 'aperture (/next/)' });
      d.addBinding(params, 'length', { label: 'scroll (screens)', min: 0.5, max: 6, step: 0.1 });
      d.addBinding(params, 'reel', { label: 'film starts at', min: 0, max: 0.95, step: 0.01 });
      if (!glass) d.addBinding(params, 'vignette', { min: 0, max: 1, step: 0.01 });
      d.addBinding(params, 'overlap', { label: 'page moves before end', min: 0, max: 2, step: 0.05 }).on('change', track);
      d.addBinding(params, 'parallax', { label: 'pictures grow', min: 1, max: 1.6, step: 0.01 });
      d.addBinding(params, 'land', { label: 'land on a project' });
      const info = pane.addFolder({ title: 'Info' });
      info.addBinding(params, 'info', { label: 'rows of text' });
      info.addBinding(params, 'infoSize', { label: 'row height', min: 0.01, max: 0.08, step: 0.001 });
      info.addBinding(params, 'infoGap', { label: 'gap to the mark', min: 0, max: 0.05, step: 0.001 });
    }

    relist = addPalette(pane, params, () => { paintGround(params); save(); });
    const grain = pane.addFolder({ title: 'Grain' });
    grain.addBinding(params, 'grain', { label: 'grain (mark)', min: 0, max: 0.3, step: 0.005 }).on('change', () => paintGround(params));
    grain.addBinding(params, 'grainGround', { label: 'grain (ground)', min: 0, max: 0.3, step: 0.005 }).on('change', () => paintGround(params));

    const slideshow = pane.addFolder({ title: 'Slideshow' });
    slideshow.addBinding(params, 'speed', { label: 'ms per image', min: 17, max: 1000, step: 1 });
    slideshow.addBinding(params, 'paused');

    pane.addButton({ title: 'Export SVG' }).on('click', () => {
      const svg = buildMark({ ...params, fit: 'contain', padding: 0, invert: false, info: false }, 1100, 942);
      const a = Object.assign(document.createElement('a'), {
        href: URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' })),
        download: 'smash-mark.svg',
      });
      a.click();
      URL.revokeObjectURL(a.href);
    });
    pane.addButton({ title: 'Copy settings' }).on('click', () => navigator.clipboard?.writeText(JSON.stringify(params, null, 2)));

    pane.on('change', change);
  }

  document.addEventListener('keydown', async (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey || typing(e)) return;
    const key = e.key.toLowerCase();
    if (key === 'h') {
      if (!pane) await openPane();
      else pane.hidden = !pane.hidden;
      remember(!pane.hidden);
    }
    if (key === 'a' || key === 's') {
      if (key === 'a') params.invert = !params.invert;
      if (key === 's') params.light = !params.light;
      pane?.refresh();
      drawMark();
      save();
    }
    if (key === 'd' || key === 'c') {
      if (key === 'd') params.whiteAccent = !params.whiteAccent;
      if (key === 'c') stepPalette(params, e.shiftKey ? -1 : 1);
      pane?.refresh();
      paintGround(params);
      save();
    }
  });
}

// An offering's cards: a card's film plays while the pointer is on it, and
// stops when it leaves; it loads only then. Delegated, so the offerings the
// feed adds below have it too.
const moving = (tile, on) => {
  const film = tile.querySelector('.tile-video');
  if (!film || (on && reducedMotion.matches)) return;
  if (on) film.play().then(() => { if (!film.paused) tile.classList.add('is-moving'); }).catch(() => {});
  else { tile.classList.remove('is-moving'); film.pause(); }
};
for (const [type, on] of [['pointerover', true], ['pointerout', false]]) {
  document.addEventListener(type, (e) => {
    const tile = e.target.closest?.('.tile');
    if (e.pointerType !== 'touch' && tile && !tile.contains(e.relatedTarget)) moving(tile, on);
  });
}

// An offering's card on the landing: while the pointer is on it, its
// projects' pictures go by in it, quickly (data-slides, eleventy.config.js),
// each shown once it has loaded; off it, the card's own picture is back.
const SLIDE = 320; // ms a picture stays: cut, no fade
const slideshows = new WeakMap();
const sliding = (pillar, on) => {
  if (on && reducedMotion.matches) return;
  const list = (pillar.dataset.slides || '').split(' ').filter(Boolean);
  if (!list.length) return;
  let s = slideshows.get(pillar);
  if (!s) {
    const img = document.createElement('img');
    img.className = 'pillar-slide';
    img.alt = '';
    pillar.querySelector('picture, img')?.after(img);
    s = { img, at: -1, timer: 0, run: 0 };
    slideshows.set(pillar, s);
  }
  clearTimeout(s.timer);
  const run = ++s.run; // a leave, or a new visit, ends the one before
  if (!on) { pillar.classList.remove('is-sliding'); return; }
  const next = () => {
    s.at = (s.at + 1) % list.length;
    const pic = new Image();
    pic.src = list[s.at];
    pic.decode().catch(() => {}).then(() => {
      if (run !== s.run || reducedMotion.matches) return;
      s.img.src = pic.src;
      pillar.classList.add('is-sliding');
      s.timer = setTimeout(next, SLIDE);
    });
  };
  next();
};
if (matchMedia('(hover: hover)').matches) {
  for (const [type, on] of [['pointerover', true], ['pointerout', false]]) {
    document.addEventListener(type, (e) => {
      const pillar = e.target.closest?.('.pillar');
      if (pillar && !pillar.contains(e.relatedTarget)) sliding(pillar, on);
    });
  }
}

reducedMotion.addEventListener('change', () => {
  if (!reducedMotion.matches) return;
  document.querySelectorAll('.tile.is-moving').forEach((el) => moving(el, false));
  document.querySelectorAll('.pillar.is-sliding').forEach((el) => sliding(el, false));
});

// Shared project index. Let ordinary links create browser history entries.
const sheet = document.getElementById('index');
// The floating mark turns brown as a yellow contact panel passes under it.
const indexLogo = document.querySelector('.index-logo');
function syncIndexColor() {
  if (!indexLogo || sheet?.open) return;
  const { x, y, width, height } = indexLogo.getBoundingClientRect();
  const under = document.elementsFromPoint(x + width / 2, y + height / 2);
  indexLogo.classList.toggle('over-contact', under.some((el) => el.matches('.cta')));
  // Let the words show through the floating mark while they pass beneath it.
  indexLogo.classList.toggle('over-copy', under.some((el) => el.matches('.prose, .lead, .project-title, .project-meta, .credits-list, .category-title')));
}

if (sheet) {
  const search = sheet.querySelector('.index-search');
  const open = () => {
    if (sheet.open) return;
    search.value = '';
    filter();
    sheet.showModal();
    sheet.scrollTop = 0;
    // With a keyboard at hand, straight into the search; on a touch screen
    // the dialog itself, so no keyboard comes up uninvited.
    if (search && matchMedia('(hover: hover)').matches) search.focus({ preventScroll: true });
    else sheet.focus({ preventScroll: true });
  };
  const results = sheet.querySelector('.index-results');
  const status = results.querySelector('[role="status"]');
  const clear = results.querySelector('button');
  const plain = (s) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
  const filter = () => {
    const words = plain(search?.value ?? '').split(/\s+/).filter(Boolean);
    let count = 0;
    for (const card of sheet.querySelectorAll('.index-card')) {
      const ok = words.every((w) => card.dataset.search.includes(w));
      card.hidden = !ok;
      if (ok) count++;
    }
    results.hidden = !words.length;
    status.textContent = count + (count === 1 ? ' project' : ' projects');
    sheet.scrollTop = 0;
  };
  search.addEventListener('input', filter);
  clear.addEventListener('click', () => {
    search.value = '';
    filter();
    search.focus({ preventScroll: true });
  });
  const close = () => { if (sheet.open) sheet.close(); };
  document.addEventListener('click', (e) => {
    if (e.target.closest?.('[data-index-open]')) open();
    else if (e.target.closest?.('[data-index-close]')) close();
  });
  addEventListener('keydown', (e) => {
    if (e.key.toLowerCase() !== 'i' || e.metaKey || e.ctrlKey || e.altKey || e.target.closest?.('input, textarea, [contenteditable]')) return;
    e.preventDefault(); // or the I lands in the search, which has the focus by then
    if (sheet.open) close(); else open();
  });
  sheet.addEventListener('click', (e) => {
    if (!e.target.closest('a') || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    close();
  });
}

// A URL reached by scrolling can reopen as a standalone page on Back.
// Bookmark the heading so the same part of the project stays in view on return.
const start = document.querySelector('main > .project, main > .offering');
let restoring = false;
if (start) {
  const anchor = (page) => page.querySelector('.project-heading, .category-head') ?? page;
  document.addEventListener('click', (e) => {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey ||
        !e.target.closest?.('.index-card, .index-home, .category-tiles a')) return;
    const pages = document.querySelectorAll('main > .project, main > .offering');
    const page = [...pages].findLast((el) => el.getBoundingClientRect().top <= innerHeight / 2);
    if (!page || page === start) return; // the browser restores the first page itself
    const bookmark = { slug: page.dataset.slug, top: anchor(page).getBoundingClientRect().top };
    history.replaceState({ ...history.state, bookmark }, '');
  });
  const saved = history.state?.bookmark;
  if (saved?.slug === start.dataset.slug && performance.getEntriesByType('navigation')[0]?.type === 'back_forward') {
    // Keep the browser from applying the old feed's absolute position
    // after our relative one. Native restoration resumes after pageshow.
    restoring = true;
    history.scrollRestoration = 'manual';
    const shown = document.readyState === 'complete' || new Promise((resolve) => {
      addEventListener('pageshow', resolve, { once: true });
    });
    Promise.all([shown, document.fonts.ready]).then(() => requestAnimationFrame(() => {
      scrollBy({ top: anchor(start).getBoundingClientRect().top - saved.top, behavior: 'instant' });
      const { bookmark, ...rest } = history.state;
      history.replaceState(rest, '');
      restoring = false;
      history.scrollRestoration = 'auto';
    }));
  }
}

// A project's own page is the start of the feed: it carries on into the next
// project of its offering, round all of them, then into the other offerings'
// projects, the footer and the next one's opening between one offering and
// the next, without end; the address follows the one being read. The link to
// the next project is for pages without JavaScript.
// Between offerings, the next one's opening, its mark drawn as on its own page.
let drawMarks = () => {}; // (below)
const own = !stage && document.querySelector('main > article.project');
if (own) {
  own.querySelector('.next')?.remove();
  const end = document.querySelector('main > .cta');
  const box = own.parentElement;
  const feed = createFeed(box, { end, onInsert: (el) => drawMarks(el) });
  const path = location.pathname;
  let queued = false;
  // Blend across the middle 40% of the viewport. At the divider the two
  // backgrounds have equal weight, even when scrolling back up.
  let currentPage, neighbour;
  const groundOf = (page) => page?.matches('.offering') ? 'var(--ground)' : page?.dataset.ground || '';
  const tint = (page) => {
    const style = document.body.style;
    if (currentPage !== page) {
      currentPage = page;
      style.setProperty('--tint', page.dataset.color || '');
      style.setProperty('--project-ground', groundOf(page));
    }
    let adjacent = null;
    let weight = 0;
    if (!reducedMotion.matches) {
      const { top, bottom } = page.getBoundingClientRect();
      const middle = innerHeight / 2;
      const radius = innerHeight * 0.2;
      const distance = Math.min(middle - top, bottom - middle);
      if (distance >= 0 && distance < radius) {
        const other = middle - top < bottom - middle ? page.previousElementSibling : page.nextElementSibling;
        if (other?.matches('.project, .offering')) {
          adjacent = other;
          weight = 50 * (1 - distance / radius);
        }
      }
    }
    if (neighbour !== adjacent) {
      neighbour = adjacent;
      style.setProperty('--adjacent-tint', adjacent?.dataset.color || '');
      style.setProperty('--adjacent-ground', groundOf(adjacent));
      if (!adjacent) style.removeProperty('--blend');
    }
    if (adjacent) style.setProperty('--blend', weight + '%');
  };
  const follow = () => {
    queued = false;
    syncIndexColor();
    feed.grow();
    const page = feed.read() || own;
    feed.address(page.dataset.slug);
    tint(page);
    // Moved on to another project, a reload opens that one from its top;
    // still on this page's own, Back and reload keep the place as usual.
    if (!restoring && 'scrollRestoration' in history) history.scrollRestoration = location.pathname === path ? 'auto' : 'manual';
  };
  const soon = () => { if (!queued) { queued = true; requestAnimationFrame(follow); } };
  addEventListener('scroll', soon, { passive: true });
  addEventListener('resize', soon);
  reducedMotion.addEventListener('change', soon);
  soon();
}

// The other pages. An offering's opens on its picture seen through the mark,
// drawn to the picture's size and to the viewer's own settings, as on the
// landing; and the tweak panel (H) is here too, with what applies here: the
// page's background, and the mark where there is one. Settings are shared
// with the landing's ('smash-mark'), only what differs from the defaults kept.
if (!stage) {
  const STORE = 'smash-mark';
  const BASE = { ...MARK_DEFAULTS, ...DIVE_DEFAULTS, ...GROUND_DEFAULTS };
  const params = { ...BASE, ...stored(STORE) };
  const save = () => {
    const changed = Object.fromEntries(Object.entries(params).filter(([k, v]) => v !== BASE[k]));
    try { localStorage.setItem(STORE, JSON.stringify(changed)); } catch {}
  };
  colourState = { params, save };
  const marked = document.querySelector('[data-mark]');
  const drawOne = (el) => {
    el.style.webkitMaskImage = el.style.maskImage = toDataUrl(buildMark({ ...params, info: false }, el.clientWidth, el.clientHeight));
    el.classList.add('is-set');
  };
  const draw = () => document.querySelectorAll('[data-mark]').forEach(drawOne);
  drawMarks = (root) => root.querySelectorAll('[data-mark]').forEach(drawOne);
  draw();
  addEventListener('resize', draw);

  // An offering's page runs on past its footer into the next offering's, in
  // the order the site gives them (data-order), round them without end, and
  // the address follows the one being read. Each is fetched once; a copy goes
  // in each time round.
  const offering = document.querySelector('main > .offering');
  if (offering) {
    const main = offering.parentElement;
    const order = (offering.querySelector('[data-order]')?.dataset.order ?? '').split(' ').filter(Boolean);
    const home = location.pathname;
    const fetched = new Map();
    const get = (slug) => {
      if (!fetched.has(slug)) {
        fetched.set(slug, fetch(`/${slug}/`)
          .then((r) => (r.ok ? r.text() : Promise.reject()))
          .then((html) => new DOMParser().parseFromString(html, 'text/html').querySelector('main > .offering'))
          .catch(() => { fetched.delete(slug); return null; })); // offline: tried again later
      }
      return fetched.get(slug);
    };
    const offerings = () => main.querySelectorAll(':scope > .offering');
    // Each time the reader has been round every offering, the footer says
    // something new, through these and back to the first again (Jonas,
    // 2026-12-07); the same line under every offering within a round. Not on
    // a project's page.
    const LINES = [
      ["Let's work", 'together'], // as in cta.njk
      ['Still here?', "Let's talk"],
      ["We'd rather", 'meet you'],
      ["You're good", 'at this'],
      ["That's all", 'of us. Again?'],
    ];
    const say = (copy, n) => { // n: the footers above this one
      const spans = copy.querySelectorAll('.cta-title > span');
      const line = LINES[Math.floor(n / order.length) % LINES.length];
      if (spans.length === 2) line.forEach((words, i) => { spans[i].textContent = words; });
    };
    let adding = false;
    // Keep a couple of screens ahead of the reader.
    const grow = () => {
      if (adding || main.getBoundingClientRect().bottom > innerHeight * 3) return;
      const last = [...offerings()].at(-1).dataset.slug;
      adding = true;
      get(order[(order.indexOf(last) + 1) % order.length]).then((el) => {
        if (!el) return setTimeout(() => { adding = false; soon(); }, 5000);
        const copy = el.cloneNode(true);
        say(copy, offerings().length);
        main.append(copy);
        copy.querySelectorAll('[data-mark]').forEach(drawOne);
        adding = false;
        soon();
      });
    };
    // The one being read: the last whose top has passed the middle of the screen.
    const follow = () => {
      queued = false;
      syncIndexColor();
      grow();
      let reading = offering;
      for (const el of offerings()) {
        if (el.getBoundingClientRect().top > innerHeight / 2) break;
        reading = el;
      }
      const path = `/${reading.dataset.slug}/`;
      if (location.pathname !== path) {
        history.replaceState(history.state, '', path + location.search);
        document.title = `${reading.dataset.title} — SMASH`;
      }
      // Moved on to another offering, a reload opens that one from its top.
      if (!restoring && 'scrollRestoration' in history) history.scrollRestoration = location.pathname === home ? 'auto' : 'manual';
    };
    let queued = false;
    const soon = () => { if (!queued) { queued = true; requestAnimationFrame(follow); } };
    addEventListener('scroll', soon, { passive: true });
    addEventListener('resize', soon);
    soon();
  }

  let pane = null;
  const openPane = async () => {
    const { Pane } = await import('https://cdn.jsdelivr.net/npm/tweakpane@4.0.5/dist/tweakpane.min.js');
    pane = new Pane({ title: 'SMASH' });
    pane.element.parentElement.classList.add('tweak');
    let relist = () => {};
    pane.addButton({ title: 'Reset all settings' }).on('click', () => {
      try { localStorage.removeItem(STORE); } catch {}
      Object.assign(params, BASE);
      relist();
      pane.refresh();
      paintGround(params);
      draw();
      tester?.then((t) => t?.reset());
    });
    relist = addPalette(pane, params, () => { paintGround(params); save(); });
    const grain = pane.addFolder({ title: 'Grain' });
    grain.addBinding(params, 'grain', { label: 'grain (mark)', min: 0, max: 0.3, step: 0.005 });
    grain.addBinding(params, 'grainGround', { label: 'grain (ground)', min: 0, max: 0.3, step: 0.005 });
    if (marked) {
      const mark = pane.addFolder({ title: 'Mark' });
      mark.addBinding(params, 'stroke', { label: 'thickness', min: 2, max: 48, step: 0.5 });
      mark.addBinding(params, 'corner', { label: 'corners', min: 0, max: 40, step: 0.5 });
      mark.addBinding(params, 'caps', { label: 'ends', options: { round: 'round', square: 'square', flat: 'butt' } });
      mark.addBinding(params, 'inset', { label: 'end margin', min: 0, max: 200, step: 1 });
      mark.addBinding(params, 'crossbar', { label: 'crossbar', min: 60, max: 411, step: 0.5 });
      mark.addBinding(params, 'gap', { label: 'crossbar gap', min: 20, max: 200, step: 0.5 });
      mark.addBinding(params, 'columns', { label: 'spread', min: 0.5, max: 1.12, step: 0.005 });
      mark.addBinding(params, 'invert', { label: 'invert' });
    }
    pane.on('change', () => { paintGround(params); draw(); save(); });
  };
  if (paneWasOpen()) openPane();
  document.addEventListener('keydown', async (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey || typing(e)) return;
    const key = e.key.toLowerCase();
    // (v3's labyrinth walks on WASD.)
    if ((key === 'd' || key === 'c') && !document.body.classList.contains('maze-page')) {
      if (key === 'd') params.whiteAccent = !params.whiteAccent;
      if (key === 'c') stepPalette(params, e.shiftKey ? -1 : 1);
      pane?.refresh();
      paintGround(params);
      save();
    }
    if (key !== 'h') return;
    if (!pane) await openPane();
    else pane.hidden = !pane.hidden;
    remember(!pane.hidden);
  });
}

document.addEventListener('keydown', (e) => {
  if (e.key.toLowerCase() === 'g' && !e.metaKey && !e.ctrlKey && !typing(e)) {
    document.body.classList.toggle('show-grid');
  }
});

// Back to top, without leaving #top in the address. On the landing it flies
// back out through the mark.
document.addEventListener('click', (e) => {
  if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || !e.target.closest?.('[data-top]')) return;
  e.preventDefault();
  scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
});

// How we work: the light round the infinity sign, one step at a time (method.js).
if (document.querySelector('.method-loop')) {
  import(`./method.js${build}`).then((m) => m.startMethod()).catch((e) => console.error('[method]', e));
}

// The colour tester, now that the page's colours are read (above).
if (COLOURS_ON && colourState) {
  import(`./colours.js${build}`)
    .then((m) => m.start({ ...colourState, paint: paintGround, palettes: () => paletteList(colourState.params), usePalette, defaults: GROUND_DEFAULTS }))
    .catch((e) => console.error('[colour tester]', e));
}
