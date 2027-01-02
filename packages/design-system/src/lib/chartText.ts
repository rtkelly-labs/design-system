import { formatNumber } from './format';

/**
 * Which words there is room for on a chart, and where they go. Pure, so it is tested on data nobody picked: each function
 * is given a way to measure text. No two labels touch and none leaves the chart. What gives way, in this order:
 *
 * 1. Steps on the axis: two to five round numbers, in one unit for the whole axis. The axis stays.
 * 2. Digits: `12.8k` and then `13k`, until two bars that look different would read the same.
 * 3. The place: a name goes on two lines, upright bars turn sideways, and a name beside a point moves to the nearest
 *    clear spot with a line to it.
 * 4. The label, the most important last. A warning's words go before a danger's, and its line stays.
 */

/** The size of a chart's labels, in px: the `note` type role. */
export const NOTE = 13;
/** Clear space between two labels on a line. */
export const SPACE = 8;
/** From one line of words to the next. */
export const LINE = 15;
/** For a word over the plot: whatever is behind it stops short of the letters. */
export const HALO = '[paint-order:stroke] stroke-surface-base [stroke-width:4px] [stroke-linejoin:round]';

export type TextWidth = (text: string, strong?: boolean) => number;
/** A little over what Barlow takes, for where nothing can be measured. */
export const aboutWidth: TextWidth = (text) => text.length * NOTE * 0.58;
export const widest = (measure: TextWidth, labels: readonly string[], strong = false) => Math.max(0, ...labels.map((label) => measure(label, strong)));

interface Axis { nice: (count: number) => unknown; ticks: (count: number) => number[]; domain: () => number[]; (value: number): number }

type Write = (value: number) => string;
const UNITS = [[1e9, 'G'], [1e6, 'M'], [1e3, 'k']] as const;
/** A leading hyphen as a true minus. */
export const withMinus = (text: string) => text.replace(/^-/, '−');
/** Under one, three digits that say something, or 0.0012 would read as 0.001. */
const THREE_DIGITS = { maximumSignificantDigits: 3 };
export const plainNumber = (value: number, locale?: string) => formatNumber(value, locale, Math.abs(value) < 1 ? THREE_DIGITS : undefined);
const plain = (locale?: string): Write => (value) => withMinus(plainNumber(value, locale));

/** One unit for a whole axis: 0, 0.5M, 1M and never 500k beside 1M. Numbers less than 1,000 apart are written out. */
export function axisNumbers(ticks: readonly number[], locale?: string): Write {
  const write = plain(locale);
  const most = Math.max(...ticks.map(Math.abs));
  const step = Math.min(...ticks.slice(1).map((tick, i) => tick - ticks[i]!), most || 1);
  const unit = UNITS.find(([size]) => most >= size && step >= (size === 1e3 ? size : size / 10));
  return unit ? (value) => (value === 0 ? '0' : `${write(value / unit[0])}${unit[1]}`) : write;
}

/** Never `−0`. */
const rounded = (value: number, digits: number, locale?: string) => {
  const near = Number(value.toFixed(digits));
  return withMinus(formatNumber(near === 0 ? 0 : near, locale, { maximumFractionDigits: digits }));
};
/** In its own unit, three digits at most: 123k and 1.23k, and 1M for what would round to 1,000k. */
const short = (value: number, locale?: string) => {
  const [size, letter] = UNITS.find(([least]) => Math.abs(value) >= least * 0.9995) ?? [1, ''];
  const near = value / size;
  return `${rounded(near, Math.abs(near) >= 100 || size === 1 ? 0 : Math.abs(near) >= 10 ? 1 : 2, locale)}${letter}`;
};
/**
 * One value of every length there is on an axis, for the room the longest takes. In each power of ten that is the two
 * highest of one, two and three digits: a zero at the end is not written, and only one of two neighbours has one. What is
 * just under the power rounds to one digit more.
 */
export const valuesAlong = (ends: readonly number[]) => [0, ...ends].flatMap((end) => {
  if (end === 0) return [0];
  const most = Math.abs(end);
  const top = 10 ** Math.floor(Math.log10(most));
  return [end, ...Array.from({ length: 12 }, (_, i) => top / 10 ** i).flatMap((power) => [0.9999999, ...[1, 10, 100].flatMap((part) => {
    const high = Math.floor(Math.min(most / power, 9.99) * part);
    return [high / part, Math.max(1, high - 1) / part];
  })].map((by) => Math.sign(end) * by * power))];
});

