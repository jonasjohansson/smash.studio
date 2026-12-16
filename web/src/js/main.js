// Landing: one project's hero seen through the mark, a different one on each
// visit (picked in landing.njk), with who SMASH is in rows of the mask along
// the top and bottom. The mark is the top of a plain page: it scrolls away,
// the studio comes up under it, and past the footer the mark comes up again
// and the page starts over, without end. A click on the mark glides on to the
// studio (with a modifier, it opens the project in the picture, as a link).
// An offering's page runs on into the next offering's in the same way, and a
// project's into the next project (below).
//
// No switches on the site: the design is settled (Jonas, 2026-12-16: "we
// dont want any switches on the site", "the design is settled now"). The
// dive into the mark, the film, the aperture and the glass are gone with
// them; they are in the history before this.

// The modules come from the same build as this script: its address carries
// the build's stamp (base.njk), and so do theirs.
const build = new URL(import.meta.url).search;
const [
  { DEFAULTS, buildMark, markShape, paintMark, paintInfo, toDataUrl },
  { createFeed, typeface },
] = await Promise.all([import(`./mark.js${build}`), import(`./feed.js${build}`)]);

// What the switches kept in a viewer's browser (the panel's settings, the
// colour tester's), cleared: the site looks the same for everyone.
try {
  for (const k of ['smash-mark', 'smash-mark-v2', 'smash-colours-on', 'smash-colours-open']) localStorage.removeItem(k);
  sessionStorage.removeItem('smash-pane');
} catch {}

// The site's mark: thinner slots, rounder bends, square ends set further in
// than mark.js's own (which the identity pages keep).
const MARK_DEFAULTS = { ...DEFAULTS, stroke: 12, corner: 16, caps: 'square', inset: 59 };
// The landing's: who SMASH is, in rows of the mask along the top and bottom.
const LANDING = {
  ...MARK_DEFAULTS,
  info: true,
  infoSize: 0.03, // each row's height, of the screen's (the room round the whole is a slot's width)
  infoGap: 0.012, // between the rows and the mark
  infoSide: 1, // the room at the sides, in slots: one slot wide, as the mark's yellow lines (Jonas, 2026-12-16; above and below, half)
};
const ACCENT = '#f7be04'; // SMASH yellow, main.css's --accent

const stage = document.querySelector('[data-stage]');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

