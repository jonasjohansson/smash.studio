/**
 * The hero and introduction lead into one gallery row, the full story,
 * then the remaining pictures and credits. Compose the gallery on its own
 * so paragraph breaks never split an image pair.
 */
export const SIZES = {
  bleed: [1, 12],
  full: [1, 12],
  large: [2, 10],
  left: [1, 7],
  right: [6, 7],
  'half-left': [1, 6],
  'half-right': [7, 6],
  'small-left': [1, 5],
  'small-right': [8, 5],
};

const SECTION = [1, 8];

const isMedia = (b) => b?.type === 'image' || b?.type === 'video';
const placed = (b) => b.size || b.colStart || b.colSpan;
const tall = (b) => b.ar <= 1; // stands beside others, rather than taking the full width
const cell = (block, [start, span]) => ({ block, start, span });
const PER_ROW = 4;

/**
 * Side by side, each as wide as its shape asks, so all stand the same height.
 * Three or four portraits stay side by side on a phone too (`keeps`); a row
 * with a landscape in it stacks there, or the landscape would be a sliver.
 */
function group(items) {
  const sum = items.reduce((total, b) => total + b.ar, 0);
  const keeps = items.length > 2 && items.every(tall);
  return { kind: 'group', keeps, cells: items.map((block) => ({ block, vw: Math.round((block.ar / sum) * 100) })) };
}

function explicit(b) {
  const [start, span] = SIZES[b.size] ?? [b.colStart ?? 1, b.colSpan ?? 12];
  return [b.colStart ?? start, b.colSpan ?? span];
}

/** How many placed images from i tile one row from column 1 to 12 (0 if none do). */
function authoredRow(blocks, i) {
  let column = 1;
  let n = 0;
  while (isMedia(blocks[i + n]) && placed(blocks[i + n]) && column < 13) {
    const [start, span] = explicit(blocks[i + n]);
    if (start !== column) break;
    column += span;
    n++;
  }
  return column === 13 ? n : 0;
}

// Credits: a list (`type: credits`) or a text labelled "Credits". On a SMASH
// project's page they close it, after its pictures (below).
const credits = (b) => b.type === 'credits' || (b.type === 'text' && /^credits$/i.test(b.label ?? ''));

export function compose(project) {
  const credited = project.blocks.filter(credits);
  const blocks = project.blocks.filter(isMedia);
  const hero = blocks.shift() ?? null;
  const copy = project.blocks.filter((b) => b.type === 'text' && !credits(b));
  const lead = copy.shift() ?? null;
  const rows = [];

  // Group a run of pictures without explicit placements.
  function pictures(run) {
    for (let j = 0; j < run.length;) {
      if (tall(run[j])) {
        let end = j;
        while (run[end + 1] && tall(run[end + 1])) end++;
        const talls = run.slice(j, end + 1);
        if (talls.length === 1) {
          rows.push({ kind: 'lone', block: talls[0] });
        } else {
          // Five make three and two, not four and one.
          const count = Math.ceil(talls.length / PER_ROW);
          for (let k = 0, at = 0; k < count; k++) {
            const n = Math.floor(talls.length / count) + (k < talls.length % count ? 1 : 0);
            rows.push(group(talls.slice(at, at + n)));
            at += n;
          }
        }
        j = end + 1;
      } else if (run[j + 1] && !tall(run[j + 1])) {
        rows.push(group(run.slice(j, j + 2)));
        j += 2;
      } else {
        rows.push({ kind: 'full', cells: [cell(run[j], [1, 12])] });
        j += 1;
      }
    }
  }

  for (let i = 0; i < blocks.length; i++) {
    const b = blocks[i];
    if (placed(b)) {
      const run = authoredRow(blocks, i);
      if (run > 1) {
        rows.push({ ...group(blocks.slice(i, i + run)), placed: true });
        i += run - 1;
      } else if (b.size || explicit(b)[1] === 12) {
        rows.push({ kind: 'full', cells: [cell(b, explicit(b))], placed: true, bleed: b.size === 'bleed' });
      } else {
        rows.push({ kind: 'lone', block: b });
      }
    } else {
      let end = i;
      while (isMedia(blocks[end + 1]) && !placed(blocks[end + 1])) end++;
      pictures(blocks.slice(i, end + 1));
      i = end;
    }
  }

  // A lone portrait joins an adjacent picture or pair when possible.
  const media = (r) => r.cells.map((c) => c.block);
  const single = (r) => r?.kind === 'full' && !r.placed && isMedia(r.cells[0].block);
  const pair = (r) => r?.kind === 'group' && !r.placed && r.cells.length === 2;
  for (let i = 0; i < rows.length; i++) {
    if (rows[i].kind !== 'lone') continue;
    const b = rows[i].block;
    const [prev, next] = [rows[i - 1], rows[i + 1]];
    const mate = [prev, next].find(single) ?? [prev, next].find(pair);
    if (mate && mate === prev) {
      rows.splice(i - 1, 2, group([...media(prev), b]));
      i--;
    } else if (mate) {
      rows.splice(i, 2, group([b, ...media(next)]));
    } else {
      rows[i] = { kind: 'full', cells: [cell(b, [1, 12])] };
    }
  }

  // An explicitly chosen opening moves with its entire row.
  if (project.opening) {
    const index = rows.findIndex((r) => media(r).includes(project.opening));
    if (index > 0) rows.unshift(...rows.splice(index, 1));
  }
  if (copy.length) rows.splice(1, 0, { kind: 'section', cells: copy.map((b) => cell(b, SECTION)) });
  if (credited.length) rows.push({ kind: 'credits', cells: credited.map((b) => cell(b, SECTION)) });

  for (const r of rows) {
    // Fit portraits to the screen. Landscape rows use the full gallery width.
    if (r.bleed || (r.kind !== 'group' && r.kind !== 'full')) continue;
    const items = media(r);
    if (items.every((b) => b.ar && tall(b))) {
      r.sum = Number(items.reduce((t, b) => t + b.ar, 0).toFixed(4));
      r.n = items.length;
    }
  }

  return { hero, lead, rows };
}

/**
 * The work index: a repeating rhythm of rows, so the grid reads as designed
 * rather than as a uniform wall of thumbnails.
 */
const INDEX_RHYTHM = [
  [[1, 7], [9, 4]],
  [[1, 4], [5, 4], [9, 4]],
  [[2, 5], [7, 6]],
  [[1, 4], [6, 7]],
];

export function indexLayout(projects) {
  const tiles = [];
  let r = 0;
  while (tiles.length < projects.length) {
    const row = INDEX_RHYTHM[r++ % INDEX_RHYTHM.length];
    row.forEach(([start, span], i) => tiles.push({ start, span, first: i === 0 }));
  }
  return tiles.slice(0, projects.length).map((t) => ({ ...t, ar: t.span >= 6 ? '3 / 2' : '4 / 5' }));
}