/**
 * Ways to write a chart's values, the most exact first. Each has one unit and one number of decimals for all of them:
 * 12.8k and 9.3k, then 13k and 9k. They stop before two bars that can be told apart would read the same. Under 10,000
 * there is one way, as they are. Given the `ends` of an axis in place of its values, that holds for any two between them,
 * and values under 10,000 lose decimals too: a bar on its way somewhere has more of them than where it stops.
 */
export function valueNumbers(values: readonly number[], locale?: string, ends = false): Write[] {
  const write = plain(locale);
  const most = Math.max(0, ...values.map(Math.abs));
  const unit = most < 1e4 ? undefined : UNITS.find(([size]) => most >= size);
  if (!unit) {
    const fewest = Math.max(0, Math.ceil(-Math.log10(0.05 * most)));
    // No more than 20 can be written everywhere.
    if (!ends || fewest > 20) return [write];
    return [write, ...[2, 1, 0].filter((digits) => digits > fewest).concat(fewest).map((digits): Write => (value) => rounded(value, digits, locale))];
  }
  const [size, letter] = unit;
  const whole = Math.floor(Math.log10(most / size));
  const decimals = Array.from({ length: Math.max(1, 3 - whole) }, (_, i) => Math.max(0, 2 - whole - i));
  const ways = decimals.map((digits): Write => (value) => {
    // Nobody says 0.6k.
    if (Math.abs(value) < size) return size === 1e3 ? write(Math.round(value)) : ends ? short(value, locale) : axisNumbers([0, value], locale)(value);
    return `${withMinus(formatNumber(value / size, locale, { minimumFractionDigits: digits, maximumFractionDigits: digits }))}${letter}`;
  });
  const sorted = [...values].sort((a, b) => a - b);
  return ways.filter((way, i) => {
    if (i === 0) return true;
    if (ends) return size / 10 ** decimals[i]! <= 0.05 * most;
    const first = new Map<string, number>();
    return sorted.every((value) => {
      const text = way(value);
      if (!first.has(text)) first.set(text, value);
      return value === first.get(text) || value - first.get(text)! < 0.05 * most;
    });
  });
}

/** A few round numbers along an axis, clear of each other: about one to every 50px, and fewer where they do not fit. The axis ends on one of them, unless that would leave much of the plot empty. */
export function fitTicks<Scale extends Axis>(measure: TextWidth, make: () => Scale, writer: (ticks: readonly number[]) => Write, along: 'x' | 'y', length: number, { nice = true, whole = false } = {}): { scale: Scale; ticks: number[]; write: Write } {
  const scaleAt = (count: number) => {
    const scale = make();
    if (!nice) return scale;
    const [low, high] = scale.domain() as [number, number];
    scale.nice(count);
    const [from, to] = scale.domain() as [number, number];
    return high - low >= 0.8 * (to - from) ? scale : make();
  };
  const clear = (scale: Scale, ticks: readonly number[], write: Write) => ticks.every((tick, i) => {
    if (i === 0) return true;
    const apart = Math.abs(scale(tick) - scale(ticks[i - 1]!));
    return apart >= (along === 'y' ? 18 : (measure(write(tick)) + measure(write(ticks[i - 1]!))) / 2 + SPACE);
  });
  const most = Math.max(2, Math.min(4, Math.floor(length / (along === 'y' ? 50 : 90))));
  for (let count = most; count >= 1; count -= 1) {
    const scale = scaleAt(count);
    const ticks = scale.ticks(count).filter((tick) => !whole || Number.isInteger(tick));
    const write = writer(ticks);
    if (ticks.length > 1 && ticks.length <= most + 1 && clear(scale, ticks, write)) return { scale, ticks, write };
  }
  // No round steps fit: zero, and the furthest from it that is clear of it.
  const scale = scaleAt(2);
  const all = scale.ticks(2).filter((tick) => !whole || Number.isInteger(tick));
  const far = [...all].sort((a, b) => Math.abs(b) - Math.abs(a)).find((tick) => tick !== 0 && clear(scale, [tick, 0].sort((a, b) => a - b), writer([0, tick])));
  const ticks = all.includes(0) ? (far === undefined ? [0] : [0, far].sort((a, b) => a - b)) : all.slice(-1);
  return { scale, ticks, write: writer(all) };
}
/** The same for an axis whose numbers come from elsewhere, such as times: asks for fewer until they are clear. */
export function clearTicks(measure: TextWidth, ticks: (count: number) => number[], at: (value: number) => number, write: (value: number) => string, most: number): number[] {
  for (let count = most; count > 1; count -= 1) {
    const some = ticks(count);
    if (some.every((tick, i) => i === 0 || at(tick) - at(some[i - 1]!) >= (measure(write(tick)) + measure(write(some[i - 1]!))) / 2 + SPACE)) return some;
  }
  return ticks(2).slice(-1);
}
/** Keeps every other number, or every third, until they are a line apart. Zero stays. */
export function thinTicks(ticks: readonly number[], at: (value: number) => number): number[] {
  const zero = Math.max(0, ticks.indexOf(0));
  for (let every = 1; every < ticks.length; every += 1) {
    const some = ticks.filter((_, i) => (i - zero) % every === 0);
    if (some.every((tick, i) => i === 0 || Math.abs(at(tick) - at(some[i - 1]!)) >= 18)) return some;
  }
  return ticks.slice(zero, zero + 1);
}

