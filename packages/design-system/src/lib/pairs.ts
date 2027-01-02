/** Two numbers for each name, in words. `DumbbellChart` and `SlopeChart` take the same rows and say the same of them. */
import type { MessagesOf } from '../messages/messages';
import { change } from './chartText';

export interface Pair {
  /** Each row's is its own. */
  label: string;
  /** `null` where it is not known. */
  from: number | null;
  to: number | null;
}

interface Read {
  name: string;
  from: number | undefined;
  to: number | undefined;
  /** How far apart they are, when both are known. */
  by: number | undefined;
}

const known = (value: number | null) => (value !== null && Number.isFinite(value) ? value : undefined);

export function readPairs(rows: readonly Pair[], [fromLabel, toLabel]: readonly [string, string], write: (value: number) => string, messages: MessagesOf<'dumbbellChart'>) {
  const pairs = rows.map((row): Read => {
    const [from, to] = [known(row.from), known(row.to)];
    return { name: row.label, from, to, by: from === undefined || to === undefined ? undefined : to - from };
  });
  const numbers = pairs.flatMap(({ from, to }) => [from, to]).filter((value) => value !== undefined);
  const describe = (at: number) => {
    const { name, from, to, by } = pairs[at]!;
    if (by !== undefined) return messages.row({ name, fromLabel, from: write(from!), toLabel, to: write(to!), by: change(write)(by) });
    return from === undefined && to === undefined ? messages.none({ name }) : messages.half({ name, label: to === undefined ? fromLabel : toLabel, value: write((from ?? to)!) });
  };
  const furthest = pairs.reduce((best, { by }, i) => (Math.abs(by ?? 0) > Math.abs(pairs[best]!.by ?? 0) ? i : best), 0);
  const most = pairs[furthest]?.by ? furthest : undefined;
  const [low, high] = [numbers.reduce((a, b) => Math.min(a, b), Infinity), numbers.reduce((a, b) => Math.max(a, b), -Infinity)];
  // Added to a very large number, 1 is lost.
  const around = Math.max(1, Math.abs(low) / 1e6);
  return {
    pairs,
    describe,
    /** The row that changed the most, if any has. */
    most,
    finding: most !== undefined ? messages.most({ row: describe(most) }) : pairs.some(({ by }) => by === 0) ? messages.still : messages.unknown,
    /** What the numbers are between. One number has no length, so it is given some. */
    domain: low === high ? [low - around, high + around] as const : [low, high] as const,
    empty: numbers.length === 0,
  };
}
