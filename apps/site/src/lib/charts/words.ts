/** How a number and a moment are written in a sentence, the same on a server and in a browser. */
const round = new Intl.NumberFormat('en', { maximumFractionDigits: 0 });
const short = new Intl.NumberFormat('en', { maximumSignificantDigits: 3 });
const UNITS: Readonly<Record<string, string>> = { '%': '%', ms: ' ms', s: ' s', days: ' days', hours: ' hours' };

/** What a column's name says it is measured in. */
export function unitOf(column: string): string | undefined {
  const name = column.toLowerCase().replaceAll('_', ' ');
  return Object.entries({ ms: /\b(ms|millis\w*)\b/, s: /\b(seconds?|secs?)\b/, '%': /\b(percent|pct)\b|%/, days: /\bdays\b/, hours: /\bhours\b/ }).find(([, words]) => words.test(name))?.[0];
}
/** A column's name without what it is measured in, which is written after each number: `duration_ms` as `duration`. */
export const plain = (name: string) => name.replace(/(?:[\s_]+\(?|\(|(?=%))(ms|millis\w*|seconds?|secs?|percent|pct|%|days|hours)\)?$/i, '').replaceAll('_', ' ').trim() || name;

export const write = (value: number, unit?: string) => `${(Math.abs(value) >= 100 ? round : short).format(value)}${(unit && UNITS[unit]) ?? ''}`;

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** `2026-10-18T10:40` as `10:40 on 18 Oct`. The year is written too where the moments it is `among` are from more than one. */
export function writeTime(text: string, among: readonly string[] = []): string {
  const [, year, month, day, clock] = /^(\d{4})-(\d{2})(?:-(\d{2})(?:[T ](\d{2}:\d{2}))?)?/.exec(text) ?? [];
  if (!month) return text;
  const name = MONTHS[Number(month) - 1]!;
  return day ? `${clock ? `${clock} on ` : ''}${Number(day)} ${name}${new Set(among.map((other) => other.slice(0, 4))).size > 1 ? ` ${year}` : ''}` : `${name} ${year}`;
}