/** A value as it is read out: in full, without the last digits a computer makes up, as in `0.30000000000000004`. */
export const exact = (value: number, locale: string | undefined) => formatNumber(value, locale, Number.isSafeInteger(value) ? undefined : { maximumSignificantDigits: 15 });
/** The same for a number that was worked out. Six digits are enough of a fraction, such as a third, and a whole number keeps all of its own. */
export const inFull = (locale: string | undefined, format?: Write): Write => (value) => withMinus(format ? format(value) : exact(Number(Math.abs(value) < 1000 ? value.toPrecision(6) : value.toFixed(2)), locale));
/** How much of a whole, with one more digit for a small one: two in a thousand is not none of them. */
export const percent = (part: number, whole: number, locale: string | undefined) => formatNumber(whole > 0 ? part / whole : 0, locale, { style: 'percent', maximumSignificantDigits: part / whole < 0.1 ? 2 : 3 });
/** How much more or less: `+4`, `−18`, and `0`. A format may write a plus of its own. */
export const change = (write: Write): Write => (value) => `${value > 0 ? '+' : value < 0 ? '−' : ''}${write(Math.abs(value)).replace(/^\+/, '')}`;

/** The numbers of an axis whose words are between its ends and clear of the one before, for one that does not start or end on a number, such as time. */
export function insideTicks(measure: TextWidth, ticks: readonly number[], at: (value: number) => number, write: Write, [from, to]: readonly [number, number]): number[] {
  let clear = from;
  return ticks.filter((tick) => {
    const half = measure(write(tick)) / 2;
    if (at(tick) - half < clear || at(tick) + half > to) return false;
    clear = at(tick) + half + SPACE;
    return true;
  });
}

export interface NotePlace { row: number; anchor: 'start' | 'end' }
export interface Note { x: number; text: string; /** How much it matters. */ weight?: number }
/**
 * Where the words of each note go over a plot: beside its line, in the lowest row where they touch no other words and
 * no line goes through them. They keep off the line of a note that has no place yet while they can, or it would have
 * none. The most important has first choice, and then the one furthest right. One with no place is left out, and its
 * line stays.
 */
