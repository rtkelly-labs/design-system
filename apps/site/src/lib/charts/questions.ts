/**
 * What to ask about some rows. A question picks the columns that answer it, so a file with a time, a route and a
 * duration can be asked whether it is getting slower, which route is slowest and how slow it usually is, each from its
 * own part of the same rows. Where several rows fall on one point, `choices` says which number can stand for them.
 *
 * What the columns are about is told from their names, because people ask different things of different data. A
 * duration is skewed, so its average hides the slow ones. Sales add up, and a duration does not.
 */
import { DAY } from '../../constants/time.ts';
import { mean, median, quantile, sum } from './maths.ts';
import { describe, fewestFirst, given, LINK, moment, type Kinds, type Reading } from './read.ts';
import type { Facts, Row, Says, Shape } from './tree.ts';
import { plain, plainAll, unitOf } from './words.ts';

export type How = 'spread' | 'middle' | 'average' | 'p95' | 'p99' | 'highest' | 'total';
export type Every = 'given' | 'minute' | 'five minutes' | 'hour' | 'day' | 'week' | 'month' | 'year';

interface Words { change: string; rank: (name: string) => string; usual: string; when: string }
/** What a column of numbers is about, and what people ask of it. */
export interface Subject { id: string; /** Columns like this, for a person to read. */ like: string; /** Found in the column's name, written in lower case with spaces. */ names: RegExp; /** What can stand for several readings, the usual first. */ how: readonly How[]; words?: Partial<Words>; /** Each row is one thing that happened, so they can be counted. */ each?: boolean; /** Ready to be drawn with a limit. */ limit?: boolean }

