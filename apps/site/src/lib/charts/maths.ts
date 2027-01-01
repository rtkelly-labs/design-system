export const sum = (values: readonly number[]) => values.reduce((all, value) => all + value, 0);
export const mean = (values: readonly number[]) => sum(values) / values.length;
/** The value that the share `at` of them are under, between the two nearest. */
export function quantile(values: readonly number[], at: number): number {
  const sorted = values.filter(Number.isFinite).sort((a, b) => a - b);
  const place = (sorted.length - 1) * at;
  const low = sorted[Math.floor(place)] ?? 0;
  return low + ((sorted[Math.ceil(place)] ?? low) - low) * (place % 1);
}
export const median = (values: readonly number[]) => quantile(values, 0.5);
/** What shares a name, in the order the names first come. */
export function groupBy<Item>(items: readonly Item[], name: (item: Item) => string): [string, Item[]][] {
  const groups = new Map<string, Item[]>();
  for (const item of items) { const key = name(item); const group = groups.get(key); if (group) group.push(item); else groups.set(key, [item]); }
  return [...groups];
}
/** The average of the seven points around each one, or as many of them as there are. */
export const rollingMean = (points: readonly (readonly [number, number])[]) => points.map(([time], i) => [time, mean(points.slice(Math.max(0, i - 3), i + 4).map((point) => point[1]))] as const);