export function placeNotes(measure: TextWidth, notes: readonly Note[], width: number, rows: number): (NotePlace | undefined)[] {
  const placed: { x: number; x0: number; x1: number; row: number }[] = [];
  const out: (NotePlace | undefined)[] = notes.map(() => undefined);
  const spots = Array.from({ length: rows }, (_, row) => [{ row, anchor: 'start' as const }, { row, anchor: 'end' as const }]).flat();
  const order = notes.map((_, i) => i).sort((a, b) => (notes[b]!.weight ?? 0) - (notes[a]!.weight ?? 0) || notes[b]!.x - notes[a]!.x);
  for (const [turn, i] of order.entries()) {
    const { x, text } = notes[i]!;
    const wide = measure(text, true);
    const clear = spots.map((spot) => { const x0 = spot.anchor === 'start' ? x + 3 : x - 3 - wide; return { ...spot, x0, x1: x0 + wide }; }).filter(({ row, x0, x1 }) => x0 >= -2 && x1 <= width && placed.every((p) =>
      !(p.row === row && p.x0 < x1 + 6 && x0 < p.x1 + 6)
      && !(p.row >= row && p.x > x0 - 2 && p.x < x1 + 2)
      && !(row >= p.row && x > p.x0 - 2 && x < p.x1 + 2)));
    const waiting = order.slice(turn + 1).map((other) => notes[other]!.x);
    const spot = clear.find(({ x0, x1 }) => waiting.every((line) => line < x0 - 2 || line > x1 + 2)) ?? clear[0];
    if (!spot) continue;
    placed.push({ x, x0: spot.x0, x1: spot.x1, row: spot.row });
    out[i] = { row: spot.row, anchor: spot.anchor };
  }
  return out;
}

export interface Level { y: number; /** The ways to write it, the longest first. */ texts: readonly string[]; /** How much it matters. */ weight: number }
/** Where the words of each level go, from the right-hand edge: over its line, or under it, or as near as the others allow. The least important is the first to be left out. */
export function placeLevels(measure: TextWidth, levels: readonly Level[], width: number, height: number): ({ y: number; text: string } | undefined)[] {
  const drawn = levels.map((_, i) => i).filter((i) => levels[i]!.y >= 0 && levels[i]!.y <= height);
  let kept = [...drawn].sort((a, b) => levels[b]!.y - levels[a]!.y);
  while (kept.length) {
    const out: ({ y: number; text: string } | undefined)[] = levels.map(() => undefined);
    const ok = kept.every((i) => {
      const { y, texts } = levels[i]!;
      const text = texts.find((t) => measure(t, true) <= width) ?? cutName(measure, texts[texts.length - 1]!, width, true);
      const at = [-4, 13, -4 - LINE, 13 + LINE, -4 - 2 * LINE].map((d) => y + d).find((t) => t >= 9 && t <= height - 2
        && out.every((o) => !o || Math.abs(o.y - t) >= LINE)
        && !drawn.some((other) => levels[other]!.y >= t - 11 && levels[other]!.y <= t + 2));
      if (at !== undefined) out[i] = { y: at, text };
      return at !== undefined;
    });
    if (ok) return out;
    const least = kept.reduce((low, i) => (levels[i]!.weight < levels[low]!.weight ? i : low));
    kept = kept.filter((i) => i !== least);
  }
  return levels.map(() => undefined);
}

/**
 * Where words on one line of text end, as far to the right as they are clear of every line that is drawn, and of a reading that
 * stands alone. `y` is the line the words stand on. Where there is no such place, they end at the edge.
 */
export function clearOfLines(lines: readonly (readonly { x: number; y: number }[])[], wide: number, y: number, edge: number): number {
  const [top, bottom] = [y - 12, y + 4];
  // Each stretch of a line that is as high as the words, the last to end first.
  const busy = lines.flatMap((line) => (line.length === 1 ? line : line.slice(1)).flatMap((to, i) => {
    const from = line[i]!;
    if (Math.max(from.y, to.y) < top || Math.min(from.y, to.y) > bottom) return [];
    const along = from.y === to.y ? [0, 1] : [top, bottom].map((at) => Math.max(0, Math.min(1, (at - from.y) / (to.y - from.y))));
    const ends = along.map((share) => from.x + share * (to.x - from.x));
    return [[Math.min(...ends) - 4, Math.max(...ends) + 4] as const];
  })).sort((a, b) => b[1] - a[1]);
  let right = edge;
  for (const [from, to] of busy) {
    if (to <= right - wide) break;
    right = Math.min(right, from);
  }
  return right >= wide ? right : edge;
}

