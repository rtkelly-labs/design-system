import { correlations } from '@umbound/design-system';
import { groupBy, mean, median, quantile, sum } from './maths.ts';
import { everies, startOf, type Arranged } from './questions.ts';
import type { Says } from './tree.ts';
import { plain, plainAll, write, writeTime } from './words.ts';

/** How closely two lists go together, from -1 to 1. Nothing when either never changes. */
function together(xs: readonly number[], ys: readonly number[]): number | undefined {
  const [mx, my] = [mean(xs), mean(ys)];
  const size = Math.sqrt(sum(xs.map((x) => (x - mx) ** 2)) * sum(ys.map((y) => (y - my) ** 2)));
  return size > 0 && Number.isFinite(size) ? sum(xs.map((x, i) => (x - mx) * (ys[i]! - my))) / size : undefined;
}

/**
 * One true sentence about the rows a question picked, worked out and never guessed. Nothing when there is no clear one,
 * such as a tie for first.
 */
export function finding({ rows, facts, unit, partial }: Arranged, says: Says): string | undefined {
  const of = (...kinds: string[]) => facts.fields.filter((field) => kinds.includes(field.kind)).map((field) => field.name);
  const [time] = of('time');
  const names = of('name', 'place');
  const numbers = of('number');
  const measure = numbers[0];
  const say = (value: number) => write(value, unit);
  /** For `half are 5 or less`, which rounding could make untrue. */
  const near = (value: number) => (Number.parseFloat(say(value).replaceAll(',', '')) === value ? say(value) : `about ${say(value)}`);
  if (rows.length === 0 || facts.shape === 'events') return undefined;
  if (!measure) return undefined;
  const values = rows.map((row) => Number(row[measure]));

  if (facts.shape === 'measures') {
    const called = plainAll(numbers);
    const pairs = correlations(numbers.map((name, i) => ({ name: called[i]!, values: rows.map((row) => Number(row[name])) }))).flatMap(({ name, values: row }, i, all) => row.slice(0, i).map((link, j) => ({ one: all[j]!.name, other: name, link: link ?? 0 }))).sort((a, b) => Math.abs(b.link) - Math.abs(a.link));
    const [top, next] = pairs;
    if (!top || rows.length < 5 || Math.abs(top.link) === Math.abs(next?.link ?? 0)) return undefined;
    return Math.abs(top.link) < 0.3 ? 'None of them clearly go together' : `${top.one} and ${top.other.replace(/^[A-Z](?=[a-z ])/, (letter) => letter.toLowerCase())} are the closest: they ${top.link > 0 ? 'rise together' : 'go opposite ways'}`;
  }
  if (facts.shape === 'pairs' && numbers[1]) {
    const gaps = rows.map((row) => ({ name: row[names[0]!], from: Number(row[measure]), to: Number(row[numbers[1]!]) })).sort((a, b) => Math.abs(b.to - b.from) - Math.abs(a.to - a.from));
    const [top, next] = gaps;
    return !top || top.to === top.from || (next && Math.abs(next.to - next.from) === Math.abs(top.to - top.from)) ? undefined : `${top.name} has the widest gap, from ${say(top.from)} to ${say(top.to)}`;
  }
  if (says === 'correlation' && numbers[1]) {
    const link = rows.length < 5 ? undefined : together(values, rows.map((row) => Number(row[numbers[1]!])));
    if (link === undefined) return undefined;
    const [one, second] = plainAll([measure, numbers[1]]) as [string, string];
    if (Math.abs(link) < 0.3) return `No clear link between ${one} and ${second}`;
    const other = second.replace(/^[A-Z](?=[a-z ])/, (letter) => letter.toLowerCase());
    return `${one} and ${other} ${Math.abs(link) < 0.7 ? 'loosely ' : ''}${link > 0 ? 'rise together' : 'go opposite ways'}`;
  }
  if (facts.shape === 'readings' && time) {
    const times = rows.map((row) => String(row[time]));
    const every = everies(times).find((step) => new Set(times.map((at) => startOf(at, step))).size <= 40);
    if (!every) return undefined;
    const steps = [...groupBy(rows, (row) => startOf(String(row[time]), every))].map(([at, list]) => ({ at, size: list.length, middle: median(list.map((row) => Number(row[measure]))) }));
    // A step with a few readings in it says little.
    const [top] = steps.filter((step) => step.size >= rows.length / steps.length / 2).sort((a, b) => b.middle - a.middle || a.at.localeCompare(b.at, 'en'));
    const usual = median(values);
    const when = (at: string) => writeTime(at, steps.map((step) => step.at));
    return top && usual > 0 && top.middle > usual * 1.2 ? `${every === 'day' || every === 'month' || every === 'year' ? when(top.at) : `The ${every} from ${when(top.at)}`} was highest: half were ${near(top.middle)} or more` : undefined;
  }
  if (facts.shape === 'repeats') {
    const [top, next] = [...groupBy(rows, (row) => String(row[names[0]!]))].map(([name, list]) => ({ name, middle: median(list.map((row) => Number(row[measure]))) })).sort((a, b) => b.middle - a.middle);
    return top && next && next.middle > 0 && top.middle > next.middle * 1.1 ? `${top.name} is usually highest: half are ${near(top.middle)} or more` : undefined;
  }
  if (says === 'distribution') {
    const [middle, high] = [near(median(values)), near(quantile(values, 0.9))];
    return rows.length < 10 || middle === high ? undefined : `Half are ${middle} or less, and one in ten is ${high} or more`;
  }
  if (facts.shape === 'figure') {
    const gap = says === 'deviation' && numbers[1] ? values[0]! - Number(rows[0]![numbers[1]]) : 0;
    return gap === 0 ? undefined : plainAll([measure, numbers[1]]).join(` is ${say(Math.abs(gap))} ${gap < 0 ? 'below' : 'above'} `);
  }

  if (time) {
    const sorted = [...rows].sort((a, b) => String(a[time]).localeCompare(String(b[time]), 'en'));
    const lines = names[0] ? [...new Set(sorted.map((row) => String(row[names[0]!])))].sort().map((name) => ({ name, points: sorted.filter((row) => String(row[names[0]!]) === name).map((row) => ({ at: String(row[time]), value: Number(row[measure]) })) }))
      : numbers.map((name) => ({ name, points: sorted.map((row) => ({ at: String(row[time]), value: Number(row[name]) })) }));
    const ends = lines.map(({ name, points }) => {
      // The first and last steps may not be whole ones. Each end is the average of a few points, or noise would decide.
      const whole = partial && points.length >= 5 ? points.slice(1, -1) : points;
      const few = Math.max(1, Math.floor(whole.length / 6));
      return { name, points: whole, first: mean(whole.slice(0, few).map((point) => point.value)), last: mean(whole.slice(-few).map((point) => point.value)) };
    });
    if (says !== 'change') {
      // Only the moments that every line has can be compared, and only when they reach the end.
      const times = [...new Set(ends.flatMap((end) => end.points.map((point) => point.at)))].sort();
      const both = times.filter((at) => ends.every((end) => end.points.some((point) => point.at === at)));
      if (both.length === 0 || both.at(-1) !== times.at(-1)) return undefined;
      const few = new Set(both.slice(-Math.max(1, Math.floor(both.length / 6))));
      const lasts = ends.map(({ name, points }) => ({ name, last: mean(points.filter((point) => few.has(point.at)).map((point) => point.value)) }));
      const [top, next] = lasts.sort((a, b) => b.last - a.last);
      const all = sum(lasts.map((end) => end.last));
      if (!next || !top || top.last === next.last || all <= 0) return undefined;
      return says === 'ranking' ? `${top.name} ends first` : `${top.name} ends with ${Math.round((top.last / all) * 100)}% of the total`;
    }
    const [most, second] = [...ends].sort((a, b) => Math.abs(b.last - b.first) - Math.abs(a.last - a.first));
    if (!most || most.points.length < 2) return undefined;
    const called = (name: string) => (names[0] ? name : /^How many( \(2\))*$/.test(name) ? 'The count' : unit === '%' && /^Failed( \(2\))*$/.test(name) ? 'The share that failed' : plain(name));
    const moved = Math.abs(most.last - most.first);
    // A spike that is over by the end would be missed by looking at the ends.
    const [spike] = ends.map(({ name, points }) => ({ name, usual: median(points.map((point) => point.value)), peak: points.reduce((high, point) => (point.value > high.value ? point : high)) })).sort((a, b) => b.peak.value - b.usual - (a.peak.value - a.usual));
    if (spike && spike.usual > 0 && spike.peak.value > spike.usual * 1.5 && spike.peak.value - spike.usual > moved * 3) return `${called(spike.name)} peaked at ${say(spike.peak.value)}, ${spike.peak.at.includes(':') ? 'at' : 'on'} ${writeTime(spike.peak.at, sorted.map((row) => String(row[time])))}`;
    const usual = median(most.points.map((point) => point.value));
    if (lines.length === 1 && usual > 0 && moved < usual * 0.05) return `${called(most.name)} stayed near ${say(usual)}`;
    const [from, to] = [say(most.first), say(most.last)];
    if (from === to || (second && Math.abs(second.last - second.first) === moved)) return undefined;
    return lines.length > 1 && names[0] ? `${most.name} changed most, from ${from} to ${to}` : `${called(most.name)} ${most.last > most.first ? 'rose' : 'fell'} from ${from} to ${to}`;
  }

  if (facts.shape === 'grid' && says === 'part') {
    const [top, next] = groupBy(rows, (row) => String(row[names[0]!])).map(([name, list]) => ({ name, all: sum(list.map((row) => Number(row[measure]))) })).sort((a, b) => b.all - a.all);
    return top && next && top.all > next.all ? `${top.name} has the most, ${say(top.all)}` : undefined;
  }
  const sizes = rows.map((row) => ({ name: names.slice(0, facts.shape === 'grid' ? 2 : 1).map((name) => row[name]).join(', '), value: Number(row[measure]) })).sort((a, b) => b.value - a.value);
  const [top, next] = sizes;
  if (!top || !next) return undefined;
  if (facts.shape === 'names' && says === 'flow') {
    // The largest share of those who were still there, as the funnel itself says.
    const lost = sizes.slice(1).map((step, i) => ({ after: sizes[i]!.name, many: sizes[i]!.value - step.value, of: sizes[i]!.value, share: sizes[i]!.value > 0 ? 1 - step.value / sizes[i]!.value : 0 })).sort((a, b) => b.share - a.share);
    return lost[0]!.share === (lost[1]?.share ?? 0) ? undefined : `Most drop out after ${lost[0]!.after}: ${say(lost[0]!.many)} of ${say(lost[0]!.of)}`;
  }
  if (facts.shape === 'links') return top.value > next.value ? `The most goes from ${names.slice(0, 2).map((name) => rows.find((row) => Number(row[measure]) === top.value)![name]).join(' to ')}` : undefined;
  if (says === 'deviation') {
    const below = sizes.filter((one) => one.value < 0).length;
    if (below > 0) return `${sizes.filter((one) => one.value > 0).length} are above zero and ${below} ${below === 1 ? 'is' : 'are'} below`;
    const average = mean(values);
    const over = sizes.filter((one) => one.value > average).length;
    return over === 0 ? undefined : `${over} of ${sizes.length} ${over === 1 ? 'is' : 'are'} above the average, ${say(average)}`;
  }
  if (top.value === next.value) return undefined;
  if (says === 'part') return sum(values) > 0 ? `${top.name} is ${Math.round((top.value / sum(values)) * 100)}% of the total` : undefined;
  return `${top.name} is highest, at ${say(top.value)}`;
}
