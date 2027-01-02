/**
 * Who is ahead of whom, at each of several moments. Pure, so it is tested on numbers nobody picked.
 */

/**
 * The place of each row at each moment, from 1, and `null` where it has no number. Two that are equal keep the order
 * they had the moment before, so nobody seems to overtake without having more.
 */
export function ranks(rows: readonly (readonly (number | null)[])[], moments: number, lowestFirst = false): (number | null)[][] {
  const places: (number | null)[][] = rows.map(() => []);
  // The order they were last in, and at first the one they are given in.
  let order = rows.map((_, i) => i);
  for (let moment = 0; moment < moments; moment += 1) {
    const valueOf = (row: number) => {
      const value = rows[row]![moment];
      return value !== null && value !== undefined && Number.isFinite(value) ? value : undefined;
    };
    const there = order.filter((row) => valueOf(row) !== undefined).sort((a, b) => (lowestFirst ? 1 : -1) * (valueOf(a)! - valueOf(b)!));
    for (const row of rows.keys()) places[row]!.push(null);
    for (const [place, row] of there.entries()) places[row]![moment] = place + 1;
    order = [...there, ...order.filter((row) => valueOf(row) === undefined)];
  }
  return places;
}

/**
 * The nearest moment after this one, or before it, at which some row has the same place, and which row: where a name
 * written beside this one has to stop.
 */
export function neighbour(places: readonly (readonly (number | null)[])[], row: number, moment: number, by: 1 | -1): { row: number; moment: number } | undefined {
  const mine = places[row]!;
  for (let at = moment + by; at >= 0 && at < mine.length; at += by) {
    const other = places.findIndex((each) => each[at] === mine[moment]);
    if (other >= 0) return { row: other, moment: at };
  }
  return undefined;
}

/** How many places a row gained from its first moment to its last. Below zero when it lost some. */
export function gained(places: readonly (number | null)[]): number {
  const known = places.filter((place) => place !== null);
  return known.length === 0 ? 0 : known[0]! - known[known.length - 1]!;
}
