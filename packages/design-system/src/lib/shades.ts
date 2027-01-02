/**
 * How strong a cell is filled for its value. Pure, so the shades are measured in every theme: no two that are next to
 * each other look alike, and the number printed on one can be read.
 */
/**
 * From light to strong, with the colour of the number on each. None is between 45% and the whole of the accent: there,
 * neither ink nor the page's own colour can be read.
 */
export const SHADES = [
  'bg-accent-primary/10 text-content-primary',
  'bg-accent-primary/27 text-content-primary',
  'bg-accent-primary/45 text-content-primary',
  'bg-accent-primary text-content-inverse',
] as const;

/**
 * - `even`: each shade covers the same distance, in round numbers.
 * - `quantile`: each shade has about as many cells, for values where a few are far larger than the rest.
 */
export type ShadeScale = 'even' | 'quantile';

/** What a step can be, times a power of ten. */
const NICE = [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10, 12, 15, 20];
/** Without what floating point leaves behind: 0.1 * 3 is 0.3. */
const tidy = (value: number) => Number(value.toPrecision(15));

/**
 * The same four for values under zero, where zero is in the middle. Not every reader can tell the two colours apart, so
 * a cell under zero has its sign on it as well.
 */
export const SHADES_UNDER = [
  'bg-accent-secondary/10 text-content-primary',
  'bg-accent-secondary/27 text-content-primary',
  'bg-accent-secondary/45 text-content-primary',
  'bg-accent-secondary text-content-inverse',
] as const;

/** The same shades in a drawing. */
export const SHADE_FILLS = ['fill-accent-primary/10', 'fill-accent-primary/27', 'fill-accent-primary/45', 'fill-accent-primary'] as const;

/**
 * Where each shade starts, from the lightest. There are fewer than four when there are fewer values to tell apart.
 * `domain` is what the shades run between, for values that are compared with another grid's.
 */
export function shadeStarts(given: readonly number[], scale: ShadeScale = 'even', domain?: readonly [number, number]): number[] {
  // Zero has no sign to print.
  const values = given.map((value) => value + 0);
  if (scale === 'quantile' && !domain) {
    const sorted = [...values].sort((a, b) => a - b);
    const levels = [...new Set(sorted)];
    const starts = levels.slice(0, 1);
    // What is left is shared out again for each, so that one value in most of the cells takes one shade and not them all.
    for (let more = Math.min(SHADES.length, levels.length) - 1; more > 0; more -= 1) {
      const last = starts.at(-1)!;
      const left = sorted.slice(sorted.indexOf(last));
      const share = left[Math.floor(left.length / (more + 1))]!;
      // Each of the others has a value of its own, however many of the cells are the highest.
      starts.push(Math.min(share > last ? share : levels[levels.indexOf(last) + 1]!, levels.at(-more)!));
    }
    return starts;
  }
  const [low, high] = domain ?? values.reduce(([least, most], value) => [Math.min(least, value), Math.max(most, value)], [Infinity, -Infinity]);
  if (!Number.isFinite(low) || !Number.isFinite(high)) return [];
  if (high <= low) return [low];
  const power = Math.floor(Math.log10((high - low) / SHADES.length));
  // Divided for a small step, because 10 ** -2 is not exact and 10 ** 2 is.
  const times = (amount: number) => (power < 0 ? amount / 10 ** -power : amount * 10 ** power);
  for (const nice of NICE) {
    const step = times(nice);
    const first = Math.floor(tidy(low / step));
    if (tidy((high - first * step) / step) <= SHADES.length) {
      const starts = [...new Set(SHADES.map((_, i) => times(tidy((first + i) * nice))))].filter((start) => start < high);
      // Two numbers can be so close that no round one is between them, or too large for one to be exact.
      return starts.length > 1 && starts.at(-1)! > low ? starts : [low, high];
    }
  }
  // Further apart, or nearer, than a number can say.
  return [low, high];
}

/** Which shade a value has, as its place in `SHADES`. The last is always the strongest, however few there are. */
export function shadeOf(value: number, starts: readonly number[]): number {
  let at = 0;
  while (at + 1 < starts.length && value >= starts[at + 1]!) at += 1;
  return SHADES.length - Math.max(1, starts.length) + at;
}
