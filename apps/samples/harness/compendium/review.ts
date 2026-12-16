/**
 * The review edition: `review.html`, a screen-first page for judging plates,
 * built from the element inventories the capture step records.
 *
 * Two modes:
 * - **Compare.** One root (the reference, on the left) and one candidate (on the
 *   right). Every view is ranked by how much of it changed against the root,
 *   largest first, with the design system's significance bands. Opening a view
 *   shows root and candidate side by side, the changed elements boxed by kind,
 *   and the changes grouped (`shadow → none ×13`); a group isolates its boxes.
 *   The candidate pane can also swipe or onion-skin over the root.
 * - **Analyse.** One variant alone, with layers for what carries weight: strong,
 *   framed, shadowed and upper-case elements, and misaligned control rows.
 *
 * Everything shown is computed here, in Node, from the inventories
 * (`compareInventories`), so the page is deterministic: the same capture gives
 * the same ranking. The page only filters and draws.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import { BANDS, compareInventories, PROP_LABEL, type PlateComparison } from './diff.ts';
import { inlineStyles } from './html.ts';
import { FLAG, type ElementRecord } from './inventory.ts';
import type { PlateRecord, VariantMetadata } from './layout.ts';
import { comparePixels, maskOverlay, PIXEL_MEASURES, type PixelComparison, type PixelMeasure } from './pixels.ts';
import { encodePng, readPng, type Rgba } from './png.ts';

export interface ReviewManifest {
  /** 2: inventories carry components and token roles; 3: mixes and alphas decomposed into tokens; 4: mixes need a hue token at one end and a whole percentage. */
  schemaVersion: 1 | 2 | 3 | 4;
  variants: readonly VariantMetadata[];
  plates: readonly PlateRecord[];
}

/** Most changes listed per view and pair; the share is always computed from all of them. */
const MAX_CHANGES = 200;
/** Most analysis boxes drawn per layer. */
const MAX_LAYER_BOXES = 400;

const viewKey = (p: PlateRecord) => [p.sample, p.pathId, p.level, p.widthId, p.weight].join('|');

export function writeReviewManifest(outDir: string, variants: readonly VariantMetadata[], plates: readonly PlateRecord[]): string {
  const file = path.join(outDir, 'review', 'manifest.json');
  const manifest: ReviewManifest = { schemaVersion: 4, variants, plates };
  writeFileSync(file, `${JSON.stringify(manifest, null, 1)}\n`, 'utf8');
  return file;
}

export function readReviewManifest(outDir: string): ReviewManifest {
  return JSON.parse(readFileSync(path.join(outDir, 'review', 'manifest.json'), 'utf8')) as ReviewManifest;
}

/**
 * Slot to component, from the package's own slot contract (`api/slots.txt`: one
 * `slot<TAB>Component` per line). A slot the contract does not list is shown as itself.
 */
function readSlotComponents(): Map<string, string> {
  const file = path.resolve(import.meta.dirname, '../../../../packages/design-system/api/slots.txt');
  const map = new Map<string, string>();
  if (!existsSync(file)) return map;
  for (const line of readFileSync(file, 'utf8').split('\n')) {
    const [slot, component] = line.split('\t');
    if (slot && component && component !== '(shared)') map.set(slot, component);
  }
  return map;
}
const SLOT_COMPONENTS = readSlotComponents();
export const componentOf = (slot: string) => (slot ? (SLOT_COMPONENTS.get(slot) ?? slot) : '');

/** What a comparison comes down to, by design-system cause: tokens whose value changed, token switches, off-token colour, and components touched. */
export function causesOf(c: PlateComparison) {
  const count = (map: Map<string, number>, key: string) => map.set(key, (map.get(key) ?? 0) + 1);
  const values = new Map<string, number>();
  const switches = new Map<string, number>();
  const components = new Map<string, number>();
  let offToken = 0;
  let derived = 0;
  for (const ch of c.changes) {
    if (ch.kind === 'moved') continue;
    count(components, componentOf(ch.slot) || 'outside any component');
    for (const p of ch.props) {
      if (p.cause === 'value') count(values, p.token!);
      else if (p.cause === 'switch') count(switches, p.token!);
      else if (p.cause === 'off-token') offToken += 1;
      else if (p.cause === 'derived') derived += 1;
    }
  }
  const sorted = (m: Map<string, number>) => [...m].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
  return { values: sorted(values), switches: sorted(switches), components: sorted(components), offToken, derived };
}

function compactComparison(c: PlateComparison, px: PixelFigures | null) {
  const changes = c.changes.slice(0, MAX_CHANGES);
  return {
    share: c.share,
    px,
    sig: c.significance,
    counts: c.counts,
    total: c.changes.length,
    causes: causesOf(c),
    changes: changes.map((x) => ({ l: x.label, cmp: componentOf(x.slot), k: x.kind, p: x.props.map((p) => [p.prop, p.before, p.after, p.cause ?? null, p.token ?? null]), a: x.root ?? null, b: x.candidate ?? null })),
    groups: c.groups.slice(0, 40).map((g) => ({
      k: g.kind,
      prop: g.prop,
      label: g.prop ? PROP_LABEL[g.prop] : g.kind,
      before: g.before,
      after: g.after,
      n: g.count,
      cause: g.cause ?? null,
      token: g.token ?? null,
      m: g.members.filter((i) => i < MAX_CHANGES),
    })),
  };
}

/** Everything the page draws, computed once. Exported for tests. */
/** Pixel figures for one view and pair, as the page reads them. */
type PixelFigures = Omit<PixelComparison, 'extent'> & { masks: Partial<Record<PixelMeasure, string>> };

/**
 * Everything the page draws, computed once. With `writeMasks`, each pixel
 * measure's changed pixels are written as an overlay under review/masks/, so the
 * opened view can show what that measure counted. Exported for tests.
 */
