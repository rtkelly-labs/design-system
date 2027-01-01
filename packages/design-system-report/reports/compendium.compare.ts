/**
 * Two compendiums in, the entries that look different out.
 *
 * A compendium's HTML is deterministic and every cell names its component, state and rung, so two of
 * them can be matched cell by cell. The match is on pixels and not on markup: a token that changes
 * alters the drawing of a component whose markup is the same, and a class that is renamed alters the
 * markup of one that is drawn the same.
 *
 * Each cell is taken out of its sheet before it is photographed, and put at a place of its own, the
 * same in both documents. Chromium smooths a curve or a slope a little differently at another height
 * on the page, so without that a cell looks changed because something above it grew. Its frame and
 * label stay behind: they are the compendium's, not the component's.
 */

import type { Browser, Page } from 'playwright';

/** One photographed thing: a cell of a plate, a chapter of the tour, the typefaces or the printing. */
export interface Unit {
  /** `component/state/rung`, `Tour/<chapter>`, `Typefaces` or `Printing`. The same in both documents. */
  key: string;
  /** What the diff is grouped by: the component, or `Tour`, `Typefaces` or `Printing`. */
  name: string;
  /** The state and the rung, or the chapter. */
  detail: string;
  page: number;
  width: number;
  height: number;
  markup: string;
}

/** Where a cell is in the photographs: which one, and how far down. */
export interface Slot {
  shot: number;
  top: number;
}

export interface Collected {
  units: Unit[];
  /** What the document's sheets hold, in order, each named once: Contents, Tour, a group… */
  order: string[];
  /** The sheet the contents is on. */
  contents: number;
}

export type Kind = 'changed' | 'added' | 'removed';

export interface UnitChange {
  key: string;
  name: string;
  detail: string;
  kind: Kind;
  width: number;
  /** PNG data URLs. A thing that is new has no `before`, one that is gone no `after`. */
  before?: string;
  after?: string;
}

export interface EntryChange {
  name: string;
  kind: Kind;
  /** The sheets its changed cells are on, in each document. */
  pages: { before: number[]; after: number[] };
  /** How many cells it has, counting one that is in both documents once. */
  cells: number;
  units: UnitChange[];
}

export interface CompendiumDiff {
  entries: EntryChange[];
  /** How many entries were compared, changed or not. */
  compared: number;
  /** Entries drawn the same from different markup: often what a screen reader hears. */
  markupOnly: string[];
  /** The order of the sections, when it is not the same. */
  order?: { before: string[]; after: string[]; contents: number };
}

// A4 at 96dpi, rounded. It is the window from the first measurement to the last photograph: some
// components take their height from it, and nothing on a sheet is taller.
const SHEET = { width: 794, height: 1123 };
const SCALE = 2;

/** Runs in the page: takes every cell out of its sheet, and measures it. */
function flatten(): Collected {
  const sheetOf = (el: Element) => Number(el.closest<HTMLElement>('[data-page]')?.dataset.page);
  const order: string[] = [];
  let contents = 1;
  for (const sheet of document.querySelectorAll<HTMLElement>('[data-page]')) {
    const groups = [...sheet.querySelectorAll<HTMLElement>('[data-plate]')].map((plate) => plate.dataset.group!);
    const head = sheet.querySelector('header')?.lastElementChild?.textContent ?? '';
    if (head === 'Contents') contents = Number(sheet.dataset.page);
    for (const name of groups.length > 0 ? groups : [head.replace(' (continued)', '')]) if (order.at(-1) !== name) order.push(name);
  }

  const found: { el: HTMLElement; key: string; name: string; detail: string }[] = [
    ...[...document.querySelectorAll<HTMLElement>('[data-chapter]')].map((el) => ({ el, key: `Tour/${el.dataset.chapter}`, name: 'Tour', detail: el.dataset.chapter! })),
    ...[...document.querySelectorAll<HTMLElement>('#faces header + div')].map((el) => ({ el, key: 'Typefaces', name: 'Typefaces', detail: '' })),
    ...[...document.querySelectorAll<HTMLElement>('#printing header + div')].map((el) => ({ el, key: 'Printing', name: 'Printing', detail: '' })),
    ...[...document.querySelectorAll<HTMLElement>('[data-component][data-state][data-rung]')].map((el) => {
      const { component, state } = el.dataset;
      // The dark theme was `midnight` up to v0.20.0.
      const rung = el.dataset.rung === 'midnight' ? 'slate' : el.dataset.rung;
      return { el, key: `${component}/${state}/${rung}`, name: component!, detail: `${state!.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/-/g, ' ')}, ${rung}` };
    }),
  ];
  if (found.length === 0) return { units: [], order, contents };
  // A cell is compared by what stands in it. Its frame and the label over it are the compendium's own.
  const facts = found.map(({ el }) => {
    const body = el.dataset.component ? el.lastElementChild! : el;
    return { page: sheetOf(el), width: body.getBoundingClientRect().width, zoom: el.currentCSSZoom, markup: body.outerHTML };
  });
  for (const { el } of found) {
    if (!el.dataset.component) continue;
    el.className = '';
    el.firstElementChild!.remove();
  }

  // The sheets' own theme, without their padding: what the cells stand on.
  const main = document.querySelector('main')!;
  const host = document.querySelector('[data-page] > *')!.cloneNode(false) as HTMLElement;
  host.style.cssText = 'display:block;position:relative;padding:0;min-height:0';
  document.body.append(host);
  const boxes = found.map(({ el, key }, i) => {
    // The zoom is on an inner box: `top` on a zoomed one is scaled too, and lands between pixels.
    const box = document.createElement('div');
    const zoomed = document.createElement('div');
    box.style.cssText = 'position:absolute;left:0;top:0';
    box.dataset.unit = key;
    zoomed.style.cssText = `zoom:${facts[i]!.zoom};width:${facts[i]!.width / facts[i]!.zoom}px`;
    // A chapter carries the zoom itself; left on, it would apply twice.
    el.style.zoom = '';
    zoomed.append(el);
    box.append(zoomed);
    host.append(box);
    return box;
  });
  main.remove();

  const units = boxes.map((box, i) => {
    const { page, width, markup } = facts[i]!;
    const { key, name, detail } = found[i]!;
    return { key, name, detail, page, width: Math.ceil(width), height: Math.ceil(box.getBoundingClientRect().height), markup };
  });
  return { units, order, contents };
}

