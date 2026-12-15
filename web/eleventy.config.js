import fs from 'node:fs/promises';
import path from 'node:path';
import Image from '@11ty/eleventy-img';
import sharp from 'sharp';
import markdownIt from 'markdown-it';
import { asset, listed, readProjects } from './scripts/projects.js';
import { readCategories } from './scripts/categories.js';
import { compose, indexLayout } from './scripts/compose.js';
import { ogCard, ogImage, summary } from './scripts/og.js';
import { favicon } from './scripts/favicon.js';

const md = markdownIt({ html: true, linkify: true });
const external = (html) => html.replace(/<a href="(https?:[^"]*)">/g, '<a href="$1" target="_blank" rel="noopener">');

// Only the best (Jonas, 2026-12-06): up to 2800 px for a retina screen's
// full width, at a high quality; WebP alone (every browser reads it), which
// keeps the site inside GitHub Pages' 1 GB with the larger size.
const IMAGE_OPTIONS = {
  widths: [640, 1280, 2000, 2800],
  formats: ['webp'],
  outputDir: 'dist/img/',
  urlPath: '/img/',
  sharpWebpOptions: { quality: 86 },
};

// An interrupted build can leave empty files that eleventy-img counts as
// cache hits. Share one fresh render across all uses of the same picture.
const repairs = new Map();
async function imageVariants(src) {
  const meta = await Image(src, IMAGE_OPTIONS);
  const empty = meta.webp.find((file) => file.size === 0);
  if (!empty) return meta;
  if (!repairs.has(empty.outputPath)) {
    repairs.set(empty.outputPath, Image(src, { ...IMAGE_OPTIONS, useCache: false }));
  }
  return repairs.get(empty.outputPath);
}

/** `<picture>` at the widths the grid actually uses; `sizes` comes from the column span. */
async function image(src, alt = '', sizes = '100vw', loading = 'lazy', className = '') {
  const meta = await imageVariants(src);
  return Image.generateHTML(meta, {
    alt, sizes, loading, decoding: 'async',
    ...(className && { class: className }),
    ...(loading === 'eager' && { fetchpriority: 'high' }),
  });
}

/**
 * Just a URL, for code that loads images itself (the slideshow).
 * Same options as `image`, so it reuses those files rather than making more.
 */
async function imageSrc(src, width = 640, format = 'webp') {
  const sizes = (await imageVariants(src))[format];
  return (sizes.filter((s) => s.width <= width).at(-1) ?? sizes[0]).url;
}

/** A project's hero picture: its first picture, or the poster of its first film, else its cover. */
function heroSrc(p) {
  const hero = (p.rows ?? compose(p)).hero;
  return hero?.type === 'video' ? (hero.poster ?? p.cover?.src) : (hero?.src ?? p.cover?.src);
}

// True puts the unlisted projects in the index and their offerings' pages
// too (still off the landing and out of the search engines). False since
// 2026-12-06: Unlisted (in Pages CMS) hides a project everywhere, LEGO and
// Klarna Bubbles for now.
const LIST_UNLISTED = false;
const listedHere = (p) => !p.unlisted || LIST_UNLISTED;

/** Words to find a project by in the index (main.js): lower case, no accents. */
const plain = (s) => String(s ?? '').normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim();
let clientsOf = null; // slug -> the clients' names (src/clients/clients.json)
async function clientNames(slug) {
  if (!clientsOf) {
    clientsOf = {};
    for (const c of JSON.parse(await fs.readFile('src/clients/clients.json', 'utf8'))) {
      if (c.project) (clientsOf[c.project] ??= []).push(c.name);
    }
  }
  return clientsOf[slug] ?? [];
}