export function buildReviewData(outDir: string, manifest: ReviewManifest, options: { writeMasks?: boolean } = {}) {
  const inventories = new Map<string, ElementRecord[]>();
  const inventoryOf = (p: PlateRecord): ElementRecord[] | null => {
    if (!p.inventoryPath) return null;
    let inv = inventories.get(p.inventoryPath);
    if (!inv) {
      inv = JSON.parse(readFileSync(path.join(outDir, p.inventoryPath), 'utf8')) as ElementRecord[];
      inventories.set(p.inventoryPath, inv);
    }
    return inv;
  };

  const views = new Map<string, { key: string; sample: string; title: string; level: string; width: string; weight: string; plates: Record<string, PlateRecord> }>();
  for (const p of manifest.plates) {
    const key = viewKey(p);
    const v = views.get(key) ?? { key, sample: p.sample, title: p.sampleTitle, level: p.level, width: p.widthId, weight: p.weight, plates: {} };
    // An absent page leaves the view on one side only, so it reads as added or removed.
    if (!p.absent) v.plates[p.variantId] = p;
    views.set(key, v);
  }

  const layersOf = (inv: ElementRecord[]) => {
    const pick = (flag: number) => inv.filter((e) => e.f & flag).slice(0, MAX_LAYER_BOXES).map((e) => [...e.r, e.l] as const);
    return { strong: pick(FLAG.strong), framed: pick(FLAG.framed), shadow: pick(FLAG.shadow), upper: pick(FLAG.upper), offToken: pick(FLAG.offToken) };
  };

  // Decoded renders are large: keep only the pair being compared.
  const pngs = new Map<string, Rgba>();
  const pngOf = (p: PlateRecord): Rgba | null => {
    if (!p.pixelPath) return null;
    const file = path.join(outDir, p.pixelPath);
    if (!existsSync(file)) return null;
    let img = pngs.get(file);
    if (!img) {
      if (pngs.size >= 2) pngs.clear();
      // An unreadable render is unread by the pixel measures, never a zero score.
      try {
        img = readPng(file);
      } catch {
        return null;
      }
      pngs.set(file, img);
    }
    return img;
  };

  const pixelCache = new Map<string, PixelFigures | null>();
  const coverage: Record<string, { compared: number; rootOnly: string[]; candidateOnly: string[]; failed: string[]; noPixels: string[] }> = {};
  const ids = manifest.variants.map((v) => v.id);
  const comparisons: Record<string, Record<string, ReturnType<typeof compactComparison>>> = {};
  for (const rootId of ids) {
    for (const candId of ids) {
      if (rootId === candId) continue;
      const pair: Record<string, ReturnType<typeof compactComparison>> = {};
      // What could not be compared is said, never read as "no change".
      const cover = { compared: 0, rootOnly: [] as string[], candidateOnly: [] as string[], failed: [] as string[], noPixels: [] as string[] };
      for (const v of views.values()) {
        const a = v.plates[rootId];
        const b = v.plates[candId];
        if (!a && !b) continue;
        if (!b) { cover.rootOnly.push(v.key); continue; }
        if (!a) { cover.candidateOnly.push(v.key); continue; }
        const ia = inventoryOf(a);
        const ib = inventoryOf(b);
        // A side the reviewer cannot see (no review image) is a failed capture, whatever else it recorded.
        if (!ia || !ib || !a.reviewImagePath || !b.reviewImagePath) { cover.failed.push(v.key); continue; }
        cover.compared += 1;
        const height = Math.max(a.viewportHeight, ...ia.map((e) => e.r[1] + e.r[3]), ...ib.map((e) => e.r[1] + e.r[3]));
        const bounded = { width: a.viewportWidth, height: a.viewportHeight >= height ? a.viewportHeight : height };
        const c = compareInventories(ia, ib, bounded);
        // Every box the inventory reported, on either side: pixels inside one are explained.
        const boxes = c.changes.flatMap((x) => [x.root, x.candidate]).filter((r): r is NonNullable<typeof r> => Boolean(r));
        // Pixels are symmetric: one pass per pair of variants serves both directions.
        const pixelKey = [rootId, candId].sort().join('|') + '|' + v.key;
        let px = pixelCache.get(pixelKey);
        if (px === undefined) {
          const pa = pngOf(a);
          const pb = pa && pngOf(b);
          px = null;
          if (pa && pb) {
            const result = comparePixels(pa, pb, boxes, { masks: options.writeMasks });
            const { masks } = result;
            const figures = { yiq: result.yiq, yiq01: result.yiq01, deltaE: result.deltaE, de2000: result.de2000, outside: result.outside };
            const paths: Partial<Record<PixelMeasure, string>> = {};
            if (masks) {
              mkdirSync(path.join(outDir, 'review', 'masks'), { recursive: true });
              const base = `${[rootId, candId].sort().join('--')}--${v.key.replace(/[^A-Za-z0-9._-]+/g, '_')}`;
              for (const m of PIXEL_MEASURES) {
                if (figures[m] === 0) continue;
                const rel = path.posix.join('review', 'masks', `${base}--${m}.png`);
                writeFileSync(path.join(outDir, rel), encodePng(masks.width, masks.height, maskOverlay(masks, m)));
                paths[m] = rel;
              }
            }
            px = { ...figures, masks: paths };
          }
          pixelCache.set(pixelKey, px);
        }
        if (!px) cover.noPixels.push(v.key);
        pair[v.key] = compactComparison(c, px);
      }
      coverage[`${rootId}>${candId}`] = cover;
      comparisons[`${rootId}>${candId}`] = pair;
    }
  }

  return {
    bands: BANDS,
    variants: manifest.variants.map((v) => ({
      id: v.id,
      label: v.label,
      source: v.designSystemSource,
      sha: v.designSystemSha?.slice(0, 9) ?? null,
      dirty: v.designSystemDirty,
    })),
    views: [...views.values()].map((v) => ({
      key: v.key,
      sample: v.sample,
      title: v.title,
      level: v.level,
      width: v.width,
      weight: v.weight,
      plates: Object.fromEntries(
        Object.entries(v.plates).map(([id, p]) => {
          const inv = inventoryOf(p);
          return [
            id,
            {
              img: p.reviewImagePath ?? null,
              skel: p.skeletonPath ?? null,
              vw: p.viewportWidth,
              error: p.error ?? null,
              facts: p.facts ?? null,
              rows: (p.alignment?.worstRows ?? [])
                .filter((r) => r.heightSpreadPx > 1 || r.centerSpreadPx > 1)
                .map((r) => [r.rect.x, r.rect.y, r.rect.width, r.rect.height, `height ±${r.heightSpreadPx}px · centre ±${r.centerSpreadPx}px`] as const),
              layers: inv ? layersOf(inv) : null,
            },
          ];
        }),
      ),
    })),
    comparisons,
    coverage,
    schemaVersion: manifest.schemaVersion,
  };
}

export async function writeReviewHtml(outDir: string, manifest: ReviewManifest): Promise<string> {
  const data = buildReviewData(outDir, manifest, { writeMasks: true });
  const html = await inlineStyles(renderReviewHtml(data));
  const file = path.join(outDir, 'review.html');
  writeFileSync(file, html, 'utf8');
  return file;
}

/** `</` cannot appear inside the data script. */
const json = (value: unknown) => JSON.stringify(value).replace(/</g, '\\u003c');

function renderReviewHtml(data: ReturnType<typeof buildReviewData>): string {
  return `<!doctype html>
<html lang="en" class="bg-neutral-100 text-neutral-900 antialiased">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Samples review</title>
</head>
<body class="min-h-screen font-sans text-sm">
  <header class="sticky top-0 z-30 border-b border-neutral-300 bg-white/95 backdrop-blur">
    <div class="mx-auto flex max-w-[1600px] flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
      <h1 class="m-0 font-mono text-sm font-bold tracking-wide">SAMPLES REVIEW</h1>
      <div role="tablist" aria-label="Mode" class="flex border border-neutral-400">
        <button type="button" role="tab" data-mode="compare" class="cursor-pointer px-3 py-1 font-mono text-xs aria-selected:bg-neutral-900 aria-selected:text-white">Compare</button>
        <button type="button" role="tab" data-mode="analyse" class="cursor-pointer px-3 py-1 font-mono text-xs aria-selected:bg-neutral-900 aria-selected:text-white">Analyse</button>
      </div>
      <label data-for="compare" class="flex items-center gap-2 font-mono text-xs">root
        <select data-ctl="root" class="border border-neutral-400 bg-white px-2 py-1"></select></label>
      <label class="flex items-center gap-2 font-mono text-xs"><span data-ctl="candidate-label">candidate</span>
        <select data-ctl="candidate" class="border border-neutral-400 bg-white px-2 py-1"></select></label>
      <label data-for="measure" class="flex min-w-0 max-w-full items-center gap-2 font-mono text-xs">measure
        <select data-ctl="measure" class="min-w-0 max-w-full border border-neutral-400 bg-white px-2 py-1"></select></label>
      <div data-ctl="filters" class="flex flex-wrap items-center gap-2 font-mono text-xs"></div>
      <div data-ctl="level" role="group" aria-label="Level" class="ml-auto flex border border-neutral-400 font-mono text-xs"></div>
    </div>
  </header>
  <main class="mx-auto max-w-[1600px] px-4 py-4">
    <section data-view="index" aria-label="Views, largest change first"></section>
    <section data-view="detail" hidden></section>
  </main>
  <script type="application/json" id="review-data">${json(data)}</script>
  <script>${REVIEW_SCRIPT}</script>
</body>
</html>
`;
}

