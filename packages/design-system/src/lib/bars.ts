/**
 * Where each bar of a chart starts and ends, and which bars share a name. Pure, so it is tested on data nobody picked.
 */
import { NOTE, type TextWidth } from './chartText';

export interface BarPlace {
  /** Which name the bar is over, counted from the first. */
  category: number;
  /** Which bar of that name it is, counted from the first. Always 0 in a stack. */
  slot: number;
  from: number;
  to: number;
}
/** What is printed at the end of a bar: its own value, or the total of one side of a stack. */
export interface BarEnd { category: number; slot: number; value: number }
export interface Bars { categories: string[]; /** One that has no name is `''`. */ series: string[]; /** Bars beside each other for one name. */ slots: number; places: BarPlace[]; ends: BarEnd[] }

const unique = (words: readonly string[]) => [...new Set(words)];

/** Bars of one series leave from zero. Stacked ones leave from where the one before ended, with amounts below zero piled the other way. `order` is for series that do not first come in their own. */
export function placeBars(data: readonly { label: string; value: number; series?: string }[], stacked: boolean, order: readonly string[] = []): Bars {
  const categories = unique(data.map((d) => d.label));
  const given = new Set(data.map((d) => d.series ?? ''));
  const series = unique([...order.filter((name) => given.has(name)), ...given]);
  const slotOf = (d: { series?: string }) => series.indexOf(d.series ?? '');
  const places = data.map((d): BarPlace => ({ category: categories.indexOf(d.label), slot: stacked ? 0 : slotOf(d), from: 0, to: d.value }));
  if (!stacked) return { categories, series, slots: series.length, places, ends: data.map((d, i) => ({ category: places[i]!.category, slot: places[i]!.slot, value: d.value })) };

  const over = categories.map(() => 0);
  const under = categories.map(() => 0);
  // In the order of the series, whatever order the rows are in, so a colour is at the same place in every stack.
  for (const i of data.map((_, at) => at).sort((a, b) => slotOf(data[a]!) - slotOf(data[b]!) || a - b)) {
    const place = places[i]!;
    const side = data[i]!.value < 0 ? under : over;
    place.from = side[place.category]!;
    place.to = side[place.category] = place.from + data[i]!.value;
  }
  const ends = categories.flatMap((_, category) => [over[category]!, under[category]!].filter((value, i) => (i === 0 ? value > 0 || under[category] === 0 : value < 0)).map((value) => ({ category, slot: 0, value })));
  return { categories, series, slots: 1, places, ends };
}

/** The sample beside a name in a key, and the clear space after it. */
export const SWATCH = NOTE;
/** From one row of a key to the next. */
export const KEY_ROW = 20;
/** Where each name of a key goes, in as many rows as they take. */
export function placeKey(measure: TextWidth, names: readonly string[], width: number): { x: number; row: number }[] {
  let [x, row] = [0, 0];
  return names.map((name) => {
    const wide = SWATCH + 6 + measure(name);
    if (x > 0 && x + wide > width) [x, row] = [0, row + 1];
    const at = { x, row };
    x += wide + 16;
    return at;
  });
}