/** A place for every cell of either document, as tall as the taller of the two. */
export function slots(before: Pick<Unit, 'key' | 'height'>[], after: Pick<Unit, 'key' | 'height'>[], shotHeight = SHEET.height): Map<string, Slot> {
  const heights = new Map<string, number>();
  for (const { key, height } of [...after, ...before]) heights.set(key, Math.max(height, heights.get(key) ?? 0));
  const places = new Map<string, Slot>();
  let shot = 0;
  let top = 0;
  for (const [key, height] of heights) {
    if (top > 0 && top + height > shotHeight) {
      shot += 1;
      top = 0;
    }
    places.set(key, { shot, top });
    top += height + 8;
  }
  return places;
}

async function open(browser: Browser, html: string): Promise<Page> {
  const page = await browser.newPage({ viewport: SHEET, deviceScaleFactor: SCALE });
  await page.setContent(html, { waitUntil: 'load' });
  await page.emulateMedia({ media: 'print' });
  await page.evaluate('document.fonts.ready');
  return page;
}

/** Puts every cell in its place, and photographs them a window at a time. */
async function photograph(page: Page, places: Map<string, Slot>): Promise<string[]> {
  const count = Math.max(...[...places.values()].map(({ shot }) => shot)) + 1;
  const shots: string[] = [];
  for (let i = 0; i < count; i++) {
    const tops = Object.fromEntries([...places].filter(([, { shot }]) => shot === i).map(([key, { top }]) => [key, top]));
    await page.evaluate((shown) => {
      for (const box of document.querySelectorAll<HTMLElement>('[data-unit]')) {
        const top = shown[box.dataset.unit!];
        box.style.display = top === undefined ? 'none' : 'block';
        box.style.top = `${top ?? 0}px`;
      }
    }, tops);
    shots.push(`data:image/png;base64,${(await page.screenshot()).toString('base64')}`);
  }
  return shots;
}

type Place = Slot & Pick<Unit, 'key' | 'width' | 'height'>;

/** Runs in an empty page: cuts each pair out of the photographs, and keeps the ones that differ. */
async function cut({ shots, pairs, scale }: { shots: [string[], string[]]; pairs: [Place | undefined, Place | undefined][]; scale: number }) {
  const load = (list: string[]) => Promise.all(list.map(async (url) => createImageBitmap(await (await fetch(url)).blob())));
  const images: [ImageBitmap[], ImageBitmap[]] = [await load(shots[0]), await load(shots[1])];
  const draw = (side: 0 | 1, at: Place) => {
    const canvas = document.createElement('canvas');
    canvas.width = at.width * scale;
    canvas.height = at.height * scale;
    const context = canvas.getContext('2d', { willReadFrequently: true })!;
    context.drawImage(images[side][at.shot]!, 0, -at.top * scale);
    return { canvas, data: context.getImageData(0, 0, canvas.width, canvas.height).data };
  };
  const out: { key: string; before?: string; after?: string }[] = [];
  for (const [a, b] of pairs) {
    const before = a && draw(0, a);
    const after = b && draw(1, b);
    if (before && after && before.data.length === after.data.length && before.canvas.width === after.canvas.width && before.data.every((v, i) => v === after.data[i])) continue;
    out.push({ key: (a ?? b)!.key, before: before?.canvas.toDataURL('image/png'), after: after?.canvas.toDataURL('image/png') });
  }
  return out;
}