if (stage) {
  const slide = stage.querySelector('.slide');
  const poster = slide.querySelector('img');
  const canvas = document.createElement('canvas');
  slide.append(canvas);
  const ctx = canvas.getContext('2d');
  const mask = document.createElement('canvas');
  const mctx = mask.getContext('2d');
  const params = LANDING;
  let studio = () => {}; // to the studio, under the logo (below)

  let slow = reducedMotion.matches;
  reducedMotion.addEventListener('change', () => {
    slow = reducedMotion.matches;
    fit();
  });
  // The rows' words are in the page (for screen readers too); the email's link
  // lies over its painted letters.
  const rowEls = [...document.querySelectorAll('[data-info] [data-row]')];
  const infoRows = rowEls.map((p) => p.textContent.trim());
  const infoIcons = rowEls.map((p) => (p.dataset.icons || '').split(' ').filter(Boolean)); // drawn after the words
  const mails = [...document.querySelectorAll('[data-mail]')]; // links over their painted words
  let infoReady = false; // the typeface has loaded
  const spaceEl = document.querySelector('[data-space]'); // the mark's screen, under it
  const loopEl = document.querySelector('[data-loop]'); // past the footer, where the landing starts over

  // ---- the mark ---------------------------------------------------------

  let shape = null; // the mark laid out for the current size
  let current = null; // the picture, once it has decoded
  let maskDirty = true; // the mark needs drawing again, not only the picture
  let queued = false;
  // Draw on the next frame, the mark too when `mark`.
  const redraw = (mark) => {
    if (mark) maskDirty = true;
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; render(); });
  };

  function drawMark() {
    const W = slide.clientWidth, H = slide.clientHeight;
    shape = markShape(params, W, H);
    // Where the bottom row starts: the yellow round the mark is brown by then (main.css).
    const contact = shape.rows?.[1];
    if (contact) stage.style.setProperty('--contact', `${contact.y}px`); else stage.style.removeProperty('--contact');
    track();
    redraw(true);
    // Until the canvas has the picture, the poster is masked with CSS.
    if (!current) {
      const url = toDataUrl(buildMark(params, W, H));
      slide.style.webkitMaskImage = url;
      slide.style.maskImage = url;
    }
    slide.classList.add('is-set'); // drawn to the window's size
  }

  // ---- the page under it --------------------------------------------------

  let under = false; // the mark scrolled out of sight
  const intro = document.querySelector('.about-intro-wrap');
  const landedLogo = document.querySelector('[data-landed-logo]');
  // The logo comes in as the introduction comes up from the fold.
  const logoDistance = (box) => {
    const room = innerHeight - 2 * (landedLogo.offsetTop + landedLogo.offsetHeight);
    return Math.max(1, Math.min(box.height, room));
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

  // The height of the studio's foot, its fade into the yellow of the mark
  // coming up (main.css .about::after).
  const aboutEl = document.querySelector('.about');
  const footFade = () => (aboutEl ? parseFloat(getComputedStyle(aboutEl, '::after').height) || 0 : 0);

  function track() {
    if (!spaceEl) return;
    // A screen past the footer is the top of the page again, the same mark at
    // rest on the screen: go there, and whatever was scrolled beyond, on into
    // the page. (Instant: main.css scrolls smoothly otherwise.)
    const at = loopEl ? loopEl.getBoundingClientRect().top + scrollY : Infinity;
    if (scrollY >= at) scrollTo({ top: scrollY - at, behavior: 'instant' });
    // The mark lies at the top of the page (main.css) and scrolls away with
    // it; under the studio's foot it lies again where the page starts over,
    // so it comes up from below and the jump to the top above lands on it in
    // place.
    const tail = scrollY + innerHeight > at - footFade();
    stage.style.top = tail ? `${at}px` : '';
    // Out of sight once the page has covered the screen.
    const over = tail ? 0 : Math.max(0, scrollY - (spaceEl.offsetHeight - innerHeight));
    under = over >= innerHeight && !(intro && intro.getBoundingClientRect().bottom > 0);
    stage.style.visibility = under ? 'hidden' : '';
    document.body.classList.toggle('is-reading', under);
    // Only the mark at rest is a link (not as the footer leaves it); scrolled,
    // the line along the bottom goes.
    const scrolled = scrollY > 0 && !tail;
    stage.inert = scrolled || tail;
    document.body.classList.toggle('is-scrolled', scrolled);
    syncLogo(tail);
  }

  // ---- the picture --------------------------------------------------------

  function show(picture) {
    current = picture;
    redraw();
    if (!slide.classList.contains('is-drawn')) {
      slide.classList.add('is-drawn');
      slide.style.webkitMaskImage = slide.style.maskImage = '';
    }
  }

  // object-fit: cover, by hand.
  function cover(picture) {
    const cw = canvas.width, ch = canvas.height;
    const iw = picture.naturalWidth || picture.width;
    const ih = picture.naturalHeight || picture.height;
    const scale = Math.max(cw / iw, ch / ih);
    const w = iw * scale, h = ih * scale;
    ctx.drawImage(picture, (cw - w) / 2, (ch - h) / 2, w, h);
  }

  // The picture, then the mark cut out of it: whatever the mask leaves clear
  // shows the page behind.
  function render() {
    const cw = canvas.width, ch = canvas.height;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, cw, ch);
    if (!current) return;
    cover(current);
    if (maskDirty) {
      const dpr = cw / slide.clientWidth;
      mctx.setTransform(1, 0, 0, 1, 0, 0);
      mctx.clearRect(0, 0, cw, ch);
      mctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      paintMark(mctx, shape, params.invert);
      // The rows wait for their typeface; the pictures show through their letters.
      if (infoReady) placeMail(paintInfo(mctx, shape, infoRows, params.invert, undefined, infoIcons));
      maskDirty = false;
    }
    ctx.globalCompositeOperation = 'destination-in';
    ctx.drawImage(mask, 0, 0);
    // The bottom row solid: yellow, on the brown the yellow has faded into.
    const contact = shape.rows[1];
    if (contact) {
      const px = cw / slide.clientWidth;
      ctx.globalCompositeOperation = 'source-atop';
      ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || ACCENT;
      ctx.fillRect(0, contact.y * px - 1, cw, contact.h * px + 2);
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
    // The canvas carries the mark's edges too, so it goes to 3x on phones.
    const dpr = Math.min(devicePixelRatio, 3);
    canvas.width = mask.width = Math.round(slide.clientWidth * dpr);
    canvas.height = mask.height = Math.round(slide.clientHeight * dpr);
    drawMark();
  };

  // ---- scrolling, and a click on to the studio ----------------------------

  // The page always opens at the mark.
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  stage.setAttribute('aria-label', 'Enter the SMASH studio');
  document.body.classList.add('is-live');
  addEventListener('scroll', track, { passive: true });
  addEventListener('scrollend', track); // a jump back to the top put off while a fling ran
  poster.decode().then(() => show(poster)).catch(() => {});
  typeface(infoRows.join(' ')).then(() => { infoReady = true; redraw(true); });
  // A click glides on by itself until the studio has come up to just under
  // the logo; a scroll, touch or key of the viewer's own takes over. At rest
  // the click is on the mark; scrolled, or as the footer leaves, the mark is
  // inert and the click falls through to its screen or the tail beneath, and
  // from the tail it glides on round the loop.
  const spaceEnd = () => spaceEl.offsetHeight - innerHeight;
  const settled = () => {
    if (!landedLogo || !intro) return spaceEnd() + innerHeight * 0.2;
    const box = intro.getBoundingClientRect();
    return Math.max(spaceEnd(), box.top + scrollY - landedLogo.offsetTop);
  };
  // The logo on a project's or an offering's page leads here (/#studio):
  // straight to where a click would have glided to, the studio and its
  // offerings under the logo.
  studio = () => { scrollTo({ top: Math.ceil(settled()), behavior: 'instant' }); track(); };
  // Settled there, it stays there when the window is resized or zoomed: the
  // margin, and with it the logo's corner, grows with the width, so the
  // scroll left as it was put the introduction off the logo (Jonas, 2026-12-07).
  let atRest = false;
  addEventListener('scroll', () => { atRest = Math.abs(scrollY - Math.ceil(settled())) <= 1; }, { passive: true });
  addEventListener('resize', () => { if (atRest) studio(); });
  document.addEventListener('click', (e) => {
    if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || !spaceEl) return;
    if (!e.target.closest?.('[data-stage], [data-space], [data-loop]')) return;
    const to = settled();
    const at = loopEl ? loopEl.getBoundingClientRect().top + scrollY : Infinity;
    const tail = scrollY + innerHeight > at;
    if (!tail && scrollY >= to - 1) return;
    e.preventDefault();
    glide(Math.ceil(to), tail ? at : 0);
  });

  // A cursor of its own where a click goes on, as on gentilhomme.com: a plus
  // in the accent that follows the pointer (Jonas, 2026-12-06). With a mouse
  // only; the pointer's own arrow comes back over links, the studio and once
  // a click would do nothing.
  if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
    const plus = Object.assign(document.createElement('div'), { className: 'plus-cursor' });
    plus.setAttribute('aria-hidden', 'true');
    document.body.append(plus);
    const root = document.documentElement;
    let x = -100, y = -100, px = x, py = y, shown = false, moving = 0;
    const wouldGo = () => {
      const at = loopEl ? loopEl.getBoundingClientRect().top + scrollY : Infinity;
      return scrollY + innerHeight > at || scrollY < settled() - 1;
    };
    const show = (on) => {
      if (on === shown) return;
      shown = on;
      plus.classList.toggle('is-on', on);
      root.classList.toggle('has-plus-cursor', on);
    };
    const follow = () => {
      px += (x - px) * 0.35;
      py += (y - py) * 0.35;
      plus.style.transform = `translate(${px}px, ${py}px)`;
      moving = Math.abs(x - px) + Math.abs(y - py) > 0.3 ? requestAnimationFrame(follow) : 0;
    };
    const update = (target) => {
      const link = target?.closest?.('a, button, input, select, textarea, label, dialog, [role="dialog"]');
      show(!!target?.closest?.('[data-stage], [data-space], [data-loop]') && (!link || link.matches('[data-stage]')) && wouldGo());
    };
    let last = null;
    addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse' && e.pointerType !== 'pen') return show(false);
      if (!shown) { px = e.clientX; py = e.clientY; } // no glide in from where it was hidden
      x = e.clientX; y = e.clientY; last = e.target;
      update(last);
      if (!moving) moving = requestAnimationFrame(follow);
    }, { passive: true });
    // The page moves under a still pointer: whether a click goes on changes too.
    addEventListener('scroll', () => { if (last) update(document.elementFromPoint(x, y)); }, { passive: true });
    document.addEventListener('pointerleave', () => show(false));
    addEventListener('blur', () => show(false));
    addEventListener('pointerdown', () => plus.classList.add('is-down'));
    addEventListener('pointerup', () => plus.classList.remove('is-down'));
  }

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
// drawn to the picture's size, as on the landing.
if (!stage) {
  const drawOne = (el) => {
    el.style.webkitMaskImage = el.style.maskImage = toDataUrl(buildMark({ ...MARK_DEFAULTS, info: false }, el.clientWidth, el.clientHeight));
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
        window.shuffleTiles?.(copy.querySelector('.category-tiles')); // a new order each time round (category.njk)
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
}

// Back to top, without leaving #top in the address.
document.addEventListener('click', (e) => {
  if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || !e.target.closest?.('[data-top]')) return;
  e.preventDefault();
  scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
});

// How we work: the light round the infinity sign, one step at a time (method.js).
if (document.querySelector('.method-loop')) {
  import(`./method.js${build}`).then((m) => m.startMethod()).catch((e) => console.error('[method]', e));
}