export const SUBJECTS: readonly Subject[] = [
  {
    id: 'a percentile', like: 'p95, median', names: /\b(p\d{2,3}|percentile|median)\b/, how: ['highest'],
    words: { change: 'Is it getting slower?', rank: (name) => `Which ${name} is slowest?` },
  },
  {
    id: 'time to finish work', like: 'lead time, cycle time, days', names: /\b(lead time|cycle time|age|time to \w+|mttr|days?|hours?)\b/, how: ['middle', 'spread', 'p95', 'average'], each: true,
    words: { change: 'Is work finished any faster?', rank: (name) => `Which ${name} takes longest?`, usual: 'How long does most work take?', when: 'When did work take long?' },
  },
  {
    id: 'speed', like: 'duration, latency, ms, seconds', names: /\b(latency|duration|elapsed|response time|took|runtime|ms|millis\w*|seconds?|secs?|ttfb|lcp)\b/, how: ['spread', 'p95', 'middle', 'p99', 'average'], each: true, limit: true,
    words: { change: 'Is it getting slower?', rank: (name) => `Which ${name} is slowest?`, usual: 'How slow is it usually, and at worst?', when: 'When was it slow?' },
  },
  {
    id: 'how full something is', like: 'CPU, memory, disk, load', names: /\b(cpu|memory|mem|disk|heap|util\w*|usage|saturation|load|capacity|used)\b/, how: ['highest', 'p95', 'average', 'middle'], limit: true,
    words: { change: 'Is it running out of room?', rank: (name) => `Which ${name} is busiest?`, usual: 'How full is it usually?', when: 'When was it full?' },
  },
  { id: 'a score', like: 'rating, approval, price, %', names: /\b(score|rating|stars|nps|approval|satisfaction|percent|pct|rate|share|price|salary|temperature|speed|weight)\b|%/, how: ['average', 'middle', 'highest'] },
  { id: 'things that add up', like: 'requests, errors, sales, cost', names: /\b(errors?|failures?|exceptions?|crashes|bugs|defects|alerts|requests?|hits|visits?|views|sessions|calls|orders?|signups?|users|count|tickets|commits|deploy\w*|revenue|sales|cost|spend|amount|budget|profit|income|bytes|units|quantity|lines|commits|words|items)\b/, how: ['total', 'average', 'middle', 'highest'] },
  { id: 'a number', like: 'anything else', names: /(?:)/, how: ['middle', 'average', 'total', 'highest'] },
];
/** `responseTime_ms` as `response time ms`. */
const spaced = (name: string) => name.replace(/([a-z\d])([A-Z])/g, '$1 $2').replace(/[_\-./()]+/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase();
export const subjectOf = (column: string): Subject => SUBJECTS.find((subject) => subject.names.test(spaced(column)))!;
/** A column's name inside a sentence: `Lead time` as `lead time`, and `CPU` as it is. */
const lower = (text: string) => text.replace(/^[A-Z](?=[a-z ])/, (letter) => letter.toLowerCase());
export const inside = (name: string) => lower(plain(name));
/** Two of them in one sentence, which are never the same words. */
const insideAll = (...names: readonly string[]) => plainAll(names).map(lower);

/** The column that says how each one ended, and which of its values are failures. */
export interface Outcome { column: string; failed: ReadonlySet<string>; about: string }
const FAILED = /^(fail(ed|ure|ing)?|error(ed)?|timed? ?out|crash(ed)?|rolled[ -]?back|rollback|broken|red|rejected)$/i;
function outcomeOf(rows: readonly Row[], kinds: Kinds): Outcome | undefined {
  for (const column of Object.keys(kinds).filter((name) => kinds[name] === 'name')) {
    const values = [...new Set(given(rows, column).map(String))];
    const codes = /status|code/i.test(column) && values.every((value) => /^[1-5]\d\d$/.test(value));
    const failed = values.filter((value) => (codes ? Number(value) >= 500 : FAILED.test(value)));
    if (values.length >= 2 && failed.length > 0 && failed.length < values.length) return { column, failed: new Set(failed), about: codes ? 'A status of 500 or above counts as failed.' : `“${failed.join('” or “')}” counts as failed.` };
  }
  return undefined;
}

/** What the questions are about, where a file has more than one of each. */
export interface Focus { number?: string; name?: string }
export interface Columns { time?: string; numbers: readonly string[]; names: readonly string[]; outcome?: Outcome; focus: Focus }
/** A column of steps that people may take. */
const STEPS = /\b(steps?|stages?|funnel)\b/;
/** Each step has its own of these, and not a part of the one before. */
const OWN = /\b(cost|spend|amount|budget|price|bytes|errors?|failures?)\b/;
const LIKELY = /\b(route|path|endpoint|service|host|test|team|product|region|category|type|page|country|city)\b/;

export function columnsOf({ rows, kinds }: Reading, wanted: Focus = {}): Columns {
  const of = (...kind: string[]) => Object.keys(kinds).filter((name) => kind.includes(kinds[name]!));
  const outcome = outcomeOf(rows, kinds);
  const distinct = (name: string) => new Set(given(rows, name)).size;
  const names = of('name', 'place').filter((name) => name !== outcome?.column).map((name) => ({ name, distinct: distinct(name) })).filter((column) => column.distinct > 1 || rows.length === 1)
    .sort((a, b) => Number(LIKELY.test(spaced(b.name))) - Number(LIKELY.test(spaced(a.name)))).map((column) => column.name);
  const numbers = of('number');
  const pick = (all: readonly string[], one: string | undefined) => (one !== undefined && all.includes(one) ? one : all[0]);
  return { time: of('time')[0], numbers, names, outcome, focus: { number: pick(numbers, wanted.number), name: pick(names, wanted.name) } };
}

export interface Question {
  id: string;
  ask: string;
  says: Says;
  /** The columns that say which point, line or bar a row belongs to. */
  keys: readonly string[];
  /** What is measured: columns of numbers, how many rows there are, or the share of them that failed. */
  of: readonly string[] | 'rows' | 'failed';
  /** Every reading is drawn, so nothing has to stand for several. */
  raw?: boolean;
  /** Something to know about how it is answered. */
  note?: string;
}

/** What can be asked of these rows, what people usually ask of such data first. One that no row has every column for is not asked. */
export const questions = (reading: Reading, columns: Columns): Question[] => possible(reading, columns).filter((question) => complete(reading, question).some((row) => question.of !== 'failed' || (row[columns.outcome!.column] ?? '') !== ''));
function possible(reading: Reading, columns: Columns): Question[] {
  const { rows, kinds } = reading;
  const { time, names, outcome, focus: { name, number } } = columns;
  const distinct = (column: string) => new Set(given(rows, column)).size;
  const second = columns.numbers.find((other) => other !== number);
  const ends = names.filter((one) => LINK.test(one));
  const numbers = number ? [number] : [];
  const values = number ? given(rows, number).map(Number) : [];
  if (rows.length === 0) return [];

  if (ends.length === 2) {
    const [from, to] = [...ends].sort((a, b) => Number(/^(to|target|callee)$/i.test(a)) - Number(/^(to|target|callee)$/i.test(b))) as [string, string];
    return [{ id: 'flow', ask: 'What goes where?', says: 'flow', keys: [from, to], of: number ? numbers : 'rows' }, { id: 'rank', ask: 'Which one sends the most?', says: 'ranking', keys: [from], of: number ? numbers : 'rows' }];
  }
  if (rows.length === 1) return number ? [...(second ? [{ id: 'gap', ask: `How far is ${insideAll(number, second).join(' from ')}?`, says: 'deviation' as const, keys: [], of: [number, second], raw: true }] : []), { id: 'figure', ask: `What is ${inside(number)}?`, says: 'magnitude', keys: [], of: second ? [number, second] : numbers, raw: true }] : [];

  const subject = number ? subjectOf(number) : undefined;
  const words = subject?.words;
  const what = number ? inside(number) : '';
  const negative = values.some((value) => value < 0);
  const adds = subject?.how[0] === 'total' && !negative && values.some((value) => value > 0);
  const moments = time ? distinct(time) : 0;
  const keyed = (keys: readonly string[]) => new Set(rows.map((row) => JSON.stringify(keys.map((key) => row[key])))).size;
  const several = (keys: readonly string[]) => keyed(keys) < rows.length;
  /** A few names with enough readings each to say how they spread. */
  const varies = (column: string) => distinct(column) >= 2 && distinct(column) <= 12 && rows.length / distinct(column) >= 10;
  const middle = (column: string) => Math.abs(median(given(rows, column).map(Number)));
  /** Columns that can share one scale: of the same kind, and of about the same size. */
  const alike = (one: string, other: string) => subjectOf(one).id === subjectOf(other).id && unitOf(one) === unitOf(other) && Math.max(middle(one), middle(other)) <= Math.min(middle(one), middle(other)) * 4;
  const measures = columns.numbers.length >= 3 && rows.length >= 10 && { id: 'measures', ask: `Which of the ${columns.numbers.length > 12 ? 'first 12' : columns.numbers.length} numbers go together?`, says: 'correlation' as const, keys: !time && name !== undefined && !several([name]) ? [name] : [], of: [number!, ...columns.numbers.filter((other) => other !== number)].slice(0, 12), raw: true };
  const list: (Question | false | undefined)[] = [];

  if (time) {
    /** A log has a row for each thing that happened. */
    const log = !number || outcome !== undefined || (subject!.each === true && rows.length >= 20);
    const spanned = everies(given(rows, time).map(String)).length > 0;
    /** Columns that can share one scale. */
    const alike = number ? columns.numbers.filter((other) => subjectOf(other).id === subject!.id && unitOf(other) === unitOf(number)) : [];
    const together = alike.length > 1 && !name && !several([time]);
    list.push(
      !number && rows.length <= 60 && !(outcome && spanned && rows.length > 12) && { id: 'events', ask: 'What happened, and when?', says: 'change', keys: [time, ...(names.length ? names.slice(0, 1) : outcome ? [outcome.column] : [])], of: [], raw: true },
      number !== undefined && moments >= 2 && { id: 'change', ask: together ? 'How do they change?' : (words?.change ?? `What is happening to ${what}?`), says: 'change', keys: [time], of: together ? alike : numbers },
      number !== undefined && moments >= 2 && name !== undefined && distinct(name) <= 12 && { id: 'lines', ask: `How does each ${inside(name)} compare over time?`, says: 'change', keys: [time, name], of: numbers },
      number !== undefined && name !== undefined && { id: 'rank', ask: words?.rank?.(inside(name)) ?? `Which ${inside(name)} has the ${adds ? 'most' : 'highest'} ${what}?`, says: 'ranking', keys: [name], of: numbers },
      number !== undefined && rows.length >= 30 ? { id: 'usual', ask: words?.usual ?? 'What is usual, and what is rare?', says: 'distribution', keys: [], of: numbers, raw: true } : false,
      number !== undefined && name !== undefined && varies(name) && { id: 'spreads', ask: `How does each ${inside(name)} vary?`, says: 'distribution', keys: [name], of: numbers, raw: true },
      number !== undefined && rows.length >= 200 && moments >= 10 && (several([time]) || subject?.each) && { id: 'when', ask: words?.when ?? `When was ${what} unusual?`, says: 'distribution', keys: [time], of: numbers, raw: true },
      outcome !== undefined && spanned && { id: 'failing', ask: 'Are more of them failing?', says: 'change', keys: [time], of: 'failed', note: outcome.about },
      outcome !== undefined && name !== undefined && { id: 'fails', ask: `Which ${inside(name)} fails most?`, says: 'ranking', keys: [name], of: 'failed', note: outcome.about },
      log && spanned && rows.length >= 12 && { id: 'busy', ask: number ? 'How busy is it?' : 'How often does it happen?', says: 'change', keys: [time], of: 'rows' },
      !number && name !== undefined && several([name]) && { id: 'count', ask: `Which ${inside(name)} is most common?`, says: 'ranking', keys: [name], of: 'rows' },
      adds && name !== undefined && distinct(name) <= 6 && moments >= 2 && { id: 'made', ask: 'What is the total made of?', says: 'part', keys: [time, name], of: numbers },
      number !== undefined && name !== undefined && distinct(name) >= 3 && distinct(name) <= 12 && moments >= 3 && (adds || subject!.id === 'a score') && { id: 'moved', ask: `Which ${inside(name)} overtook another?`, says: 'ranking', keys: [time, name], of: numbers },
      measures,
    );
  } else {
    const other = names.find((one) => one !== name && distinct(one) < rows.length);
    const pairs = name !== undefined && other !== undefined && distinct(name) < rows.length;
    const together = number !== undefined && second !== undefined && !(name !== undefined && several([name])) && { id: 'together', ask: `Do ${insideAll(number, second).join(' and ')} go together?`, says: 'correlation' as const, keys: name ? [name] : [], of: [number, second], raw: true };
    // How many got to each step, and not how long it took: a count for every one, that is never more than at the step before.
    const counted = (subject?.id === 'things that add up' || subject?.id === 'a number') && !OWN.test(spaced(number!)) && !negative && values.length === rows.length && values.every((value, i) => Number.isInteger(value) && (i === 0 || value <= values[i - 1]!));
    const drop = counted && rows.length > 2 && name !== undefined && STEPS.test(spaced(name)) && !several([name]) && { id: 'drop', ask: 'Where do most drop out?', says: 'flow' as const, keys: [name], of: numbers };
    // Each is a part of the one before, so there is no more to ask of them alone.
    if (drop && second === undefined) return [drop];
    list.push(
      drop,
      number !== undefined && second !== undefined && name !== undefined && !several([name]) && alike(number, second) && { id: 'apart', ask: `Which ${inside(name)} has the widest gap between ${insideAll(number, second).join(' and ')}?`, says: 'deviation', keys: [name], of: [number, second], raw: true },
      together,
      measures,
      number !== undefined && name !== undefined && negative && { id: 'zero', ask: `Which ${inside(name)} went up, and which went down?`, says: 'deviation', keys: [name], of: numbers },
      number !== undefined && name !== undefined && { id: 'rank', ask: words?.rank?.(inside(name)) ?? `Which ${inside(name)} has the ${adds ? 'most' : 'highest'} ${what}?`, says: 'ranking', keys: [name], of: numbers },
      outcome !== undefined && name !== undefined && several([name]) && { id: 'fails', ask: `Which ${inside(name)} fails most?`, says: 'ranking', keys: [name], of: 'failed', note: outcome.about },
      number !== undefined && pairs && distinct(other) >= 2 && { id: 'pairs', ask: `How does it differ by ${inside(name)} and ${inside(other)}?`, says: 'magnitude', keys: [name, other], of: numbers },
      adds && pairs && distinct(other) >= 2 && Math.min(distinct(name), distinct(other)) <= 4 && { id: 'parts', ask: `What makes up each ${inside(name)}’s ${what}?`, says: 'part', keys: [name, other], of: numbers },
      adds && name !== undefined && { id: 'share', ask: `What share does each ${inside(name)} have?`, says: 'part', keys: [name], of: numbers },
      number !== undefined && rows.length >= 20 && { id: 'usual', ask: words?.usual ?? 'What is usual, and what is rare?', says: 'distribution', keys: [], of: numbers, raw: true },
      number !== undefined && name !== undefined && varies(name) && { id: 'spreads', ask: `How does each ${inside(name)} vary?`, says: 'distribution', keys: [name], of: numbers, raw: true },
      number !== undefined && name !== undefined && !negative && !several([name]) && { id: 'average', ask: `Which ${inside(name)} is above average?`, says: 'deviation', keys: [name], of: numbers },
      !number && name !== undefined && several([name]) && { id: 'count', ask: `How many are there of each ${inside(name)}?`, says: 'ranking', keys: [name], of: 'rows' },
      !number && name !== undefined && several([name]) && { id: 'countshare', ask: `What share does each ${inside(name)} have?`, says: 'part', keys: [name], of: 'rows' },
      number !== undefined && name !== undefined && kinds[name] === 'place' && { id: 'where', ask: 'Where is it?', says: 'spatial', keys: [name], of: numbers },
      number !== undefined && name === undefined && rows.length < 20 && { id: 'few', ask: 'What are they?', says: 'distribution', keys: [], of: numbers, raw: true },
    );
  }
  const found = list.filter((one): one is Question => Boolean(one));
  // Below zero is why those numbers are there.
  return negative ? found.sort((a, b) => Number(b.id === 'zero') - Number(a.id === 'zero')) : found;
}

/** The shortest there are, so that January to March is three months and 2017 to 2019 is three years. */
const [MONTH, YEAR] = [28 * DAY, 365 * DAY];
const SIZES: readonly (readonly [Every, number])[] = [['minute', 60_000], ['five minutes', 300_000], ['hour', 3_600_000], ['day', DAY], ['week', 604_800_000], ['month', MONTH], ['year', YEAR]];
/** The steps that give between 3 and 200 points, for moments written as finely as these. */
export function everies(times: readonly string[]): Every[] {
  const at = times.map(moment).filter(Number.isFinite);
  if (at.length === 0) return [];
  const [from, to] = [at.reduce((a, b) => Math.min(a, b)), at.reduce((a, b) => Math.max(a, b))];
  const finest = times.some((time) => time.includes(':')) ? 0 : times.some((time) => /^\d{4}-\d{2}-\d{2}/.test(time)) ? DAY : times.every((time) => /^\d{4}$/.test(time)) ? YEAR : MONTH;
  return SIZES.filter(([, size]) => size >= finest && (to - from) / size >= 2 && (to - from) / size <= 200).map(([name]) => name);
}
/** The start of the step a moment is in, written as a file would. Weeks start on a Monday. */
export function startOf(time: string, every: Every): string {
  if (every === 'given') return time;
  const at = moment(time);
  if (every === 'month' || every === 'year') return new Date(at).toISOString().slice(0, every === 'year' ? 4 : 7);
  const size = SIZES.find(([name]) => name === every)![1];
  // The first of January 1970 was a Thursday.
  const shift = every === 'week' ? 3 * DAY : 0;
  const start = new Date(Math.floor((at + shift) / size) * size - shift).toISOString();
  // A file with only times of day has no day to speak of.
  return size >= DAY ? start.slice(0, 10) : start.slice(time.length === 5 ? 11 : 0, 16);
}
function next(start: string, every: Every): string {
  if (every === 'month') { const at = new Date(moment(start)); return new Date(Date.UTC(at.getUTCFullYear(), at.getUTCMonth() + 1)).toISOString().slice(0, 7); }
  const later = new Date(moment(start) + SIZES.find(([name]) => name === every)![1] * 1.5).toISOString();
  return startOf(start.length === 5 ? later.slice(11, 16) : later, every);
}

const WORK: Record<Exclude<How, 'spread'>, (values: readonly number[]) => number> = {
  middle: median, average: mean, total: sum,
  p95: (values) => quantile(values, 0.95), p99: (values) => quantile(values, 0.99), highest: (values) => values.reduce((most, value) => Math.max(most, value), -Infinity),
};
/** To twelve figures, so that a sum is not `0.30000000000000004`. */
const tidy = (value: number) => Number(value.toPrecision(12));

export interface Choice { how: How; name: string; why: string; /** Worked out from every reading. */ value?: number; /** A reason to be careful with these rows. */ careful?: string }
/** What has to be settled before a question can be drawn: nothing when each point has one reading. */
export interface Detail { how: readonly Choice[]; every: readonly Every[]; usual: { how: How; every: Every }; /** What each number stands for. */ each: string; /** Readings in a usual one. */ size: number }

/** `wanted` is how often a person asked for a point, which decides how many readings each has. */
export function detail(reading: Reading, question: Question, wanted?: Every): Detail {
  const time = question.keys.find((key) => reading.kinds[key] === 'time');
  const name = question.keys.find((key) => key !== time);
  const numbers = typeof question.of === 'string' ? [] : question.of;
  const rows = complete(reading, question);
  const times = time ? rows.map((row) => String(row[time])) : [];
  const moments = new Set(times).size;
  const grouped = time !== undefined && !question.raw;
  const sizeAt = (every: Every) => { const counts = new Map<string, number>(); for (const row of rows) { const key = JSON.stringify(question.keys.map((one) => (one === time ? startOf(String(row[one]), every) : row[one]))); counts.set(key, (counts.get(key) ?? 0) + 1); } return [...counts.values()]; };
  const steps = grouped ? everies(times) : [];
  const counting = typeof question.of === 'string';
  /** The most moments that are drawn as they are, and that are aimed for. Who is ahead is lost in more than a few. */
  const [given, aim] = question.says === 'ranking' ? [24, 24] : [200, 60];
  const asGiven = !grouped || (!counting && moments <= (Math.max(...sizeAt('given'), 0) > 1 ? aim : given)) || steps.length === 0;
  const points = (every: Every) => new Set(times.map((value) => startOf(value, every))).size;
  const usual: Every = asGiven ? 'given' : (steps.find((step) => points(step) <= aim && rows.length / points(step) >= 3) ?? steps.at(-1)!);
  const some = grouped && (!asGiven || Math.max(...sizeAt('given'), 0) > 1) ? [...(asGiven ? ['given' as const] : []), ...steps] : [];
  const every = wanted && some.includes(wanted) ? wanted : usual;
  const sizes = sizeAt(every);
  const size = median(sizes);
  const each = name !== undefined && !time ? inside(name) : every === 'given' ? 'moment' : every;
  if (question.raw || counting || Math.max(...sizes, 0) <= 1) return { how: [], every: question.raw ? [] : some, usual: { how: counting ? 'total' : 'middle', every }, each, size };

  const values = rows.map((row) => Number(row[numbers[0]!]));
  const subject = subjectOf(numbers[0]!);
  const worked = (how: Exclude<How, 'spread'>) => tidy(WORK[how](values));
  const few = (share: number) => (size < 10 / (1 - share) ? `A usual ${each} here has ${Math.round(size)}, so it will jump about.` : undefined);
  const skewed = values.every((value) => value >= 0) && worked('average') > worked('middle') * 1.25;
  const all: Record<How, Omit<Choice, 'how'> | false> = {
    spread: grouped && name === undefined && numbers.length === 1 && size >= 20 && { name: size >= 100 ? 'The middle, the 95th and the 99th percentile' : 'The middle and the 95th percentile', why: `${size >= 100 ? 'Three' : 'Two'} lines: what most people get, and what the unlucky few get`, careful: few(size >= 100 ? 0.99 : 0.95) },
    middle: { name: 'The middle one', why: 'Half are above it and half below. Also called the median, or p50', value: worked('middle') },
    p95: size >= 20 && { name: 'The 95th percentile', why: 'One in twenty is above it', value: worked('p95'), careful: few(0.95) },
    p99: size >= 100 && { name: 'The 99th percentile', why: 'One in a hundred is above it', value: worked('p99'), careful: few(0.99) },
    average: { name: 'The average', why: 'Every reading counts', value: worked('average'), careful: skewed ? 'A few very high ones pull this up.' : undefined },
    highest: { name: 'The highest', why: subject.id === 'a percentile' ? 'These are percentiles already, and an average of percentiles means nothing' : 'The worst or best there was', value: worked('highest') },
    total: { name: 'The total', why: 'Adds them up', value: worked('total') },
  };
  const how = subject.how.flatMap((one) => (all[one] ? [{ how: one, ...all[one] }] : []));
  return { how, every: some, usual: { how: how[0]!.how, every }, each, size };
}

/** The rows with everything the question needs. */
const complete = ({ rows }: Reading, { keys, of }: Question) => rows.filter((row) => [...keys, ...(typeof of === 'string' ? [] : of)].every((name) => row[name] !== null && row[name] !== undefined));

/** How a question's rows are laid out, which is the first step into the tree. */
function shapeOf({ says, keys, of, raw }: Question, kinds: Kinds): Shape {
  const time = keys.some((key) => kinds[key] === 'time');
  if (says === 'flow') return keys.length === 2 ? 'links' : 'names';
  if (says === 'spatial') return 'places';
  if (time) return !raw ? 'time' : says === 'change' ? 'events' : 'readings';
  if (says === 'correlation' && of.length > 2) return 'measures';
  if (says === 'deviation' && raw && keys.length === 1) return 'pairs';
  if (says === 'magnitude' || (says === 'deviation' && raw)) return keys.length === 2 ? 'grid' : 'figure';
  if (keys.length === 0) return 'numbers';
  if (keys.length === 2) return 'grid';
  return raw && says === 'distribution' ? 'repeats' : 'names';
}

/** What is counted gets a column of its own, also where the file has one with that name. */
const own = (name: string, keys: readonly string[]): string => (keys.includes(name) ? own(`${name} (2)`, keys) : name);

export interface Arranged { rows: readonly Row[]; kinds: Kinds; facts: Facts; unit?: string; /** The first and last steps may hold less than a whole one. */ partial: boolean }
/** The rows a chart draws: the question's columns, with one number standing for each point. */
export function arrange(reading: Reading, question: Question, outcome: Outcome | undefined, { how, every }: { how: How; every: Every }): Arranged {
  const time = question.keys.find((key) => reading.kinds[key] === 'time');
  const numbers = typeof question.of === 'string' ? [] : question.of;
  const unit = question.of === 'failed' ? '%' : numbers[0] ? unitOf(numbers[0]) : undefined;
  // A row that does not say how it ended has neither failed nor gone well.
  const source = complete(reading, question).filter((row) => question.of !== 'failed' || (outcome !== undefined && (row[outcome.column] ?? '') !== ''));
  const finish = (rows: readonly Row[], kinds: Kinds, partial = false): Arranged => ({ rows, kinds, facts: describe(rows, kinds, shapeOf(question, reading.kinds)), unit, partial });
  const keyKinds = Object.fromEntries(question.keys.map((key) => [key, reading.kinds[key]!]));
  if (question.raw) return finish(source.map((row) => Object.fromEntries([...question.keys, ...numbers].map((name) => [name, row[name]!]))), { ...keyKinds, ...Object.fromEntries(numbers.map((name) => [name, 'number' as const])) });

  const groups = new Map<string, Row[]>();
  for (const row of source) {
    const key = JSON.stringify(question.keys.map((name) => (name === time ? startOf(String(row[name]), every) : row[name])));
    const group = groups.get(key);
    if (group) group.push(row); else groups.set(key, [row]);
  }
  const keysOf = (key: string) => Object.fromEntries((JSON.parse(key) as (string | number)[]).map((value, i) => [question.keys[i]!, value]));
  const partial = time !== undefined && every !== 'given';
  if (question.of === 'rows') {
    // A day on which nothing happened has no rows, and is none and not missing.
    if (partial && question.keys.length === 1) {
      const starts = [...groups.keys()].map((key) => (JSON.parse(key) as string[])[0]!).sort();
      for (let at = starts[0]; at !== undefined && at < starts.at(-1)!; at = next(at, every)) if (!groups.has(JSON.stringify([at]))) groups.set(JSON.stringify([at]), []);
    }
    const many = own('How many', question.keys);
    return finish([...groups].map(([key, rows]) => ({ ...keysOf(key), [many]: rows.length })), { ...keyKinds, [many]: 'number' }, partial);
  }
  if (question.of === 'failed') {
    const failed = (row: Row) => outcome?.failed.has(String(row[outcome.column])) === true;
    const share = own('Failed', question.keys);
    return finish([...groups].map(([key, rows]) => ({ ...keysOf(key), [share]: tidy((rows.filter(failed).length / rows.length) * 100) })), { ...keyKinds, [share]: 'number' });
  }
  if (how === 'spread') {
    const parts = median([...groups.values()].map((rows) => rows.length)) >= 100 ? [50, 95, 99] : [50, 95];
    const named = (part: number) => own(`p${part}`, question.keys);
    return finish([...groups].map(([key, rows]) => ({ ...keysOf(key), ...Object.fromEntries(parts.map((part) => [named(part), tidy(quantile(rows.map((row) => Number(row[numbers[0]!])), part / 100))])) })), { ...keyKinds, ...Object.fromEntries(parts.map((part) => [named(part), 'number' as const])) });
  }
  return finish([...groups].map(([key, rows]) => ({ ...keysOf(key), ...Object.fromEntries(numbers.map((name) => [name, tidy(WORK[how](rows.map((row) => Number(row[name]))))])) })), { ...keyKinds, ...Object.fromEntries(numbers.map((name) => [name, 'number' as const])) }, partial && how === 'total');
}

const STANDS: Record<How, string> = { spread: 'Percentiles of', middle: 'Middle', average: 'Average', p95: '95th percentile of', p99: '99th percentile of', highest: 'Highest', total: 'Total' };
/** `a, b and c`. */
const inWords = (names: readonly string[]) => names.join(', ').replace(/, ([^,]*)$/, ' and $1');
/** What stands for each point, such as `95th percentile of duration`. */
const stands = (question: Question, how: How, choices: Detail['how']) => question.of === 'rows' ? 'How many' : question.of === 'failed' ? 'Share that failed' : question.of.length === 0 ? 'What happened' : choices.length > 0 ? `${STANDS[how]} ${inside(question.of[0]!)}` : inWords(question.of.map(inside));
/** What a chart measures, in words: `95th percentile of duration, each hour`. It is the chart's name for somebody who cannot see it. */
export function measured(question: Question, { how, every }: { how: How; every: Every }, choices: Detail['how']): string {
  const what = stands(question, how, choices);
  const said = what.charAt(0).toUpperCase() + what.slice(1);
  return every !== 'given' ? `${said}, each ${every}` : question.keys.length > 0 && !question.raw && question.says !== 'flow' ? `${said}, by ${question.keys.map(inside).join(' and ')}` : said;
}

/** The first two of some names, and how many more there are. */
function listed(values: readonly unknown[]) {
  const all = [...new Set(values.map(String))];
  return all.length > 3 ? `${all.slice(0, 2).join(', ')} and ${all.length - 2} more` : inWords(all);
}

/**
 * What a chart would draw, with the names in it: `A bar for each route (/checkout, /search and 3 more), showing the
 * share that failed`. It is how two questions about the same rows differ.
 */
export function marks(question: Question, { facts, rows }: Arranged, { how, every }: { how: How; every: Every }, choices: Detail['how'], chart: string): string {
  const numbers = typeof question.of === 'string' ? [] : question.of.map(inside);
  const columns = (kind: string) => facts.fields.filter((field) => field.kind === kind).map((field) => field.name);
  const [time] = columns('time');
  const names = question.keys.filter((key) => key !== time);
  const each = (mark: string) => (names.length > 0 ? `${mark} for each ${names.map((name) => (LINK.test(name) ? 'one' : inside(name))).join(' and ')} (${listed(rows.map((row) => names.map((name) => row[name]).join(' ')))})` : `${mark} for each reading`);
  const said = stands(question, how, choices);
  const what = question.says === 'part' ? 'its part of the total' : facts.shape === 'names' && question.says === 'deviation' && facts.least >= 0 ? `how far ${said.charAt(0).toLowerCase()}${said.slice(1)} is from the average` : question.of === 'rows' ? 'how many there were' : question.of === 'failed' ? 'the share that failed' : choices.length > 0 ? `the ${said.charAt(0).toLowerCase()}${said.slice(1)}` : said;
  switch (facts.shape) {
    case 'figure': return question.says === 'deviation' ? 'One number beside another' : 'One number';
    case 'events': return 'A mark for each thing that happened, in order';
    case 'pairs': return chart === 'Table' ? `${each('A row')}, showing ${said}` : `${each('Two points')}, ${inWords(numbers)}, and a line between them`;
    case 'measures':
      if (chart.startsWith('Grid')) return `A square for each two of ${inWords(numbers)}, stronger where they go together`;
      return chart === 'Table' ? `${each('A row')}, showing ${said}` : `${each('A circle')}, placed by ${numbers[0]} and ${numbers[1]}, and larger where ${numbers[2]} is higher`;
    case 'readings': return `A square for each time and range of ${numbers[0]}, stronger where there were more`;
    case 'links': return `An arrow for each pair, such as ${names.map((name) => rows[0]![name]).join(' to ')}`;
    case 'repeats': return each(chart === 'Table' ? 'A row' : chart.startsWith('Box') ? 'A box, or dots where there are few,' : 'A histogram');
    case 'grid':
      if (chart.startsWith('Grid')) return `${each('A square')}, stronger where ${numbers[0]} is higher`;
      if (chart === 'Stacked bars') { const [part, bar] = fewestFirst(facts).map(inside); return `A bar for each ${bar}, made of a part for each ${part}`; }
      break;
    case 'time':
      if (chart === 'Lines of position') return `${each('A line')}, from place to place`;
      if (names.length > 0) return `${each(chart === 'Stacked areas' ? 'A band' : chart.startsWith('Table') ? 'A row' : 'A line')}, showing ${what}`;
      if (how === 'spread' && choices.length > 0) return `A line for each of ${listed(columns('number'))}, every ${every}`;
      return `A point ${every === 'given' ? `for each ${inside(time!)}` : `every ${every}`}, showing ${what}`;
  }
  if (chart === 'Table') return `${each('A row')}, showing ${what}`;
  if (chart.startsWith('Squares')) return `A point for each reading, and a square where there are many, placed by ${numbers.join(' and ')}`;
  if (chart === 'Points') return `A point for each ${names[0] ? inside(names[0]) : 'reading'}, placed by its ${numbers.join(' and its ')}`;
  if (facts.shape === 'numbers') return `A bar for each range of ${numbers[0]}, as tall as the number of readings in it`;
  return `${/ten|biggest/.test(chart) ? `A bar for each of the ten highest out of ${rows.length}` : each('A bar')}, showing ${what}`;
}
