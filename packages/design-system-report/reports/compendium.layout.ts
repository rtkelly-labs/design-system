/**
 * Pagination for the compendium, as a pure function of the registry. No hand-kept page numbers:
 * each plate declares a height, sheets are filled best-fit, and everything
 * that prints or asserts a page number (contents, footer, index, print test) reads the same result.
 *
 * Heights are DECLARED (millimetres, a ceiling), not measured at render, so the HTML stays a pure
 * function of the registry. compendium.print.test.ts measures every plate in Chromium and fails if
 * one outgrows its declared height, or is declared more than SLACK_MM taller than it measures (so
 * the declarations cannot rot into wasted paper). The strict overflow check backstops the sheet.
 *
 * Packing is best-fit decreasing over whole plates, one group at a time (see paginate), so small
 * plates backfill gaps and a group is still a run of pages the contents can name.
 */

import { TOUR_SHEETS } from './compendium.tour';

/** Usable body height of one sheet, and the gap between two plates on it. `FULL` is a plate that keeps a sheet. */
export const BODY_MM = 255;
export const FULL = BODY_MM;
export const GAP_MM = 6;
/** How much taller than measured a declared height may be. */
export const SLACK_MM = 25;

/** Index rows per sheet: entries and their letter headings, over four columns. The strict overflow check fails the build if the rows stop fitting. */
export const INDEX_ROWS = 168;

/** Sheets before the first plate: the tour, the contents, the typefaces (compendium.faces.tsx), then the printing (compendium.printing.tsx). */
export const FRONT_SHEETS = 1 + TOUR_SHEETS.length + 2;

export interface Packable {
  /** Unique per block: the component, or `component#rung` for a plate split across sheets. */
  key: string;
  component: string;
  /** Later blocks of a split plate: packed like any other, but not listed again in the contents or the index. */
  continuation?: boolean;
  group: string;
  /** Declared height ceiling in mm. */
  height: number;
}

/** One group in the contents: where it starts, and its plates in the order they are printed. */
export interface ContentsEntry<P extends Packable> {
  group: string;
  page: number;
  plates: P[];
}

export type IndexRow<P extends Packable> = { kind: 'letter'; letter: string } | { kind: 'plate'; plate: P };

export interface Pagination<P extends Packable> {
  /** The groups in document order. */
  contents: ContentsEntry<P>[];
  /** Plate sheets, after FRONT_SHEETS, each in registry order. */
  sheets: P[][];
  /** Every plate from A to Z under its letter, per sheet. These sheets come last. */
  index: IndexRow<P>[][];
  /** 1-based sheet number of every block, by block key. */
  pageOf: Map<string, number>;
  total: number;
}

export function paginate<P extends Packable>(plates: readonly P[]): Pagination<P> {
  // Best-fit decreasing over "units". A unit is a whole plate: a split plate's rung blocks stay
  // together on one sheet whenever the two fit (only a plate too tall for that is packed as separate
  // blocks). Units go in tallest first, each onto the sheet it leaves least room on, so the big
  // plates make the sheets and the small ones fill the gaps. Groups are packed one after another, and
  // a group may only reach back to the sheet the one before it ended on: packing them all together
  // saves a sheet or two and mixes groups on nearly every sheet, so none has a page to be found at.
  // Deterministic: ties fall back to registry order, and so do the plates on a sheet. Adding or removing a plate can move later plates between sheets;
  // plate ids do not move, because every plate is its own React root.
  const units: { at: number; blocks: P[]; height: number }[] = [];
  plates.forEach((plate, at) => {
    const last = units[units.length - 1];
    if (plate.continuation && last && last.blocks[0]!.component === plate.component) {
      last.blocks.push(plate);
      last.height += GAP_MM + plate.height;
    } else units.push({ at, blocks: [plate], height: plate.height });
  });
  const items = units.flatMap((u) => (u.height <= BODY_MM ? [u] : u.blocks.map((b, i) => ({ at: u.at + i, blocks: [b], height: b.height }))));
  const packed: { used: number; items: typeof items }[] = [];
  for (const group of new Set(plates.map((p) => p.group))) {
    const from = Math.max(0, packed.length - 1);
    const own = items.filter((item) => item.blocks[0]!.group === group).sort((a, b) => b.height - a.height || a.at - b.at);
    for (const item of own) {
      let best = -1;
      let left = Infinity;
      for (let i = from; i < packed.length; i++) {
        const room = BODY_MM - (packed[i]!.used + GAP_MM + item.height);
        if (room >= 0 && room < left) {
          best = i;
          left = room;
        }
      }
      if (best === -1) best = packed.push({ used: -GAP_MM, items: [] }) - 1;
      packed[best]!.items.push(item);
      packed[best]!.used += GAP_MM + item.height;
    }
  }
  const sheets: P[][] = packed.map((s) => s.items.sort((a, b) => a.at - b.at).flatMap((u) => u.blocks));

  const pageOf = new Map<string, number>();
  sheets.forEach((s, i) => s.forEach((p) => pageOf.set(p.key, FRONT_SHEETS + 1 + i)));

  const contents: ContentsEntry<P>[] = [];
  for (const plate of sheets.flat()) {
    if (plate.continuation) continue;
    const entry = contents.find((c) => c.group === plate.group);
    if (entry) entry.plates.push(plate);
    else contents.push({ group: plate.group, page: pageOf.get(plate.key)!, plates: [plate] });
  }

  const rows: IndexRow<P>[] = [];
  let letter: string | undefined;
  // Compared without a locale, so the order cannot depend on the machine.
  const name = (p: P) => p.component.toLowerCase();
  for (const plate of plates.filter((p) => !p.continuation).sort((a, b) => (name(a) < name(b) ? -1 : 1))) {
    const initial = plate.component[0]!.toUpperCase();
    if (initial !== letter) rows.push({ kind: 'letter', letter: (letter = initial) });
    rows.push({ kind: 'plate', plate });
  }
  const index: IndexRow<P>[][] = [];
  for (let i = 0; i < rows.length; i += INDEX_ROWS) index.push(rows.slice(i, i + INDEX_ROWS));

  return { contents, index, sheets, pageOf, total: FRONT_SHEETS + sheets.length + index.length };
}