/** A project as a card: in its offering's list, and in the index of every project (index.njk). */
async function cardOf({ slug, title, caption, place, city, year, thumb, preview, blocks, tags, categories = [], credits: team = [] }) {
  const credits = blocks.filter((b) => b.type === 'credits' || (b.type === 'text' && /^credits$/i.test(b.label ?? '')));
  const lead = blocks.find((b) => b.type === 'text' && !/^credits$/i.test(b.label ?? ''));
  return {
    slug, title, caption, year, cover: thumb,
    place, city: city || place?.split(', ').at(-1),
    // What the index's search looks through: its name, where and for whom,
    // the year, its clients, the names in its credits and its introduction.
    search: plain([title, caption, city, year, ...categories, ...(tags ?? []), ...(await clientNames(slug)), ...team.map((c) => `${c.role} ${c.names}`),
      ...credits.map((b) => (typeof b.content === 'string' ? b.content : JSON.stringify(b.items ?? b.content ?? ''))),
      lead?.content].join(' ').replace(/https?:\S+|[[\]()*_#<>"&]/g, ' ')),
    // Its film (its first, or the one chosen), for its card to play while
    // pointed at (main.js).
    preview: preview ?? null,
    // Its card in the index, made here: async shortcodes render nothing
    // inside includes.
    card: thumb ? await image(thumb.src, thumb.alt ?? '', '(max-width: 720px) 50vw, 17vw') : '',
  };
}

export default function (config) {
  config.addPassthroughCopy({ 'src/css': 'css', 'src/fonts': 'fonts', 'src/js': 'js', 'src/CNAME': 'CNAME', 'src/brand': 'brand', 'src/reel': 'reel', 'src/clients': 'clients', 'src/typeface': 'typeface' });
  // The typography round (its page and the type tester) only on our own machines: its fonts are licensed to the
  // desktop and kept out of git, so the deploy (CI) builds without it.
  if (!process.env.CI) config.addPassthroughCopy({ 'src/typography': 'typography' });
  // The videos of the projects on the site, and their poster frames.
  for (const { slug, data } of listed('projects')) {
    for (const b of (data.blocks ?? []).filter((b) => b.type === 'video')) {
      config.addPassthroughCopy(asset(`projects/${slug}`, b.src));
      if (b.poster) config.addPassthroughCopy(asset(`projects/${slug}`, b.poster));
    }
  }
  config.addWatchTarget('src/');
  config.addWatchTarget('scripts/');
  config.addWatchTarget('projects/');
  config.addWatchTarget('categories/');

  // Typesetting, on every page: a short word (one or two letters, or "the")
  // never ends a line; it goes on to the next with the word after it
  // ("a story, a / physical" became "a story, / a physical": Jonas,
  // 2026-12-06). Only in the text, never in tags, scripts or styles.
  const SHORT = /(?<=^|[\s(“‘"'])([A-Za-zÅÄÖÉÜåäöéü]{1,2}|the|The|THE) +(?=[^\s<])/g;
  const RAW = /^<(\/?)(script|style|textarea|pre|code|title)\b/i;
  config.addTransform('short-words', function (content) {
    if (!(this.page.outputPath || '').endsWith('.html')) return content;
    let raw = 0;
    return content.split(/(<[^>]*>)/).map((part) => {
      if (part.startsWith('<')) {
        const m = RAW.exec(part);
        if (m && !part.endsWith('/>')) raw = Math.max(0, raw + (m[1] ? -1 : 1));
        return part;
      }
      return raw ? part : part.replace(SHORT, '$1\u00a0');
    }).join('');
  });

  // Introduce all five offerings before continuing in their usual order.
  // Sort just the index, leaving the landing, offerings and feed independent.
  const picks = new Map([
    'to-those-who-wait', 'dome-conductor', 'elemental', 'vi-kommer-i-fred', 'matilda',
    'love-at-first-sight', 'forest', 'jagad', 'butterflies', 'ocean-labs',
  ].map((slug, i) => [slug, i]));
  config.addFilter('projectIndex', (categories, more) => {
    const cards = categories.flatMap((c) => c.projects.filter((p) => p.home).map((p) => ({ ...p, offering: c.slug })));
    cards.push(...more.map((p) => ({ ...p, offering: 'more' })));
    const rank = (p) => picks.get(p.slug) ?? picks.size;
    return cards.sort((a, b) => rank(a) - rank(b));
  });
  config.addFilter('md', (text) => external(md.render(text || '')));
  config.addFilter('mdInline', (text) => external(md.renderInline(text || '')));
  config.addFilter('year', (date) => new Date(date).getFullYear());
  config.addFilter('pad', (n) => String(n).padStart(2, '0'));
  config.addAsyncShortcode('image', image);
  config.addAsyncShortcode('imageSrc', imageSrc);

  config.addGlobalData('projects', async () => {
    const projects = (await readProjects('projects')).map((p) => ({ ...p, rows: compose(p) }));
    const index = indexLayout(projects);
    // A project's page runs on without end (feed.js): round the projects of
    // its offering from itself, newest first, then round each offering after
    // it in turn, and back to itself; without JavaScript, by the link to the
    // next of them. Shared, it shows its card's picture and the start of its
    // introduction.
    const offerings = readCategories('categories').map((c) => c.slug);
    const shown = projects.filter((q) => !q.unlisted); // an unlisted one is in no other's round
    const of = (slug) => shown.filter((q) => q.category === slug);
    const from = (list, p) => { const i = list.indexOf(p); return i < 0 ? [p, ...list] : [...list.slice(i), ...list.slice(0, i)]; };
    // For the strip of every project at the foot of a project's page
    // (strip.js): its card's picture, small, and its first film; and its
    // tab's icon, its hero through the logo (favicon.js), for the feed to
    // show as it reads on into it (feed.js).
    const thumbs = Object.fromEntries(await Promise.all(projects.map(async (p) => [p.slug, {
      thumb: (p.thumb ?? p.cover) ? await imageSrc((p.thumb ?? p.cover).src, 640, 'webp') : null,
      film: p.blocks.find((b) => b.type === 'video')?.src ?? null,
      icon: await favicon(heroSrc(p), p.focus),
    }])));
    return Promise.all(projects.map(async (p, i) => {
      const at = offerings.indexOf(p.category);
      // Unlisted: itself, then the offerings' projects; in no offering (More
      // work in the index): itself, then every one listed.
      const round = p.unlisted ? [p, ...offerings.flatMap(of)]
        : at < 0 ? from(shown, p)
        : [...from(of(p.category), p), ...[...offerings.slice(at + 1), ...offerings.slice(0, at)].flatMap(of)];
      const next = round[1] ?? null;
      return {
        ...p, tile: index[i], round: round.map(({ slug, title, category }) => ({ slug, title, category, ...thumbs[slug] })), next,
        icon: thumbs[p.slug].icon,
        // Shared: its card picture with its name over it (og.js), and what
        // kind of work it is and where, then its introduction.
        description: summary(p.rows.lead?.content),
        share: [p.caption, summary(p.rows.lead?.content, 220)].filter(Boolean).join('. '),
        og: await ogCard((p.thumb ?? p.cover).src, p.title), ogAlt: (p.thumb ?? p.cover).alt || [p.title, p.caption].filter(Boolean).join(': '),
      };
    }));
  });
  // One picture per project, independent of changes to its page opening.
  config.addGlobalData('frames', async () => {
    const projects = await readProjects('projects');
    const frames = [];
    for (const p of projects.filter((q) => !q.unlisted)) {
      const src = p.landing?.src ?? heroSrc(p);
      if (!src) continue;
      frames.push({
        slug: p.slug,
        s: await imageSrc(src, 1280, 'webp'),
        l: await imageSrc(src, 2000, 'webp'),
        x: await imageSrc(src, 2800, 'webp'),
      });
    }
    return frames;
  });
  config.addGlobalData('poster', async () => {
    const projects = (await readProjects('projects')).filter((p) => !p.unlisted);
    const first = projects.filter((p) => p.featured).sort((a, b) => a.featured - b.featured)[0]
      ?? projects.find((p) => p.cover?.ar > 1.2) ?? projects[0];
    // Shared, the landing (and any page without a picture of its own) shows
    // this picture through the mark, as the landing opens.
    // Its hero, as the landing's one picture (frames, main.js).
    return { slug: first.slug, src: await imageSrc(first.landing?.src ?? heroSrc(first) ?? first.cover.src, 1280, 'webp'), og: await ogImage(first.cover.src, { mark: true }) };
  });
  // The studio's offerings (categories/): under its introduction on the
  // landing, a tall picture each, leading to its own page with its projects.
  config.addGlobalData('categories', async () => {
    const projects = (await readProjects('projects')).filter(listedHere);
    const categories = readCategories('categories');
    for (const p of projects) {
      for (const k of p.categories) if (!categories.some((c) => c.slug === k)) console.warn(`[smash] ${p.slug}'s category '${k}' is no offering`);
    }
    return Promise.all(categories.map(async (c) => {
      // `project/file`, or its path on the site (/projects/project/file).
      const [from, src] = String(c.picture).replace(/^\/projects\//, '').split('/');
      const block = projects.find((q) => q.slug === from)?.blocks.find((b) => b.type === 'image' && path.basename(b.src) === src);
      if (!block) throw new Error(`${c.name}'s picture, ${c.picture}, is not an image of a project on the site`);
      // A tall panel crops the picture to its height: nearly the screen's on
      // a desktop, 5:4 of the width on a phone.
      const ar = Math.max(1, block.ar);
      const work = projects.filter((p) => p.categories.includes(c.slug));
      const first = work.findIndex((p) => p.slug === c.firstProject);
      if (first > 0) work.unshift(...work.splice(first, 1));
      const feature = work[0]?.blocks.find((b) => b.type === 'image' && '/' + b.src === c.feature) ?? work[0]?.thumb;
      return {
        ...c, feature,
        // Its words, one to a line in a title; an ampersand keeps to the word
        // after it ("& Exhibitions", never "&" alone: Jonas, 2026-12-06).
        words: c.name.replace(/ & /g, ' &\u00a0').split(' '),
        hero: { src: block.src, alt: block.alt ?? '' },
        picture: await image(block.src, block.alt ?? '', `(max-width: 720px) ${Math.ceil(125 * ar)}vw, ${Math.ceil(100 * ar)}vh`),
        // Each with `home` where this is the first of its offerings: the index
        // shows a project once, there, though it may sit in several (Jonas,
        // 2026-12-07: "some projects show twice"); its search still finds it
        // by any of them.
        projects: await Promise.all(work.map(async (p) => ({
          ...(await cardOf(p)), home: p.categories.find((k) => categories.some((o) => o.slug === k)) === c.slug,
        }))),
        // Its projects' card pictures, to go by in its card on the landing
        // while pointed at (main.js).
        slides: await Promise.all(work.filter((p) => p.thumb && !p.unlisted).map((p) => imageSrc(p.thumb.src, 1280, 'webp'))),
        // Shared, its picture with its name over it, as its card on the landing.
        description: summary(c.intro), share: summary(c.intro, 240), og: await ogCard(block.src, c.name), ogAlt: block.alt ?? c.name,
      };
    }));
  });
  // The work in none of the offerings (no category: films, stills), listed
  // in the index after them, under More work (index.njk).
  // The years there is work from, newest first: the index's quick filters.
  config.addGlobalData('years', async () =>
    [...new Set((await readProjects('projects')).filter((p) => !p.unlisted).map((p) => p.year))].sort((a, b) => b - a));
  config.addGlobalData('more', async () => {
    const projects = (await readProjects('projects')).filter(listedHere);
    const offerings = readCategories('categories').map((c) => c.slug);
    return Promise.all(projects.filter((p) => !p.categories.some((k) => offerings.includes(k))).map(cardOf));
  });
  // The people in the studio (team/team.json), each with a portrait from
  // team/, in black and white (main.css).
  config.addWatchTarget('team/');
  config.addGlobalData('team', async () => {
    const people = JSON.parse(await fs.readFile('team/team.json', 'utf8'));
    return Promise.all(people.map(async (p) => ({
      ...p,
      // No portrait yet: the card shows their initials until there is one.
      picture: p.picture ? await image(asset('team', p.picture), p.name, '(max-width: 720px) 33vw, 22vw') : null,
      initials: p.name.split(' ').map((w) => w[0]).join(''),
    })));
  });
  // The clients on the landing (src/clients/clients.json), each logo at its
  // own proportions, read from the file.
  config.addGlobalData('clients', async () => {
    const clients = JSON.parse(await fs.readFile('src/clients/clients.json', 'utf8'));
    return Promise.all(clients.map(async (c) => {
      if (!c.logo) return c;
      const { width, height } = await sharp(path.join('src', c.logo)).metadata();
      return { ...c, width, height };
    }));
  });
  // Stamped on every stylesheet and script address, so a page is never shown
  // with a stylesheet or script from an earlier build still in the browser's
  // cache (GitHub Pages lets them be kept for ten minutes).
  const build = Date.now().toString(36);
  config.addGlobalData('build', build);
  config.addGlobalData('site', { url: 'https://smash.studio', name: 'SMASH' });
  config.addGlobalData('featured', async () =>
    (await readProjects('projects')).filter((p) => p.featured && !p.unlisted).sort((a, b) => a.featured - b.featured));

  return {
    dir: { input: 'pages', includes: '../_includes', data: '../_data', output: 'dist' },
    templateFormats: ['njk'],
    htmlTemplateEngine: 'njk',
  };
}