/** A name on one line or two, or nothing when it takes more. It breaks after a space, hyphen, slash, dot or underscore. */
function breakName(measure: TextWidth, name: string, room: number): string[] | undefined {
  if (measure(name) <= room) return [name];
  const parts = name.split(/(?<=[\s\-_/.])/);
  for (let i = parts.length - 1; i > 0; i -= 1) {
    const lines = [parts.slice(0, i).join('').trim(), parts.slice(i).join('')];
    if (lines.every((line) => measure(line) <= room)) return lines;
  }
  return undefined;
}
/** Every name within its own room, or nothing when one of them cannot be. */
export function breakNames(measure: TextWidth, names: readonly string[], room: number): string[][] | undefined {
  const out = names.map((name) => breakName(measure, name, room - SPACE));
  return out.every((lines) => lines !== undefined) ? (out as string[][]) : undefined;
}

/** A name cut to a width. Its end is usually what tells it from its neighbours, so the middle goes. */
export function cutName(measure: TextWidth, name: string, room: number, strong = false): string {
  if (measure(name, strong) <= room) return name;
  // As a reader counts them: an emoji is one, however many code units it takes.
  const characters = Array.from(new Intl.Segmenter().segment(name), ({ segment }) => segment);
  for (let keep = characters.length - 1; keep > 2; keep -= 1) {
    const text = `${characters.slice(0, Math.ceil(keep / 2)).join('')}…${characters.slice(characters.length - Math.floor(keep / 2)).join('')}`;
    if (measure(text, strong) <= room) return text;
  }
  return '…';
}

export interface Spot { text: string; x: number; y: number; anchor: 'start' | 'end'; /** Not right beside its point, so it needs a line to it. */ moved: boolean }
/** `more` is how much further out than a usual point it goes. */
export interface Dot { x: number; y: number; more?: number }
/** Every place to try a name, the nearest to its point first. */
const AROUND = [10, 34, 70, 120].flatMap((dx) => [0, 1, -1, 2, -2, 3, -3, 4, -4, 6, -6].map((row) => ({ dx, dy: row * LINE }))).sort((a, b) => Math.hypot(a.dx, a.dy) - Math.hypot(b.dx, b.dy));
type Line = readonly [x1: number, y1: number, x2: number, y2: number];
/** Whether a pointer line goes through a word, looked at every few pixels. */
const crosses = ([x1, y1, x2, y2]: Line, box: { x0: number; x1: number; y: number }) => {
  const steps = Math.ceil(Math.hypot(x2 - x1, y2 - y1) / 4);
  return Array.from({ length: steps + 1 }, (_, i) => i / steps).some((t) => Math.abs(y1 + (y2 - y1) * t - box.y) < 7 && x1 + (x2 - x1) * t > box.x0 - 2 && x1 + (x2 - x1) * t < box.x1 + 2);
};
/** Names beside points, the first ones first. Each takes the nearest place that is clear of the other names and of every point, whole if it can be and cut if not. One with no such place is left out. */
export function placeNames(measure: TextWidth, points: readonly (Dot & { text: string })[], all: readonly Dot[], width: number, height: number): (Spot | undefined)[] {
  const taken: { x0: number; x1: number; y: number }[] = [];
  const lines: Line[] = [];
  return points.map(({ text: whole, x, y, more: own = 0 }) => {
    for (const text of new Set([whole, cutName(measure, whole, 150), cutName(measure, whole, 84)])) {
      const wide = measure(text, true);
      for (const { dx, dy } of AROUND) {
        for (const side of [1, -1]) {
          const out = own + dx;
          const x0 = side > 0 ? x + out : x - out - wide;
          const at = y + dy;
          if (x0 < 4 || x0 + wide > width || at < 6 || at > height - 6) continue;
          if (taken.some((t) => Math.abs(t.y - at) < LINE && t.x0 < x0 + wide + 4 && x0 < t.x1 + 4)) continue;
          if (all.some(({ x: px, y: py, more = 0 }) => Math.abs(py - at) < 11 + more && px > x0 - 6 - more && px < x0 + wide + 6 + more)) continue;
          const line: Line = [x, y, x + side * out, at];
          const box = { x0, x1: x0 + wide, y: at };
          const moved = dx > 10 || dy !== 0;
          if (lines.some((other) => crosses(other, box)) || (moved && taken.some((t) => crosses(line, t)))) continue;
          taken.push(box);
          if (moved) lines.push(line);
          return { text, x: x + side * out, y: at, anchor: side > 0 ? 'start' : 'end', moved };
        }
      }
    }
    return undefined;
  });
}
