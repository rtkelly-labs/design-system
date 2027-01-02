/** How far things go together. Pure, so it is tested on numbers nobody picked. */

export interface Measured {
  name: string;
  /** One for each thing that was measured, in the same order for every name. `null` where there is none. */
  values: readonly (number | null)[];
}

/** The place of each, from the smallest. Those that are equal share the middle of their places. */
function placesOf(values: readonly number[]): number[] {
  const order = values.map((_, i) => i).sort((a, b) => values[a]! - values[b]!);
  const places = values.map(() => 0);
  for (let i = 0; i < order.length;) {
    let end = i;
    while (end + 1 < order.length && values[order[end + 1]!] === values[order[i]!]) end += 1;
    for (let j = i; j <= end; j += 1) places[order[j]!] = (i + end) / 2;
    i = end + 1;
  }
  return places;
}

/**
 * How far each pair of measures goes together, from -1, where one goes down as the other goes up, to 1, where both go
 * up. It compares the order of the numbers and not the numbers (Spearman), so a few that are far from the rest hardly
 * move it. They are the rows of a `HeatGrid` with `scale="diverging"`, and the names are its columns.
 *
 * A measure always goes with itself, so there is none for that. Nor is there one for fewer than three things, or for a
 * measure that is always the same.
 */
export function correlations(measures: readonly Measured[]): { name: string; values: (number | null)[] }[] {
  const between = (a: Measured, b: Measured): number | null => {
    const both = a.values.flatMap((value, i) => {
      const other = b.values[i];
      return typeof value === 'number' && typeof other === 'number' && Number.isFinite(value) && Number.isFinite(other) ? [[value, other] as const] : [];
    });
    if (both.length < 3) return null;
    const [x, y] = [placesOf(both.map(([value]) => value)), placesOf(both.map(([, value]) => value))];
    const middle = (both.length - 1) / 2;
    const along = (one: readonly number[], other: readonly number[]) => one.reduce((sum, place, i) => sum + (place - middle) * (other[i]! - middle), 0);
    const apart = Math.sqrt(along(x, x) * along(y, y));
    if (!(apart > 0)) return null;
    const link = along(x, y) / apart;
    // To two digits, which is more than it can be sure of, and the same for both signs.
    return (Math.sign(link) * Math.round(Math.abs(link) * 100)) / 100 + 0;
  };
  return measures.map((row, i) => ({ name: row.name, values: measures.map((column, j) => (i === j ? null : between(row, column))) }));
}
