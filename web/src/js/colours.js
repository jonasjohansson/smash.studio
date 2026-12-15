// The colour tester: the site's colours tried on the site itself, on every
// page, beside the type tester (Jonas, 2026-12-06: "a color changer like we
// have the typography changer, so i can test colors"). A small round button
// at the bottom left, next to the type tester's Aa, opens its panel: a palette
// to start from (C steps through them too), then each colour on its own: the
// ground of the landing and the offerings, a project's page and how much of
// the project's colour it takes, the text, the accent (titles, the logo, the
// controls), and the links (each project's own colour, or one for all).
//
// main.js starts it on our own machines, and anywhere with ?colours=1 in the
// address (kept in this browser; ?colours=0 puts it away). Dark and Light
// at the top switch between SMASH's own colours and a light palette to try. The colours are the
// H panel's own ('smash-mark', main.js's params), so the two never disagree,
// and they carry from page to page. Copy link gives a link that shows the page
// in these colours (and the tester with it), without keeping them.

const OPEN = 'smash-colours-open';
const QUERY = { ground: 'bg', page: 'page', pageTint: 'tint', ink: 'ink', accent: 'accent', link: 'link' };

const STYLE = `
.ct-fab { position: fixed; left: 50px; bottom: 10px; z-index: 120; width: 32px; height: 32px; border-radius: 50%; border: 1px solid #3a3530; background: conic-gradient(var(--accent), var(--ink), var(--page, #101016), var(--bg), var(--accent)); cursor: pointer; opacity: 0.7; padding: 0; }
.ct-fab:hover, .ct-fab[aria-expanded="true"] { opacity: 1; }
.ct-panel { position: fixed; left: 10px; bottom: 50px; z-index: 121; width: min(300px, calc(100vw - 24px)); max-height: calc(100vh - 80px); overflow: auto; display: grid; gap: 10px; padding: 14px; background: #171513; color: #efece6; border: 1px solid #3a3530; box-shadow: 0 12px 40px rgba(0, 0, 0, 0.45); font: 400 13px/1.35 "Neue Montreal", "Helvetica Neue", Arial, sans-serif; text-transform: none; letter-spacing: 0; -webkit-user-select: none; user-select: none; }
.ct-panel[hidden] { display: none; }
.ct-panel * { box-sizing: border-box; font-family: inherit; }
.ct-panel .ct-k { font-size: 11px; letter-spacing: 0.06em; text-transform: uppercase; color: #8d877f; display: flex; justify-content: space-between; }
.ct-panel .ct-k output { color: #efece6; font-variant-numeric: tabular-nums; letter-spacing: 0; text-transform: none; }
.ct-panel select { width: 100%; background: #0e0c0b; color: #efece6; border: 1px solid #3a3530; padding: 6px 8px; font-size: 13px; }
.ct-panel .ct-row { display: grid; grid-template-columns: 1fr auto; align-items: center; gap: 10px; }
.ct-panel .ct-row span small { display: block; color: #8d877f; font-size: 11px; }
.ct-panel input[type="color"] { width: 44px; height: 28px; padding: 0; border: 1px solid #3a3530; background: none; cursor: pointer; }
.ct-panel input[type="color"]:disabled { opacity: 0.3; cursor: default; }
.ct-panel input[type="range"] { width: 100%; accent-color: #efece6; margin: 0; }
.ct-panel .ct-check { display: flex; gap: 8px; align-items: center; color: #efece6; }
.ct-panel .ct-acts { display: flex; flex-wrap: wrap; gap: 6px; padding-top: 10px; border-top: 1px solid #3a3530; }
.ct-panel button { background: none; border: 1px solid #3a3530; color: #8d877f; padding: 5px 9px; font-size: 12px; cursor: pointer; }
.ct-panel button:hover { color: #efece6; border-color: #efece6; }
.ct-panel .ct-keys { margin: 0; color: #8d877f; font-size: 11px; }
.ct-panel .ct-seg { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
.ct-panel .ct-seg button { padding: 8px; font-size: 13px; }
.ct-panel .ct-seg button[aria-pressed="true"] { color: #171513; background: #efece6; border-color: #efece6; }
.ct-toast { position: fixed; left: 90px; bottom: 12px; z-index: 120; padding: 8px 10px; background: #171513; color: #efece6; border: 1px solid #3a3530; font: 400 12px/1.4 "Neue Montreal", sans-serif; pointer-events: none; }
`;