const pagesOf = (units: Unit[]) => [...new Set(units.map((unit) => unit.page))].sort((a, b) => a - b);
const byName = (units: Unit[]) => {
  const map = new Map<string, Unit[]>();
  for (const unit of units) map.set(unit.name, [...(map.get(unit.name) ?? []), unit]);
  return map;
};

/** The cells that differ, as entries in the later document's order, with what is gone at the end. */
export function summarise(before: Collected, after: Collected, cuts: { key: string; before?: string; after?: string }[]): CompendiumDiff {
  const cutOf = new Map(cuts.map((c) => [c.key, c]));
  const [was, is] = [byName(before.units), byName(after.units)];
  const names = [...new Set([...is.keys(), ...was.keys()])];
  const markupBefore = new Map(before.units.map((unit) => [unit.key, unit.markup]));

  const entries: EntryChange[] = [];
  const markupOnly: string[] = [];
  for (const name of names) {
    const [old, now] = [was.get(name) ?? [], is.get(name) ?? []];
    const keys = new Set(now.map((unit) => unit.key));
    const units = [...now, ...old.filter((unit) => !keys.has(unit.key))].flatMap((unit): UnitChange[] => {
      const found = cutOf.get(unit.key);
      if (!found) return [];
      return [{ ...found, name, detail: unit.detail, width: unit.width, kind: !found.before ? 'added' : !found.after ? 'removed' : 'changed' }];
    });
    if (units.length > 0) {
      const kind = old.length === 0 ? 'added' : now.length === 0 ? 'removed' : 'changed';
      const on = (list: Unit[]) => pagesOf(list.filter((unit) => cutOf.has(unit.key)));
      entries.push({ name, kind, pages: { before: on(old), after: on(now) }, cells: new Set([...keys, ...old.map((unit) => unit.key)]).size, units });
    } else if (now.some((unit) => markupBefore.get(unit.key) !== unit.markup)) markupOnly.push(name);
  }
  const moved = before.order.join('\n') !== after.order.join('\n');
  return { entries, compared: names.length, markupOnly, ...(moved && { order: { before: before.order, after: after.order, contents: after.contents } }) };
}

export async function compareCompendiums(browser: Browser, beforeHtml: string, afterHtml: string): Promise<CompendiumDiff> {
  const pages = await Promise.all([open(browser, beforeHtml), open(browser, afterHtml)]);
  const [before, after] = await Promise.all([pages[0].evaluate(flatten), pages[1].evaluate(flatten)]);
  if (before.units.length === 0) throw new Error('The earlier file has no compendium cells in it.');
  if (after.units.length === 0) throw new Error('The later file has no compendium cells in it.');

  const places = slots(before.units, after.units);
  const shots = await Promise.all([photograph(pages[0], places), photograph(pages[1], places)]);
  await Promise.all(pages.map((page) => page.close()));

  const find = ({ units }: Collected, key: string): Place | undefined => {
    const unit = units.find((u) => u.key === key);
    return unit && { key, width: unit.width, height: unit.height, ...places.get(key)! };
  };
  const pairs = [...places.keys()].map((key): [Place | undefined, Place | undefined] => [find(before, key), find(after, key)]);
  const page = await browser.newPage();
  try {
    return summarise(before, after, await page.evaluate(cut, { shots, pairs, scale: SCALE }));
  } finally {
    await page.close();
  }
}

/** The later compendium's own sheets that changed, printed as they are: the ones that hold a changed cell, and the contents when the order is new. Returns their numbers. */
export async function printChangedSheets(browser: Browser, afterHtml: string, diff: CompendiumDiff, output: string): Promise<number[]> {
  const keep = [...new Set([...diff.entries.flatMap((entry) => entry.pages.after), ...(diff.order ? [diff.order.contents] : [])])].sort((x, y) => x - y);
  if (keep.length === 0) return keep;
  const page = await open(browser, afterHtml);
  try {
    await page.evaluate((pages) => {
      const kept = [...document.querySelectorAll<HTMLElement>('[data-page]')].filter((sheet) => pages.includes(Number(sheet.dataset.page)) || (sheet.remove(), false));
      kept.at(-1)!.classList.remove('break-after-page');
    }, keep);
    await page.pdf({ path: output, format: 'A4', printBackground: true, preferCSSPageSize: true });
    return keep;
  } finally {
    await page.close();
  }
}
