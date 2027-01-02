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
/** A column's name inside a sentence: `Lead time` as `lead time`, and `CPU` as it is. */
export const inside = (name: string) => plain(name).replace(/^[A-Z](?=[a-z ])/, (letter) => letter.toLowerCase());
/** The same for columns that are named together, where `Latency (ms)` and `Latency (s)` have to keep what tells them apart. */
const all = (names: readonly string[], write: (name: string) => string) => (new Set(names.map(inside)).size === names.length ? names.map(write) : [...names]);
export const plainAll = (names: readonly string[]) => all(names, plain);
export const insideAll = (names: readonly string[]) => all(names, inside);

export const write = (value: number, unit?: string) => `${(Math.abs(value) >= 100 ? round : short).format(value)}${(unit && UNITS[unit]) ?? ''}`;

const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const MONTHS = MONTH_NAMES.map((name) => name.slice(0, 3));
/** `2026-10-18T10:40` as `10:40 on 18 Oct`. The year is written too where the moments it is `among` are from more than one. */
export function writeTime(text: string, among: readonly string[] = []): string {
  const [, year, month, day, clock] = /^(\d{4})-(\d{2})(?:-(\d{2})(?:[T ](\d{2}:\d{2}))?)?/.exec(text) ?? [];
  if (!month) return text;
  const name = MONTHS[Number(month) - 1]!;
  return day ? `${clock ? `${clock} on ` : ''}${Number(day)} ${name}${new Set(among.map((other) => other.slice(0, 4))).size > 1 ? ` ${year}` : ''}` : `${name} ${year}`;
}

/** Some moments of one length, without what they all share: `Jan`, `12 Oct` or `10:40`. Seconds are kept where minutes are not enough to tell them apart. */
export function shortTimes(times: readonly string[]): string[] {
  const shared = (length: number) => new Set(times.map((time) => time.slice(0, length))).size === 1;
  const apart = (length: number) => new Set(times.map((time) => time.slice(0, length))).size === new Set(times).size;
  const end = [16, 19].find(apart);
  return times.map((time) => (!/^\d{4}-\d{2}/.test(time) ? time : time.length > 10 && shared(10) ? time.slice(11, end) : time.length > 10 && end !== 16 ? `${time.slice(11, end)} on ${writeTime(time.slice(0, 10), times)}` : time.length === 7 && shared(4) ? writeTime(time).slice(0, 3) : writeTime(time, times)));
}

/** Words that go from least to most, or from first to last. */
const SCALES = [
  ['very low', 'low', 'medium', 'high', 'very high', 'urgent', 'critical'], ['info', 'minor', 'warning', 'major', 'error', 'critical'], ['small', 'medium', 'large', 'extra large'], ['xs', 's', 'm', 'l', 'xl', 'xxl'],
  ['never', 'rarely', 'sometimes', 'often', 'always'], ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'], ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'], ...[MONTHS, MONTH_NAMES].map((months) => months.map((month) => month.toLowerCase())),
];
/** A range by its first number. One with no start, such as `Under 18`, comes before the range from 18, and `Over 65` after the one from 65. */
const RANGE = /^(under|below|less than|up to|<=?|≤)?(over|above|more than|>=?|≥)?\s*(\d+(?:\.\d+)?)/i;
const startOf = (name: string) => { const [, under, over, from] = RANGE.exec(name.trim()) ?? []; return Number(from) + (under ? -0.5 : over ? 0.5 : 0); };
/** Names in the order they have of their own, such as `Low`, `Medium` and `High`, or `18–24` and `25–34`. Nothing when they have none. */
export function inSteps(names: readonly string[]): string[] | undefined {
  const scale = SCALES.find((words) => names.every((name) => words.includes(name.trim().toLowerCase())));
  const place = (name: string) => (scale ? scale.indexOf(name.trim().toLowerCase()) : startOf(name));
  const places = names.map(place);
  return names.length > 1 && !places.some(Number.isNaN) && new Set(places).size === names.length ? [...names].sort((a, b) => place(a) - place(b)) : undefined;
}