const read = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key) ?? 'null') ?? fallback; } catch { return fallback; } };
const write = (key, v) => { try { localStorage.setItem(key, JSON.stringify(v)); } catch {} };
const hex = (c) => /^#[0-9a-f]{6}$/i.test(c ?? '');
// Light enough for dark text (as main.js's isLight).
const isLightHex = (c) => {
  if (!hex(c)) return false;
  const l = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
  return (l + 0.05) / 0.05 >= 1.05 / (l + 0.05);
};

/**
 * Start the tester. `params` and `save` are main.js's (the H panel's colours),
 * `paint` paints them on the page, `palettes()` lists the palettes,
 * `usePalette(params, value)` takes one, `defaults` are the site's own.
 */
export function start({ params, save, paint, palettes, usePalette, defaults }) {
  // A link's colours: shown, not kept.
  const q = new URLSearchParams(location.search);
  let linked = false;
  for (const [k, name] of Object.entries(QUERY)) {
    const v = q.get(name);
    if (v == null) continue;
    if (k === 'pageTint') { if (Number.isFinite(Number(v))) params.pageTint = Number(v); } else if (hex(`#${v}`)) params[k] = `#${v}`;
    if (k === 'link') params.linkOwn = false;
    linked = true;
  }
  if (linked) { params.palette = 'custom'; paint(params); }
  const keep = () => { if (!linked) save(); };

  document.head.append(Object.assign(document.createElement('style'), { textContent: STYLE }));
  const fab = Object.assign(document.createElement('button'), { type: 'button', className: 'ct-fab', title: 'Colours' });
  fab.setAttribute('aria-label', 'Colours');
  fab.setAttribute('aria-expanded', 'false');
  const panel = document.createElement('div');
  panel.className = 'ct-panel';
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-label', 'Colour tester');
  panel.hidden = true;
  const colour = (k, label, note) => `<label class="ct-row"><span>${label}${note ? `<small>${note}</small>` : ''}</span><input type="color" data-k="${k}"></label>`;
  panel.innerHTML = `
    <div class="ct-seg"><button type="button" data-scheme="dark">Dark</button><button type="button" data-scheme="light">Light</button></div>
    <label><span class="ct-k">Palette (C)</span><select data-k="palette"></select></label>
    ${colour('ground', 'Background', 'the landing and the offerings')}
    ${colour('page', 'Project page', 'its ground, under the tint')}
    <label><span class="ct-k">Project's colour in it<output data-for="pageTint"></output></span><input type="range" data-k="pageTint" min="0" max="40" step="1"></label>
    ${colour('ink', 'Text')}
    ${colour('accent', 'Accent', 'titles, the logo, the controls')}
    <label class="ct-check"><input type="checkbox" data-k="whiteAccent"> Accent in the text's colour (D)</label>
    <label class="ct-check"><input type="checkbox" data-k="linkOwn"> Links in each project's own colour</label>
    ${colour('link', 'Links', 'one colour for every project')}
    <div class="ct-acts"><button type="button" data-a="link">Copy link</button><button type="button" data-a="hex">Copy colours</button><button type="button" data-a="reset">Reset</button></div>
    <p class="ct-keys">Kept in this browser, from page to page, with the H panel's colours. Esc shuts it.</p>`;
  document.body.append(panel, fab);
  const $ = (s) => panel.querySelector(s);

  function fill() {
    const sel = $('select[data-k="palette"]');
    const list = palettes();
    sel.innerHTML = [...list.map((x) => `<option value="${x.value}">${x.name}</option>`), '<option value="custom">Your own</option>'].join('');
    sel.value = list.some((x) => x.value === params.palette) ? params.palette : 'custom';
    for (const k of ['ground', 'page', 'ink', 'accent', 'link']) $(`input[data-k="${k}"]`).value = hex(params[k]) ? params[k].toLowerCase() : defaults[k];
    $('input[data-k="pageTint"]').value = params.pageTint ?? defaults.pageTint;
    $('output[data-for="pageTint"]').textContent = `${params.pageTint ?? defaults.pageTint} %`;
    $('input[data-k="whiteAccent"]').checked = !!params.whiteAccent;
    $('input[data-k="linkOwn"]').checked = params.linkOwn !== false;
    $('input[data-k="link"]').disabled = params.linkOwn !== false;
    const light = isLightHex(params.ground);
    panel.querySelectorAll('[data-scheme]').forEach((b) => b.setAttribute('aria-pressed', String((b.dataset.scheme === 'light') === light)));
  }
  const changed = () => { paint(params); keep(); };
  const setOpen = (open) => {
    panel.hidden = !open;
    fab.setAttribute('aria-expanded', String(open));
    write(OPEN, open);
    if (open) fill();
  };
  fab.addEventListener('click', () => setOpen(panel.hidden));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !panel.hidden) setOpen(false); });
  // C, D and the H panel change the colours too: the panel follows.
  document.addEventListener('smash:colours', () => { if (!panel.hidden) fill(); });

  panel.addEventListener('input', (e) => {
    const k = e.target.dataset?.k;
    if (!k) return;
    if (k === 'palette') {
      if (e.target.value !== 'custom') usePalette(params, e.target.value);
    } else if (k === 'whiteAccent' || k === 'linkOwn') params[k] = e.target.checked;
    else if (k === 'pageTint') params.pageTint = Number(e.target.value);
    else {
      params[k] = e.target.value;
      if (['ground', 'ink', 'accent'].includes(k)) params.palette = 'custom';
    }
    changed();
    fill();
  });
  panel.addEventListener('click', async (e) => {
    // Dark or light at one click: SMASH's own, or the light palette to try.
    const scheme = e.target.closest('[data-scheme]')?.dataset.scheme;
    if (scheme) { usePalette(params, scheme === 'light' ? 'light-black' : 'smash'); params.whiteAccent = false; changed(); fill(); return; }
    const act = e.target.closest('[data-a]')?.dataset.a;
    if (act === 'reset') {
      for (const k of ['palette', 'ground', 'ink', 'accent', 'page', 'pageTint', 'linkOwn', 'link', 'whiteAccent']) params[k] = defaults[k];
      linked = false;
      changed();
      fill();
    }
    if (act === 'link') { await navigator.clipboard?.writeText(link()).catch(() => {}); say('Link copied.'); }
    if (act === 'hex') { await navigator.clipboard?.writeText(summary()).catch(() => {}); say('Colours copied.'); }
  });

  let toast = null, timer = 0;
  function say(text) {
    toast ??= Object.assign(document.createElement('div'), { className: 'ct-toast' });
    toast.textContent = text;
    document.body.append(toast);
    clearTimeout(timer);
    timer = setTimeout(() => toast.remove(), 2200);
  }
  // A link to this page in these colours (what differs from the site's own).
  function link() {
    const u = new URL(location.pathname, location.origin);
    u.searchParams.set('colours', '1');
    for (const [k, name] of Object.entries(QUERY)) {
      if (k === 'link' && params.linkOwn !== false) continue;
      const v = k === 'accent' && params.whiteAccent ? params.ink : params[k];
      if (v !== defaults[k]) u.searchParams.set(name, String(v).replace(/^#/, ''));
    }
    return u.href;
  }
  // The colours as words, to paste into a message or a note.
  function summary() {
    const accent = params.whiteAccent ? params.ink : params.accent;
    return [`Background ${params.ground}`, `Project page ${params.page} (${params.pageTint} % of the project's colour)`, `Text ${params.ink}`, `Accent ${accent}`,
      `Links ${params.linkOwn === false ? params.link : "each project's own colour"}`].join('\n');
  }

  if (read(OPEN, false)) setOpen(true);
}