/*
 * The page script. Every class it writes is a complete literal inside a
 * class="…" attribute, so `inlineStyles` compiles it with the rest of the page.
 * Colours that depend on data (a change's kind) are inline styles.
 */
const REVIEW_SCRIPT = String.raw`(() => {
  const D = JSON.parse(document.getElementById('review-data').textContent);
  const KIND = {
    restyled: { colour: '#7c3aed', word: 'restyled' },
    resized: { colour: '#d97706', word: 'resized' },
    added: { colour: '#0e7490', word: 'added' },
    removed: { colour: '#be185d', word: 'removed' },
    moved: { colour: '#737373', word: 'moved' },
  };
  const LAYER = {
    strong: { colour: '#dc2626', word: 'strong' },
    framed: { colour: '#2563eb', word: 'framed' },
    shadow: { colour: '#7c3aed', word: 'offset shadow' },
    upper: { colour: '#0d9488', word: 'upper case' },
    offToken: { colour: '#ca8a04', word: 'off-token colour' },
    rows: { colour: '#ea580c', word: 'misaligned rows' },
    // The skeleton's findings (shape.ts): what is wrong with the framing, not how strong it is.
    offCentre: { colour: '#e11d48', word: 'text off centre' },
    crowded: { colour: '#f97316', word: 'text crowded' },
    cutOff: { colour: '#be185d', word: 'text cut off' },
    nested: { colour: '#1d4ed8', word: 'box in a box' },
    stacked: { colour: '#9333ea', word: 'rows as boxes' },
    nearMiss: { colour: '#0f766e', word: 'near-miss edges' },
    steps: { colour: '#a16207', word: 'stepped rules' },
  };
  const SHAPE = ['offCentre', 'crowded', 'cutOff', 'nested', 'stacked', 'nearMiss', 'steps'];
  const shapeCount = (p) => (p.facts?.shape ? SHAPE.reduce((n, k) => n + p.facts.shape[k].length, 0) : null);
  const SIG = { major: 'MAJOR', notable: 'NOTABLE', noise: 'NOISE', none: 'NOT READ' };
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const pct = (x) => (x * 100 >= 10 ? (x * 100).toFixed(0) : (x * 100).toFixed(1)) + '%';
  const nameOf = (id) => D.variants.find((v) => v.id === id)?.label ?? id;

  // Each measure is what one tool counts, on the same renders. The gallery ranks by the chosen one;
  // every card and the opened view show all of them, so where they disagree is in plain sight.
  const MEASURES = [
    { id: 'element', label: 'elements', tool: 'DOM inventory; reflow counts zero', get: (c) => c.share },
    { id: 'de2000', label: 'ΔE2000', tool: 'perceived colour, as looks-same', get: (c) => c.px?.de2000 },
    { id: 'deltaE', label: 'ΔE76', tool: 'colour distance, CIE76', get: (c) => c.px?.deltaE },
    { id: 'yiq01', label: 'YIQ 0.1', tool: 'odiff; pixelmatch 7 default (pixelmatch 8 moved to OKLab)', get: (c) => c.px?.yiq01 },
    { id: 'yiq', label: 'YIQ 0.2', tool: 'Playwright 1.62 comparator, PR evidence today', get: (c) => c.px?.yiq },
  ];
  const measure = () => MEASURES.find((m) => m.id === S.measure) || MEASURES[0];
  // A view with no pixel capture has no value for a pixel measure: it sorts last and says so.
  const valueOf = (c, m) => { const x = (m || measure()).get(c); return typeof x === 'number' ? x : null; };
  const sigOf = (x) => (x == null ? 'none' : x >= D.bands.major ? 'major' : x >= D.bands.noise ? 'notable' : 'noise');
  const byValue = (ca, cb, ka, kb) => (valueOf(cb) ?? -1) - (valueOf(ca) ?? -1) || (ka < kb ? -1 : 1);
  function strip(c) {
    return MEASURES.map((m) => {
      const x = valueOf(c, m);
      const text = esc(m.label) + ' ' + (x == null ? '–' : pct(x));
      return m.id === S.measure ? '<b class="text-neutral-900">' + text + '</b>' : text;
    }).join(' · ');
  }

  // Strength (strength.ts): how much of the first screen is drawn strong, in thousandths of its
  // area. Ranked by edges plus shadows, the part the weight setting controls.
  const chromeOf = (p) => (p && p.facts && p.facts.strength ? Math.round((p.facts.strength.edge + p.facts.strength.shadow) * 10) / 10 : null);
  const partsOf = (p) => { const s = p.facts.strength; return 'edge ' + s.edge + ' · shadow ' + s.shadow + ' · fill ' + s.fill + ' · type ' + s.type + (s.lines != null ? ' · lines ' + s.lines : ''); };
  const signed = (d) => (d > 0 ? '+' : '−') + Math.abs(Math.round(d * 10) / 10);
  function strengthLine(a, b) {
    const x = chromeOf(a), y = chromeOf(b);
    if (x == null || y == null) return '';
    const d = Math.round((y - x) * 10) / 10;
    const la = a.facts.strength.lines, lb = b.facts.strength.lines;
    return '<span class="block truncate font-mono text-[11px]">strength ' + x + ' → <b>' + y + '</b>' + (d ? ' (' + signed(d) + ')' : '') +
      (la != null && lb != null ? ' · lines ' + la + ' → <b>' + lb + '</b>' : '') + '</span>';
  }
  function contributors(p, title) {
    if (!p || !p.facts || !p.facts.strength) return '';
    return '<div class="min-w-0"><p class="m-0 mb-1 font-mono text-xs font-bold">' + esc(title) + ' · strength ' + chromeOf(p) + '</p><p class="m-0 mb-1 font-mono text-[11px] text-neutral-600">' + partsOf(p) + '</p>' +
      '<ol class="m-0 list-none p-0 font-mono text-[11px]">' + p.facts.strength.top.filter((t) => t.score > 0).map((t) => '<li class="truncate"><span class="tabular-nums">' + t.score + '</span> ' + t.kind + ' · ' + esc(t.label) + '</li>').join('') + '</ol></div>';
  }

  const S = {
    mode: 'compare',
    measure: 'element',
    root: D.variants[0].id,
    candidate: (D.variants[1] || D.variants[0]).id,
    level: [...new Set(D.views.map((v) => v.level))][0],
    weight: 'all',
    width: 'all',
    view: null,
    group: null,
    pane: 'candidate',
    mix: 50,
    // Highlights are off until asked for: the pictures come first. One switch shows or hides every overlay.
    marks: false,
    // Skeleton: every image shown as its border-only capture (skeleton.ts), to judge framing without content.
    skel: false,
    kinds: { restyled: true, resized: true, added: true, removed: true, moved: false },
    layers: { strong: true, framed: false, shadow: true, upper: false, offToken: false, rows: true, offCentre: true, crowded: true, cutOff: true, nested: true, stacked: true, nearMiss: true, steps: true },
  };
  // The hash is the page's address: a link opens the same mode, pair, filters and view.
  function readHash() {
    const params = new URLSearchParams(location.hash.slice(1));
    for (const k of ['mode', 'measure', 'root', 'candidate', 'level', 'weight', 'width']) if (params.get(k)) S[k] = params.get(k);
    S.view = params.get('view') || null;
    S.marks = params.get('marks') === '1';
    S.skel = params.get('skel') === '1';
    const levels = [...new Set(D.views.map((v) => v.level))];
    if (!levels.includes(S.level)) S.level = levels[0];
    if (S.mode === 'compare' && S.candidate === S.root) S.candidate = D.variants.find((v) => v.id !== S.root)?.id ?? S.root;
  }
  readHash();
  addEventListener('hashchange', () => { readHash(); S.group = null; render(); });

  const $ = (sel) => document.querySelector(sel);
  const index = $('[data-view=index]');
  const detail = $('[data-view=detail]');

  function save() {
    const p = new URLSearchParams({ mode: S.mode, measure: S.measure, root: S.root, candidate: S.candidate, level: S.level, weight: S.weight, width: S.width });
    if (S.view) p.set('view', S.view);
    if (S.marks) p.set('marks', '1');
    if (S.skel) p.set('skel', '1');
    if ('#' + p !== location.hash) history.replaceState(null, '', '#' + p);
  }

  function controls() {
    document.querySelectorAll('[data-mode]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.mode === S.mode)));
    document.querySelector('[data-for=compare]').hidden = S.mode !== 'compare';
    $('[data-ctl=candidate-label]').textContent = S.mode === 'compare' ? 'candidate' : 'variant';
    const opt = (v, sel, skip) => v.id === skip ? '' : '<option value="' + esc(v.id) + '"' + (v.id === sel ? ' selected' : '') + '>' + esc(v.label) + '</option>';
    $('[data-ctl=root]').innerHTML = D.variants.map((v) => opt(v, S.root)).join('');
    $('[data-ctl=candidate]').innerHTML = D.variants.map((v) => opt(v, S.candidate, S.mode === 'compare' ? S.root : null)).join('');
    $('[data-for=measure]').hidden = S.mode !== 'compare';
    $('[data-ctl=measure]').innerHTML = MEASURES.map((m) =>
      '<option value="' + m.id + '"' + (m.id === S.measure ? ' selected' : '') + '>' + esc(m.label + ' — ' + m.tool) + '</option>').join('');
    const axis = (name) => ['all', ...new Set(D.views.map((v) => v[name]))];
    // The Level is the page's theme switch: top right, one at a time.
    $('[data-ctl=level]').innerHTML = [...new Set(D.views.map((v) => v.level))].map((l) =>
      '<button type="button" data-level="' + esc(l) + '" aria-pressed="' + (S.level === l) + '" class="cursor-pointer px-3 py-1 aria-pressed:bg-neutral-900 aria-pressed:text-white">' + esc(l) + '</button>').join('');
    $('[data-ctl=filters]').innerHTML = ['weight', 'width'].map((name) => {
      const values = axis(name);
      if (values.length <= 2) return '';
      return '<span class="flex border border-neutral-400">' + values.map((v) =>
        '<button type="button" data-filter="' + name + '" data-value="' + esc(v) + '" aria-pressed="' + (S[name] === v) + '" class="cursor-pointer px-2 py-1 aria-pressed:bg-neutral-900 aria-pressed:text-white">' + esc(v) + '</button>').join('') + '</span>';
    }).join('') + (D.views.some((v) => Object.values(v.plates).some((p) => p.skel))
      ? '<button type="button" data-skel aria-pressed="' + S.skel + '" title="Show every view as its skeleton: borders only, no content (s)" class="cursor-pointer border border-neutral-400 px-2 py-1 font-mono text-xs aria-pressed:bg-neutral-900 aria-pressed:text-white">skeleton ' + (S.skel ? 'on' : 'off') + '</button>'
      : '');
  }

  const visible = () => D.views.filter((v) =>
    (S.level === 'all' || v.level === S.level) && (S.weight === 'all' || v.weight === S.weight) && (S.width === 'all' || v.width === S.width));
  const pair = () => D.comparisons[S.root + '>' + S.candidate] || {};
  const viewName = (v) => v.sample + ' · ' + v.level + ' · ' + v.width + ' · ' + v.weight;

  function sigChip(sig) {
    // Whole class attributes, so the page's Tailwind sees each one.
    const open = sig === 'major'
      ? '<span class="inline-block min-w-[5.5rem] border border-neutral-900 bg-neutral-900 px-1.5 py-0.5 text-center font-mono text-[11px] font-bold text-white">'
      : sig === 'notable'
        ? '<span class="inline-block min-w-[5.5rem] border border-neutral-900 px-1.5 py-0.5 text-center font-mono text-[11px] font-bold text-neutral-900">'
        : '<span class="inline-block min-w-[5.5rem] border border-transparent px-1.5 py-0.5 text-center font-mono text-[11px] font-bold text-neutral-500">';
    return open + SIG[sig] + '</span>';
  }
  // A value as drawn: a colour gets its swatch beside it.
  const COLOUR = /(?:rgba?|oklch|oklab|hsla?)\([^)]*\)|#[0-9a-f]{3,8}\b/i;
  function val(v) {
    const c = String(v).match(COLOUR)?.[0];
    const sw = c ? '<span class="mr-1 inline-block size-3 shrink-0 border border-neutral-400 align-[-2px]" style="background:' + esc(c) + '"></span>' : '';
    return sw + esc(short(v));
  }
  // A colour change says its cause: one token changing value is one line, however many elements show it.
  function groupText(g) {
    if (!g.prop) return KIND[g.k].word + ' ×' + g.n;
    if (g.cause === 'value') return esc(g.label) + ': token <b>' + esc(g.token) + '</b> changed value ' + val(g.before) + ' → ' + val(g.after) + ' ×' + g.n;
    if (g.cause === 'switch') return esc(g.label) + ': token switched <b>' + esc(g.token) + '</b> ×' + g.n;
    const tag = g.cause === 'off-token' ? ' <span class="text-amber-700">off-token</span>' : g.cause === 'derived' ? ' <span class="text-neutral-500">derived</span>' : '';
    return esc(g.label) + ': ' + val(g.before) + ' → ' + val(g.after) + ' ×' + g.n + tag;
  }
  // The comparison by design-system cause, for a card or the opened view.
  function causeText(c, long) {
    const k = c.causes;
    if (!k) return '';
    const list = (xs, n) => xs.slice(0, n).map(([name, count]) => esc(name) + ' ×' + count).join(', ');
    const parts = [];
    if (k.values.length) parts.push('tokens changed value: ' + list(k.values, long ? 12 : 2));
    if (k.switches.length) parts.push('tokens switched: ' + list(k.switches, long ? 12 : 1));
    if (k.offToken) parts.push('off-token ×' + k.offToken);
    if (long && k.derived) parts.push('derived ×' + k.derived);
    if (long && k.components.length) parts.push('components: ' + list(k.components, 12));
    return parts.join(' · ');
  }
  const short = (s) => (s.length > 34 ? s.slice(0, 33) + '…' : s);

  // The first screen of a plate, cropped to one card shape so the gallery lines up;
  // a phone plate sits narrow in the middle at its own proportions.
  // The gallery shows the UI as it is; highlights belong to the opened view.
  function thumb(v, plate) {
    const open = v.width === 'phone' ? '<div class="mx-auto w-[29%]">' : '<div class="w-full">';
    return '<div class="aspect-[16/10] overflow-hidden bg-neutral-200">' + open + stage(plate, '', '', true) + '</div></div>';
  }
  function card(v, plate, head, lines, rank) {
    return '<li class="min-w-0"><button type="button" data-open="' + esc(v.key) + '" class="group flex w-full cursor-pointer flex-col border border-neutral-300 bg-white p-0 text-left hover:border-neutral-900 focus-visible:outline-2 focus-visible:outline-neutral-900">' +
      thumb(v, plate) +
      '<span class="flex min-w-0 flex-col gap-1 border-t border-neutral-200 px-2.5 py-2">' +
      '<span class="flex items-center gap-2"><span class="font-mono text-[11px] text-neutral-500 tabular-nums">' + rank + '</span>' + head + '</span>' +
      '<span class="truncate font-mono text-xs font-bold">' + esc(viewName(v)) + '</span>' +
      '<span class="line-clamp-2 min-h-[2.5em] text-xs leading-[1.25em] text-neutral-600">' + lines + '</span></span></button></li>';
  }
  const GALLERY = '<ol class="m-0 grid list-none grid-cols-[repeat(auto-fill,minmax(min(100%,300px),1fr))] gap-3 p-0">';

  // Views that could not be compared are listed, never counted as unchanged.
  function coverageNote() {
    const cv = D.coverage && D.coverage[S.root + '>' + S.candidate];
    if (!cv) return '';
    const parts = [];
    const names = (keys) => keys.map((k) => k.split('|')[0]).filter((x, i, a) => a.indexOf(x) === i).join(', ');
    if (cv.rootOnly.length) parts.push(cv.rootOnly.length + ' only in the root (removed: ' + names(cv.rootOnly) + ')');
    if (cv.candidateOnly.length) parts.push(cv.candidateOnly.length + ' only in the candidate (added: ' + names(cv.candidateOnly) + ')');
    if (cv.failed.length) parts.push(cv.failed.length + ' failed to capture');
    if (cv.noPixels.length) parts.push(cv.noPixels.length + ' without a pixel capture (pixel measures read –)');
    if (D.schemaVersion < 2) parts.push('captured before token attribution: causes are unavailable');
    return parts.length ? '<p class="mt-0 mb-3 border-l-4 border-amber-600 bg-white px-2 py-1 font-mono text-xs">Not compared: ' + esc(parts.join(' · ')) + '</p>' : '';
  }
  function renderIndex() {
    detail.hidden = true;
    index.hidden = false;
    const views = visible();
    if (S.mode === 'compare') {
      const P = pair();
      const rows = views.map((v) => ({ v, c: P[v.key] })).filter((r) => r.c).sort((a, b) => byValue(a.c, b.c, a.v.key, b.v.key));
      const counts = { major: 0, notable: 0, noise: 0, none: 0 };
      // A view this measure could not read (no pixels) is its own count, never noise.
      rows.forEach((r) => counts[sigOf(valueOf(r.c))]++);
      const m = measure();
      const both = rows.filter((r) => chromeOf(r.v.plates[S.root]) != null && chromeOf(r.v.plates[S.candidate]) != null);
      const sum = (id) => Math.round(both.reduce((t, r) => t + chromeOf(r.v.plates[id]), 0) * 10) / 10;
      const linesSum = (id) => Math.round(both.reduce((t, r) => t + (r.v.plates[id].facts.strength.lines ?? 0), 0) * 10) / 10;
      const totals = both.length ? '<p class="mt-0 mb-3 font-mono text-xs">First-screen strength (strong edges + offset shadows, thousandths of the screen), summed over ' + both.length + ' views: <b>' + sum(S.root) + ' → ' + sum(S.candidate) + '</b>' +
        (sum(S.root) ? ' (' + signed(Math.round((sum(S.candidate) / sum(S.root) - 1) * 1000) / 10) + '%)' : '') +
        (both.every((r) => r.v.plates[S.root].facts.strength.lines != null && r.v.plates[S.candidate].facts.strength.lines != null)
          ? '. Every border (lines): <b>' + linesSum(S.root) + ' → ' + linesSum(S.candidate) + '</b>' + (linesSum(S.root) ? ' (' + signed(Math.round((linesSum(S.candidate) / linesSum(S.root) - 1) * 1000) / 10) + '%)' : '')
          : '') + '. Each card shows its own.</p>' : '';
      index.innerHTML = totals +
        '<p class="mt-0 mb-3 font-mono text-xs text-neutral-600">' + esc(nameOf(S.candidate)) + ' against root ' + esc(nameOf(S.root)) + ' · ' + rows.length + ' views, ranked by ' + esc(m.label) + ' (' + esc(m.tool) + ') · ' +
        counts.major + ' major · ' + counts.notable + ' notable · ' + counts.noise + ' noise' + (counts.none ? ' · ' + counts.none + ' not read by this measure' : '') + '. Cards show the candidate as it renders, with every measure underneath; open one to see what the chosen measure counted.</p>' +
        coverageNote() +
        GALLERY + rows.map(({ v, c }, n) => {
          const x = valueOf(c);
          const head = sigChip(sigOf(x)) + '<span class="font-mono text-sm font-bold tabular-nums">' + (x == null ? '–' : pct(x)) + '</span>';
          const lines = '<span class="block truncate font-mono text-[11px]">' + strip(c) + '</span><span class="block truncate">' +
            (causeText(c, false) || c.groups.filter((g) => g.k !== 'moved').slice(0, 1).map(groupText).join('') || 'no element change') + '</span>' +
            strengthLine(v.plates[S.root], v.plates[S.candidate]);
          return card(v, v.plates[S.candidate], head, lines, n + 1);
        }).join('') + '</ol>';
    } else {
      const rows = views.map((v) => ({ v, p: v.plates[S.candidate] })).filter((r) => r.p && r.p.facts)
        .sort((a, b) => (chromeOf(b.p) ?? -1) - (chromeOf(a.p) ?? -1) || b.p.facts.strongElements - a.p.facts.strongElements || (a.v.key < b.v.key ? -1 : 1));
      index.innerHTML =
        '<p class="mt-0 mb-3 font-mono text-xs text-neutral-600">' + esc(nameOf(S.candidate)) + ' alone · ' + rows.length + ' views, strongest first screen first (strong edges + offset shadows, thousandths of the screen). Open one for its layers.</p>' +
        GALLERY + rows.map(({ v, p }, n) => {
          const head = '<span class="font-mono text-xs font-bold tabular-nums">' + (chromeOf(p) == null ? 'strong ' + p.facts.strongElements : 'strength ' + chromeOf(p)) + '</span>';
          const lines = (p.facts.strength ? partsOf(p) + '<br>' : '') + 'shadow ' + p.facts.offsetShadowElements + ' · framed ' + p.facts.framedElements + ' · upper case ' + p.facts.uppercaseLabels + ' · misaligned rows ' + p.rows.length + (shapeCount(p) == null ? '' : ' · shape ' + shapeCount(p));
          return card(v, p, head, lines, n + 1);
        }).join('') + '</ol>';
    }
  }

  // A pair is compared in one representation: when either side has no skeleton, both show as captured.
  let skelOff = false;
  const imgOf = (p) => (S.skel && !skelOff && p.skel ? p.skel : p.img);

  // A plate image with its boxes. Boxes are placed in percent of the capture, so they scale with it.
  function stage(plate, boxes, extra, lazy) {
    if (!plate || !plate.img) return '<div class="border border-dashed border-neutral-400 p-6 font-mono text-xs text-neutral-500">' + esc(plate?.error || 'no capture') + '</div>';
    return '<div class="relative w-full overflow-hidden bg-white leading-none" data-stage>' + (extra || '') +
      '<img src="' + esc(imgOf(plate)) + '" alt=""' + (lazy ? ' loading="lazy"' : '') + ' class="block h-auto w-full" data-vw="' + plate.vw + '">' +
      '<div class="pointer-events-none absolute inset-0" data-boxes>' + boxes + '</div></div>';
  }
  function box(r, colour, opts) {
    const [x, y, w, h] = r;
    return '<span data-box data-x="' + x + '" data-y="' + y + '" data-w="' + w + '" data-h="' + h + '"' + (opts.i != null ? ' data-i="' + opts.i + '"' : '') +
      ' class="absolute box-border border-2 data-dim:opacity-15 data-hot:z-10 data-hot:border-[3px]" style="border-color:' + colour + (opts.dashed ? ';border-style:dashed' : '') + ';background:' + colour + '14"' +
      (opts.title ? ' title="' + esc(opts.title) + '"' : '') + '></span>';
  }
  // Size every box against its image once the image has its natural height.
  function place(root) {
    root.querySelectorAll('[data-stage]').forEach((st) => {
      const img = st.querySelector('img');
      const go = () => {
        const W = img.naturalWidth, H = img.naturalHeight;
        if (!W || !H) return;
        st.querySelectorAll('[data-box]').forEach((b) => {
          b.style.left = (b.dataset.x / W) * 100 + '%';
          b.style.top = (b.dataset.y / H) * 100 + '%';
          b.style.width = (b.dataset.w / W) * 100 + '%';
          b.style.height = (b.dataset.h / H) * 100 + '%';
        });
      };
      img.complete ? go() : img.addEventListener('load', go, { once: true });
    });
  }

  function toggles(map, meta, name) {
    return '<span class="flex flex-wrap gap-1.5">' + Object.keys(meta).map((k) =>
      '<button type="button" data-toggle="' + name + '" data-key="' + k + '" aria-pressed="' + map[k] + '" class="flex cursor-pointer items-center gap-1.5 border border-neutral-400 bg-white px-2 py-1 font-mono text-xs aria-pressed:border-neutral-900 aria-pressed:font-bold">' +
      '<span class="inline-block size-2.5" style="background:' + meta[k].colour + '"></span>' + esc(meta[k].word) + '</button>').join('') + '</span>';
  }

  function navBar(v, list) {
    const i = list.findIndex((x) => x.key === v.key);
    return '<div class="mb-3 flex flex-wrap items-center gap-2">' +
      '<button type="button" data-nav="index" class="cursor-pointer border border-neutral-400 bg-white px-2 py-1 font-mono text-xs">← all views</button>' +
      '<button type="button" data-nav="prev" class="cursor-pointer border border-neutral-400 bg-white px-2 py-1 font-mono text-xs" aria-label="Previous view">↑</button>' +
      '<button type="button" data-nav="next" class="cursor-pointer border border-neutral-400 bg-white px-2 py-1 font-mono text-xs" aria-label="Next view">↓</button>' +
      '<h2 class="m-0 font-mono text-sm font-bold">' + esc(viewName(v)) + '</h2>' +
      '<span class="font-mono text-xs text-neutral-500">' + (i + 1) + ' of ' + list.length + '</span></div>';
  }

  function orderedViews() {
    if (S.mode === 'compare') {
      const P = pair();
      return visible().filter((v) => P[v.key]).sort((a, b) => byValue(P[a.key], P[b.key], a.key, b.key));
    }
    return visible().filter((v) => v.plates[S.candidate]?.facts).sort((a, b) => (chromeOf(b.plates[S.candidate]) ?? -1) - (chromeOf(a.plates[S.candidate]) ?? -1) || b.plates[S.candidate].facts.strongElements - a.plates[S.candidate].facts.strongElements || (a.key < b.key ? -1 : 1));
  }

  const marksSwitch = () =>
    '<button type="button" data-marks aria-pressed="' + S.marks + '" title="Show or hide every highlight (h)" class="cursor-pointer border border-neutral-400 px-2 py-0.5 font-mono text-xs font-bold aria-pressed:bg-neutral-900 aria-pressed:text-white">highlights ' + (S.marks ? 'on' : 'off') + '</button>';

  function renderCompare(v) {
    const c = pair()[v.key];
    const a = v.plates[S.root], b = v.plates[S.candidate];
    skelOff = !!(a && b && (!a.skel || !b.skel));
    const skelNote = S.skel && skelOff
      ? '<span class="font-mono text-xs font-bold text-red-700">no skeleton on ' + (!a.skel && !b.skel ? 'either side' : !a.skel ? 'the root' : 'the candidate') + ((a.error || b.error) ? ' (' + esc(a.error || b.error) + ')' : '') + ': both shown as captured</span>'
      : '';
    // A group index belongs to one comparison: one that is not here selects nothing.
    if (S.group != null && !c.groups[S.group]) S.group = null;
    const members = S.group != null ? new Set(c.groups[S.group].m) : null;
    const on = (ch, i) => S.marks && S.kinds[ch.k] && (!members || members.has(i));
    const rootBoxes = c.changes.map((ch, i) => (on(ch, i) && ch.a && ch.k !== 'added' ? box(ch.a, KIND[ch.k].colour, { i, title: ch.l, dashed: true }) : '')).join('');
    const candBoxes = c.changes.map((ch, i) => (on(ch, i) && ch.b ? box(ch.b, KIND[ch.k].colour, { i, title: ch.l }) : '')).join('');
    // A pixel measure draws what it counted, the same overlay on both sides; the element measure draws boxes.
    const m = measure();
    const maskSrc = S.marks && m.id !== 'element' && c.px ? c.px.masks[m.id] : null;
    const mask = maskSrc ? '<img src="' + esc(maskSrc) + '" alt="" class="pointer-events-none absolute top-0 left-0 block h-auto w-full">' : '';
    const pixelMode = m.id !== 'element';
    let right;
    if (S.pane === 'candidate') right = pixelMode ? stage(b, '', mask) : stage(b, candBoxes);
    else {
      // Both renders share one grid cell, top-aligned: the pane is as tall as the taller.
      const cell = 'grid-area:1/1;align-self:start';
      const under = '<img src="' + esc(imgOf(a)) + '" alt="" class="block h-auto w-full" style="' + cell + '">';
      // Swipe: the bar is on the image. Press or drag anywhere on it, or focus the handle and use the arrows.
      // Root shows left of the bar, the candidate right of it.
      const over = S.pane === 'swipe'
        ? '<div data-clip class="overflow-hidden" style="' + cell + ';clip-path:inset(0 0 0 ' + S.mix + '%)"><img src="' + esc(imgOf(b)) + '" alt="" class="block h-auto w-full"></div>' +
          '<span class="pointer-events-none absolute top-2 left-2 bg-neutral-900 px-1.5 py-0.5 font-mono text-[10px] text-white">root</span>' +
          '<span class="pointer-events-none absolute top-2 right-2 bg-fuchsia-700 px-1.5 py-0.5 font-mono text-[10px] text-white">candidate</span>' +
          '<div data-handle role="slider" tabindex="0" aria-label="Swipe position" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + S.mix + '" class="absolute inset-y-0 -ml-3 flex w-6 cursor-ew-resize justify-center outline-none focus-visible:outline-2 focus-visible:outline-fuchsia-600" style="left:' + S.mix + '%">' +
          '<span class="h-full w-0.5 bg-fuchsia-600"></span>' +
          '<span class="absolute top-1/2 -mt-4 flex h-8 w-6 items-center justify-center border border-fuchsia-600 bg-white font-mono text-[11px] leading-none text-fuchsia-700 shadow">◂▸</span></div>'
        : '<img data-onion src="' + esc(imgOf(b)) + '" alt="" class="block h-auto w-full" style="' + cell + ';opacity:' + S.mix / 100 + '">';
      right = (S.pane === 'swipe'
        ? '<div data-swipe class="relative w-full cursor-ew-resize touch-none leading-none select-none" style="display:grid">'
        : '<div class="relative w-full leading-none" style="display:grid">') +
        under + over + '</div>' +
        // Onion keeps a slider, under the image and as wide as it, so its position reads against the picture.
        (S.pane === 'onion' ? '<input type="range" min="0" max="100" value="' + S.mix + '" data-mix aria-label="Candidate opacity" class="mt-2 block w-full">' : '');
    }
    const kinds = Object.fromEntries(Object.keys(KIND).map((k) => [k, { ...KIND[k], word: KIND[k].word + ' ' + c.counts[k] }]));
    detail.innerHTML = navBar(v, orderedViews()) +
      '<div class="mb-2 flex flex-wrap items-center gap-3">' + sigChip(sigOf(valueOf(c))) +
      '<span class="font-mono text-sm font-bold">' + (valueOf(c) == null ? 'no pixel capture' : pct(valueOf(c)) + ' of the screen, by ' + esc(m.label)) + '</span>' +
      marksSwitch() + skelNote + (pixelMode || !S.marks ? '' : toggles(S.kinds, kinds, 'kinds')) + '</div>' +
      // Every measure, as a switch: where they disagree is the interesting part.
      '<div class="mb-3 flex flex-wrap items-center gap-2 font-mono text-xs"><span class="text-neutral-600">measure</span><span class="flex flex-wrap border border-neutral-400">' +
      MEASURES.map((mm) => { const x = valueOf(c, mm);
        return '<button type="button" data-measure="' + mm.id + '" aria-pressed="' + (mm.id === m.id) + '" title="' + esc(mm.tool) + '" class="cursor-pointer px-2 py-0.5 tabular-nums aria-pressed:bg-neutral-900 aria-pressed:text-white">' + esc(mm.label) + ' ' + (x == null ? '–' : pct(x)) + '</button>'; }).join('') +
      '</span>' + (c.px ? '<span class="text-neutral-600">' + pct(c.px.outside) + ' of the ΔE76 pixels lie outside every element box</span>' : '') + '</div>' +
      (chromeOf(a) != null || chromeOf(b) != null ? '<div class="mb-3 grid gap-4 border border-neutral-300 bg-white p-2 lg:grid-cols-2">' + contributors(a, 'ROOT') + contributors(b, 'CANDIDATE') + '</div>' : '') +
      '<div class="grid gap-4 lg:grid-cols-2">' +
      '<figure class="m-0 min-w-0"><figcaption class="mb-1 font-mono text-xs font-bold">ROOT · ' + esc(nameOf(S.root)) + '</figcaption>' + (pixelMode ? stage(a, '', mask) : stage(a, rootBoxes)) + '</figure>' +
      '<figure class="m-0 min-w-0"><figcaption class="mb-1 flex flex-wrap items-center gap-2 font-mono text-xs"><b>CANDIDATE · ' + esc(nameOf(S.candidate)) + '</b>' +
      '<span class="flex border border-neutral-400">' + ['candidate', 'swipe', 'onion'].map((m) =>
        '<button type="button" data-pane="' + m + '" aria-pressed="' + (S.pane === m) + '" class="cursor-pointer px-2 py-0.5 aria-pressed:bg-neutral-900 aria-pressed:text-white">' + (m === 'candidate' ? 'changes' : m) + '</button>').join('') + '</span>' +
      '</figcaption>' + right + '</figure></div>' +
      (causeText(c, true) ? '<p class="mt-4 mb-0 border-l-4 border-neutral-900 bg-white px-3 py-2 text-xs"><b class="font-mono">BY CAUSE</b> · ' + causeText(c, true) + '</p>' : '') +
      '<div class="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">' +
      '<section><h3 class="mt-0 mb-2 font-mono text-xs font-bold tracking-wide">WHAT CHANGED · grouped, largest first' + (S.group != null ? ' · <button type="button" data-group="" class="cursor-pointer underline">show all</button>' : '') + '</h3>' +
      '<ol class="m-0 grid list-none gap-1 p-0">' + c.groups.map((g, gi) =>
        '<li><button type="button" data-group="' + gi + '" aria-pressed="' + (S.group === gi) + '" class="flex w-full cursor-pointer items-start gap-2 border border-transparent bg-white px-2 py-1 text-left text-xs hover:border-neutral-400 aria-pressed:border-neutral-900">' +
        '<span class="mt-1 inline-block size-2.5 shrink-0" style="background:' + KIND[g.k].colour + '"></span><span class="min-w-0 break-words">' + groupText(g) + '</span></button></li>').join('') + '</ol></section>' +
      '<section><h3 class="mt-0 mb-2 font-mono text-xs font-bold tracking-wide">ELEMENTS · ' + c.total + (c.total > c.changes.length ? ' (first ' + c.changes.length + ' listed)' : '') + '</h3>' +
      '<ol class="m-0 grid max-h-[28rem] list-none gap-1 overflow-auto p-0">' + c.changes.map((ch, i) => on(ch, i) ?
        '<li data-row="' + i + '" class="cursor-default border-l-4 bg-white px-2 py-1 text-xs" style="border-color:' + KIND[ch.k].colour + '"><span class="font-mono font-bold">' + (ch.cmp ? esc(ch.cmp) + ' · ' : '') + esc(ch.l) + '</span>' +
        (ch.p.length ? '<span class="block text-neutral-600">' + ch.p.map((p) => esc(p[0]) + ' ' + val(p[1]) + ' → ' + val(p[2]) + (p[4] ? ' (' + esc(p[4]) + ')' : p[3] ? ' (' + esc(p[3]) + ')' : '')).join(' · ') + '</span>' : '<span class="block text-neutral-600">' + KIND[ch.k].word + '</span>') + '</li>' : '').join('') + '</ol></section></div>';
    place(detail);
  }

  function renderAnalyse(v) {
    const p = v.plates[S.candidate];
    let boxes = '';
    for (const k of ['framed', 'upper', 'shadow', 'strong', 'offToken']) {
      if (!S.marks || !S.layers[k] || !p.layers || !p.layers[k]) continue;
      boxes += p.layers[k].map((r) => box(r, LAYER[k].colour, { title: LAYER[k].word + ': ' + r[4] })).join('');
    }
    if (S.marks && S.layers.rows) boxes += p.rows.map((r) => box(r, LAYER.rows.colour, { dashed: true, title: r[4] })).join('');
    for (const k of SHAPE) {
      if (!S.marks || !S.layers[k] || !p.facts?.shape) continue;
      boxes += p.facts.shape[k].map((r) => box(r, LAYER[k].colour, { dashed: true, title: LAYER[k].word + ': ' + r[4] })).join('');
    }
    const counts = { strong: p.layers?.strong.length ?? 0, framed: p.layers?.framed.length ?? 0, shadow: p.layers?.shadow.length ?? 0, upper: p.layers?.upper.length ?? 0, offToken: p.layers?.offToken?.length ?? 0, rows: p.rows.length };
    for (const k of SHAPE) counts[k] = p.facts?.shape?.[k].length ?? 0;
    const meta = Object.fromEntries(Object.keys(LAYER).map((k) => [k, { ...LAYER[k], word: LAYER[k].word + ' ' + counts[k] }]));
    detail.innerHTML = navBar(v, orderedViews()) +
      '<div class="mb-3 flex flex-wrap items-center gap-3"><span class="font-mono text-xs font-bold">' + esc(nameOf(S.candidate)) + '</span>' + marksSwitch() + (S.marks ? toggles(S.layers, meta, 'layers') : '') + '</div>' +
      '<div class="max-w-[1280px]">' + stage(p, boxes) + '</div>' + shapeList(p);
    place(detail);
  }

  // The skeleton's findings written out: what is wrong with the framing and where, by kind.
  function shapeList(p) {
    const sh = p.facts?.shape;
    if (!sh) return '';
    const worst = sh.offsets.length ? Math.max(...sh.offsets.map(Math.abs)) : 0;
    const head = '<p class="mt-0 mb-2 font-mono text-xs text-neutral-600">shape: ' + shapeCount(p) + ' findings · ' + sh.checked + ' text boxes checked, worst cap offset ' + worst + 'px · turn on skeleton (s) and highlights (h) to see them on the frame</p>';
    const groups = SHAPE.filter((k) => sh[k].length).map((k) =>
      '<li class="mb-2"><span class="font-mono text-xs font-bold" style="color:' + LAYER[k].colour + '">' + esc(LAYER[k].word) + ' ' + sh[k].length + '</span><ul class="m-0 list-none p-0">' +
      sh[k].map((f) => '<li class="font-mono text-xs text-neutral-700">' + esc(f[4]) + '</li>').join('') + '</ul></li>').join('');
    return '<section class="mt-4 max-w-[1280px]">' + head + (groups ? '<ul class="m-0 list-none p-0">' + groups + '</ul>' : '<p class="m-0 font-mono text-xs text-neutral-600">no shape findings</p>') + '</section>';
  }

  function render() {
    skelOff = false;
    controls();
    save();
    const list = orderedViews();
    const v = S.view && list.find((x) => x.key === S.view);
    if (!v) return renderIndex();
    index.hidden = true;
    detail.hidden = false;
    S.mode === 'compare' ? renderCompare(v) : renderAnalyse(v);
  }

  function step(d) {
    const list = orderedViews();
    const i = list.findIndex((x) => x.key === S.view);
    if (i < 0 || !list.length) return;
    S.view = list[(i + d + list.length) % list.length].key;
    S.group = null;
    render();
    scrollTo({ top: 0 });
  }

  document.addEventListener('click', (e) => {
    const t = e.target.closest('button');
    if (!t) return;
    if (t.dataset.mode) { S.mode = t.dataset.mode; S.group = null; }
    else if (t.dataset.measure) S.measure = t.dataset.measure;
    else if (t.dataset.level) {
      // An open view stays open: the same sample, width and weight on the other Level.
      if (S.view) {
        const v = D.views.find((x) => x.key === S.view);
        const twin = v && D.views.find((x) => x.sample === v.sample && x.width === v.width && x.weight === v.weight && x.level === t.dataset.level);
        S.view = twin ? twin.key : null;
      }
      S.level = t.dataset.level;
      S.group = null;
    }
    else if (t.dataset.filter) S[t.dataset.filter] = t.dataset.value;
    else if (t.dataset.open) { S.view = t.dataset.open; S.group = null; scrollTo({ top: 0 }); }
    else if (t.dataset.nav === 'index') S.view = null;
    else if (t.dataset.nav) return step(t.dataset.nav === 'next' ? 1 : -1);
    else if (t.dataset.toggle) { const m = S[t.dataset.toggle]; m[t.dataset.key] = !m[t.dataset.key]; }
    else if ('marks' in t.dataset) S.marks = !S.marks;
    else if ('skel' in t.dataset) S.skel = !S.skel;
    else if (t.dataset.pane) S.pane = t.dataset.pane;
    else if ('group' in t.dataset) S.group = t.dataset.group === '' || S.group === +t.dataset.group ? null : +t.dataset.group;
    else return;
    render();
  });
  document.addEventListener('change', (e) => {
    const ctl = e.target.dataset.ctl;
    if (ctl === 'root') { S.root = e.target.value; if (S.candidate === S.root) S.candidate = D.variants.find((v) => v.id !== S.root).id; S.group = null; }
    else if (ctl === 'candidate') { S.candidate = e.target.value; S.group = null; }
    else if (ctl === 'measure') S.measure = e.target.value;
    else return;
    render();
  });
  // Moves the swipe bar or the onion opacity in place, without re-rendering.
  function setMix(value) {
    S.mix = Math.max(0, Math.min(100, Math.round(value * 10) / 10));
    const clip = detail.querySelector('[data-clip]');
    const handle = detail.querySelector('[data-handle]');
    const onion = detail.querySelector('[data-onion]');
    if (clip) clip.style.clipPath = 'inset(0 0 0 ' + S.mix + '%)';
    if (handle) { handle.style.left = S.mix + '%'; handle.setAttribute('aria-valuenow', String(Math.round(S.mix))); }
    if (onion) onion.style.opacity = S.mix / 100;
  }
  document.addEventListener('input', (e) => {
    if ('mix' in e.target.dataset) setMix(+e.target.value);
  });
  // Press anywhere on the swipe image to put the bar there; keep pressing to drag it.
  const fromPointer = (stage, e) => {
    const r = stage.getBoundingClientRect();
    setMix(((e.clientX - r.left) / r.width) * 100);
  };
  document.addEventListener('pointerdown', (e) => {
    const stage = e.target.closest('[data-swipe]');
    if (!stage || e.button !== 0) return;
    e.preventDefault();
    stage.setPointerCapture(e.pointerId);
    fromPointer(stage, e);
    const handle = stage.querySelector('[data-handle]');
    if (handle) handle.focus({ preventScroll: true });
    const move = (m) => fromPointer(stage, m);
    const up = () => { stage.removeEventListener('pointermove', move); stage.removeEventListener('pointerup', up); stage.removeEventListener('pointercancel', up); };
    stage.addEventListener('pointermove', move);
    stage.addEventListener('pointerup', up);
    stage.addEventListener('pointercancel', up);
  });
  // Hovering a listed element lights its box on both sides.
  document.addEventListener('mouseover', (e) => {
    const row = e.target.closest('[data-row]');
    detail.querySelectorAll('[data-box]').forEach((b) => {
      if (!row) { b.removeAttribute('data-hot'); b.removeAttribute('data-dim'); return; }
      const hit = b.dataset.i === row.dataset.row;
      b.toggleAttribute('data-hot', hit);
      b.toggleAttribute('data-dim', !hit);
    });
  });
  document.addEventListener('keydown', (e) => {
    if (e.target.matches('input, select')) return;
    if ('handle' in e.target.dataset) {
      const by = e.shiftKey ? 10 : 1;
      if (e.key === 'ArrowLeft') setMix(S.mix - by);
      else if (e.key === 'ArrowRight') setMix(S.mix + by);
      else if (e.key === 'Home') setMix(0);
      else if (e.key === 'End') setMix(100);
      if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) { e.preventDefault(); return; }
    }
    if (e.key === 'h' && S.view) { S.marks = !S.marks; render(); }
    if (e.key === 's') { S.skel = !S.skel; render(); }
    else if (e.key === 'Escape' && S.view) { S.view = null; render(); }
    else if (S.view && (e.key === 'ArrowDown' || e.key === 'j')) step(1);
    else if (S.view && (e.key === 'ArrowUp' || e.key === 'k')) step(-1);
    else return;
    e.preventDefault();
  });
  render();
})();`;
