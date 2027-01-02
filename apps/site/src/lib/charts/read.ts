import { usualRange } from '@umbound/design-system';
import { median } from './maths.ts';
import type { Facts, Field, Kind, Row, Shape } from './tree.ts';
import { DAY } from '../../constants/time.ts';

const TIME = /^\d{4}-\d{2}(-\d{2}([T ]\d{2}:\d{2}(:\d{2}([.,]\d+)?)?\s?(Z|UTC|GMT|[+-]\d{2}(:?\d{2})?)?)?)?$|^\d{2}:\d{2}$/;
/** Written like a moment, and one there is: not the 30th of February, which would be read as the 2nd of March. */
function isTime(value: unknown): boolean {
  const [, year, month, day] = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(value)) ?? [];
  return TIME.test(String(value)) && Number.isFinite(moment(value)) && (day === undefined || Number(day) <= new Date(Date.UTC(Number(year), Number(month), 0)).getUTCDate());
}
/** A time of day cannot be placed among dates. */
const ONLY_CLOCK = /^\d{2}:\d{2}$/;
const timesAmong = (values: readonly unknown[]) => { const dated = values.some((value) => isTime(value) && !ONLY_CLOCK.test(String(value))); return (value: unknown) => isTime(value) && !(dated && ONLY_CLOCK.test(String(value))); };
/** A number that is a moment: seconds or milliseconds since 1970. */
const CLOCK = /(^|[\s_-])(ts|time|timestamp|date|at|created|started|finished)$/i;
const epoch = (value: number) => (value > 1e9 && value < 4e9 ? value * 1000 : value > 1e12 && value < 4e12 ? value : undefined);
const PLACE = /^(country|city|region|place|postcode|lat|lng|lon)$/i;
const CODE = /(^|[\s_-])(id|code|sku|zip|phone)$/i;
export const LINK = /^(from|to|source|target|caller|callee)$/i;
/** Columns a person has named the kind of, or left out. */
export type Kinds = Readonly<Record<string, Kind | 'skip'>>;
export const given = (rows: readonly Row[], name: string) => rows.map((row) => row[name]).filter((value): value is string | number => value !== null && value !== undefined && value !== '');

const isNumber = (value: unknown) => String(value ?? '').trim() !== '' && Number.isFinite(Number(value));
/** A number that `cell` did not leave as it was written, as it does `007` and a long id. */
const isAmount = (value: unknown) => isNumber(value) && !(typeof value === 'string' && /^\s*-?(0\d|\d{16,}\s*$)/.test(value));

function kindOf(name: string, values: readonly (string | number | null | undefined)[]): Kind {
  const years = /^year$/i.test(name);
  const timely = timesAmong(values);
  if (values.length > 0 && values.every((value) => timely(value) || (years && /^[1-9]\d{3}$/.test(String(value))))) return 'time';
  if (PLACE.test(name)) return 'place';
  const numbers = values.length > 0 && !CODE.test(name) && values.every(isAmount);
  // `404` is a name for what happened, and not an amount.
  return numbers && !(/status/i.test(name) && values.every((value) => Number.isInteger(Number(value)) && Number(value) >= 100 && Number(value) < 600)) ? 'number' : 'name';
}

/**
 * What each column is. An id beside something better to group by, such as an order's number beside its date, would be a
 * line or a bar for every row, so it is left out.
 */
export function guess(rows: readonly Row[]): Kinds {
  const columns = Object.keys(rows[0] ?? {}).map((name) => { const values = given(rows, name); return { name, kind: kindOf(name, values), distinct: new Set(values).size }; });
  const links = columns.filter((column) => column.kind === 'name' && LINK.test(column.name)).length === 2;
  const others = (column: (typeof columns)[number]) => columns.some((other) => other !== column && (other.kind === 'time' || (other.kind === 'name' && other.distinct > 1 && other.distinct <= rows.length / 2)));
  const id = (column: (typeof columns)[number]) => !links && column.kind === 'name' && column.distinct > 5 && column.distinct > rows.length / 2 && columns.some((other) => other.kind === 'number') && others(column);
  return Object.fromEntries(columns.map((column) => [column.name, column.distinct === 0 || id(column) ? 'skip' : column.kind]));
}

/** Moments are read as UTC, so a chart is the same everywhere. `2026-10` is its first day, and `09:30` is on the first of January. */
export function moment(text: unknown): number {
  const value = String(text).replace(' ', 'T');
  if (ONLY_CLOCK.test(value)) return Date.parse(`2026-01-01T${value}Z`);
  if (/^\d{4}$/.test(value)) return Date.UTC(Number(value), 0);
  const [, clock, zone] = /^(.*T\d{2}:\d{2}(?::\d{2}(?:[.,]\d+)?)?)\s?(?:Z|UTC|GMT|([+-]\d{2}(?::?\d{2})?))?$/.exec(value) ?? [];
  return Date.parse(clock === undefined ? value : clock.replace(',', '.') + (zone ? `${zone.slice(0, 3)}:${zone.slice(3).replace(':', '') || '00'}` : 'Z'));
}

/** The two names of these rows, the one with fewer different values first. */
export const fewestFirst = ({ fields }: Facts) => fields.filter((field) => field.kind === 'name' || field.kind === 'place').slice(0, 2).sort((a, b) => a.distinct - b.distinct).map((field) => field.name) as [string, string];

/** After how long rows like these repeat: a day, or a week where each is a day. Only where a third of them have enough like them before. */
function cycleOf(rows: readonly Row[], time: string | undefined): number | undefined {
  const moments = time ? [...new Set(rows.map((row) => moment(row[time])))].filter(Number.isFinite).sort((a, b) => a - b) : [];
  if (moments.length < 2) return undefined;
  const step = median(moments.slice(1).map((at, i) => at - moments[i]!));
  return [DAY, 7 * DAY].find((every) => step < every && usualRange(moments.map((at) => [at, 1] as const), { every }).filter(([, low]) => low !== null).length * 3 >= moments.length);
}

/** Counts what there is in rows that are laid out as `shape`. Every row is an object with the same keys. */
export function describe(rows: readonly Row[], kinds: Kinds, shape: Shape): Facts {
  const fields = Object.entries(kinds).flatMap(([name, kind]): Field[] => (kind === 'skip' ? [] : [{ name, kind, distinct: new Set(given(rows, name)).size }]));
  const names = fields.filter((field) => field.kind === 'name' || field.kind === 'place');
  const time = fields.find((field) => field.kind === 'time');
  const numbers = fields.filter((field) => field.kind === 'number').length;
  return {
    rows: rows.length,
    fields,
    shape,
    names: shape === 'links' ? new Set(names.flatMap((field) => given(rows, field.name))).size : names[0]?.distinct ?? 0,
    groups: time ? Math.max(names[0]?.distinct ?? 1, numbers) : Math.min(...names.slice(0, 2).map((field) => field.distinct), Infinity),
    most: Math.max(...names.slice(0, 2).map((field) => field.distinct), 0),
    moments: time?.distinct ?? 0,
    days: time ? new Set(given(rows, time.name).map((at) => String(at).slice(0, 10))).size : 0,
    numbers,
    cycle: names.length === 0 && numbers === 1 ? cycleOf(rows, time?.name) : undefined,
    least: rows.reduce((least, row) => fields.reduce((low, field) => (field.kind === 'number' ? Math.min(low, Number(row[field.name])) : low), least), Infinity),
  };
}

const AMOUNT = /^[£$€]?\s?(-?(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?|-?\.\d+)\s?%?$/;
/** `1,200`, `£40` and `12%` are numbers. `007` is a name, and so is a long id. */
function cell(text: string): string | number | null {
  const value = text.trim();
  if (value === '' || /^(n\/?a|null|-)$/i.test(value)) return null;
  const amount = AMOUNT.exec(value)?.[1];
  return amount === undefined || /^0\d/.test(amount) || amount.length > 15 ? value : Number(amount.replaceAll(',', ''));
}

/** Rows from a file's text: JSON with a list of objects, or a table with commas, semicolons or tabs whose first line names the columns. */
export function parseRows(text: string): Row[] {
  const clean = text.replace(/^\uFEFF/, '').trim();
  if (clean.startsWith('[')) {
    const list = JSON.parse(clean) as unknown[];
    const items = list.filter((item): item is Record<string, unknown> => typeof item === 'object' && item !== null);
    // A key that is missing from some of them is still a column.
    const names = [...new Set(items.flatMap((item) => Object.keys(item)))];
    return items.map((item) => Object.fromEntries(names.map((name) => [name, typeof item[name] === 'number' ? item[name] : cell(String(item[name] ?? ''))])));
  }
  // A comma inside a quoted name is not what separates the names.
  const [head = ''] = clean.replace(/"(?:[^"]|"")*"/g, '').split('\n', 1);
  const mark = [',', ';', '\t'].reduce((best, next) => (head.split(next).length > head.split(best).length ? next : best));
  const lines: string[][] = [[]];
  let word = '';
  let quoted = false;
  for (let at = 0; at <= clean.length; at += 1) {
    const letter = clean[at];
    if (quoted && letter !== undefined) {
      if (letter !== '"') word += letter;
      else if (clean[at + 1] === '"') { word += '"'; at += 1; } else quoted = false;
    } else if (letter === '"' && word === '') quoted = true;
    else if (letter === mark || letter === '\n' || letter === undefined) {
      lines[lines.length - 1]!.push(word.trim());
      word = '';
      if (letter === '\n') lines.push([]);
    } else word += letter;
  }
  const [names = [], ...body] = lines.filter((line) => line.some((value) => value !== ''));
  // Two columns with one name are still two columns.
  const taken = new Set(names);
  const used = new Set<string>();
  const columns = names.map((given, at) => {
    const name = given || `Column ${at + 1}`;
    let own = name;
    for (let n = 2; used.has(own) || (own !== given && taken.has(own)); n += 1) own = `${name} (${n})`;
    used.add(own);
    return own;
  });
  return body.map((line) => Object.fromEntries(columns.map((name, at) => [name, cell(line[at] ?? '')])));
}

/** Something in a column that can be read two ways, and the ways. */
export interface Doubt { column: string; about: string; choices: readonly { label: string; answer: Answer }[] }
export type Answer = Kind | 'skip' | 'day-first' | 'month-first';
/** Rows with their columns understood. `left` is the columns not used. */
export interface Reading { rows: readonly Row[]; kinds: Kinds; doubts: readonly Doubt[]; left: readonly string[] }

const SLASHED = /^(\d{1,2})[/.](\d{1,2})[/.](\d{4})$/;
const SPELLED = /^(?:(\d{1,2})\s+)?[a-z]{3,9}\.?\s+\d{4}$/i;
const two = (value: string) => value.padStart(2, '0');
/** What a person said a column is. A column can be called `constructor`, which every object has. */
export const answerTo = (answers: Readonly<Record<string, Answer>>, name: string): Answer | undefined => (Object.hasOwn(answers, name) ? answers[name] : undefined);

type Cell = string | number;
/** The way that reads the most cells, the first of them where two read as many. Nothing when none reads any. */
function mostRead(ways: readonly Way[], values: readonly Cell[]): Way | undefined {
  const counted = ways.map((way) => ({ way, read: values.filter((value) => way.says(value) !== null).length })).filter((one) => one.read > 0);
  return counted.sort((a, b) => b.read - a.read)[0]?.way;
}

/** A way to write moments: which cells look like it, and what each says as a file would, such as `2026-02-13`. */
interface Way { looks: (value: Cell) => boolean; says: (value: Cell) => string | null; /** `01/02/2026` can be two days. */ unsure?: boolean }
function waysOf(name: string, values: readonly Cell[], answer: Answer | undefined): Way[] {
  const slashed = (day: number, month: number) => (value: Cell) => {
    const found = SLASHED.exec(String(value));
    const said = found && `${found[3]}-${two(found[month]!)}-${two(found[day]!)}`;
    return said && isTime(said) ? said : null;
  };
  const [dayFirst, monthFirst] = [slashed(1, 2), slashed(2, 1)];
  const more = values.filter((value) => dayFirst(value) !== null).length - values.filter((value) => monthFirst(value) !== null).length;

  const spelled = (value: Cell) => {
    const [, day] = SPELLED.exec(String(value)) ?? [];
    const at = new Date(`${day === undefined ? '1 ' : ''}${String(value)} UTC`);
    return Number.isNaN(at.getTime()) || (day !== undefined && at.getUTCDate() !== Number(day)) ? null : at.toISOString().slice(0, 10);
  };
  const whole = values.some((value) => /^\d/.test(String(value)));

  const timely = timesAmong(values);
  // Written one way, so that the order of the words is the order of the moments.
  const plainly = values.every((value) => !isTime(value) || !/[ ,Z+]|:\d{2}.*-|[A-Z]{3}$/.test(String(value)));
  const plain = (value: Cell) => new Date(moment(value)).toISOString().slice(0, /\d[T ]\d/.test(String(value)) ? 23 : String(value).length).replace(/\.000$/, '');

  const seconds = (value: Cell) => (isNumber(value) ? epoch(Number(value)) : undefined);
  return [
    { looks: (value) => SLASHED.test(String(value)), says: more < 0 || (more === 0 && answer === 'month-first') ? monthFirst : dayFirst, unsure: more === 0 },
    ...(answer === 'time' || CLOCK.test(name) ? [{ looks: (value: Cell) => seconds(value) !== undefined, says: (value: Cell) => { const at = seconds(value); return at === undefined ? null : new Date(at).toISOString().slice(0, 19); } }] : []),
    { looks: (value) => SPELLED.test(String(value)) && !Number.isNaN(Date.parse(`${String(value)} UTC`)), says: (value) => (SPELLED.test(String(value)) ? (spelled(value)?.slice(0, whole ? 10 : 7) ?? null) : null) },
    { looks: (value) => TIME.test(String(value)), says: (value) => (!timely(value) ? null : plainly ? String(value) : plain(value)) },
  ];
}

/**
 * Turns a file's rows into ones a chart can be picked for. What can be told from the whole column is: `13/02/2026` says
 * which way round the others are. What cannot is a doubt, with the likelier way already taken, and `answers` settles it.
 */
export function read(raw: readonly Row[], answers: Readonly<Record<string, Answer>> = {}): Reading {
  const doubts: Doubt[] = [];
  const fixes = new Map<string, (value: string | number | null) => string | number | null>();
  const forced = new Map<string, Kind | 'skip'>();
  for (const name of Object.keys(raw[0] ?? {})) {
    const answer = answerTo(answers, name);
    if (answer && answer !== 'day-first' && answer !== 'month-first') forced.set(name, answer);
    const values = given(raw, name);
    const asked = answer === 'time' || answer === 'day-first' || answer === 'month-first';
    const way = answer === undefined || asked ? mostRead(waysOf(name, values, answer).filter(({ looks }) => values.filter(looks).length >= (asked ? 1 : values.length * 0.8)), values) : undefined;
    if (way) {
      const odd = values.filter((value) => way.says(value) === null);
      const some = odd.length === 1 ? 'one cell says' : `${odd.length} cells say things like`;
      if (way.unsure) doubts.push({ column: name, about: `${String(values.find(way.looks))} could be read two ways.${odd.length > 0 ? ` ${some.charAt(0).toUpperCase()}${some.slice(1)} “${String(odd[0])}”, which is left out.` : ''}`, choices: [{ label: 'Day first', answer: 'day-first' }, { label: 'Month first', answer: 'month-first' }] });
      else if (odd.length > 0) doubts.push({ column: name, about: `Nearly all times, but ${some} “${String(odd[0])}”.`, choices: [{ label: 'Times, and leave those out', answer: 'time' }, { label: 'Names', answer: 'name' }] });
      fixes.set(name, (value) => (value === null ? null : way.says(value)));
      continue;
    }
    // A column with no time in it is what its cells say it is.
    if (answer === 'time' && !(/^year$/i.test(name) && kindOf(name, values) === 'time')) { forced.delete(name); doubts.push({ column: name, about: `Nothing in it can be read as a time, such as “${String(values[0] ?? '')}”.`, choices: [{ label: 'Leave it as I read it', answer: 'time' }, { label: 'Do not use it', answer: 'skip' }] }); }
    const words = values.filter((value) => !isNumber(value));
    let numeric = answer === 'number';
    // Among ids such as `007`, a word is one more id.
    if (words.length > 0 && words.length <= values.length * 0.2 && !CODE.test(name) && (numeric || values.every((value) => !isNumber(value) || isAmount(value)))) {
      doubts.push({ column: name, about: `Nearly all numbers, but ${words.length === 1 ? 'one cell says' : `${words.length} cells say things like`} “${String(words[0])}”.`, choices: [{ label: 'Numbers, and leave those out', answer: 'number' }, { label: 'Names', answer: 'name' }] });
      if (answer === undefined) numeric = true;
    }
    if (numeric) fixes.set(name, (value) => (isNumber(value) && value !== null ? Number(value) : null));
  }
  const tidy = raw.map((row) => Object.fromEntries(Object.entries(row).map(([name, value]) => [name, value === '' ? null : fixes.has(name) ? fixes.get(name)!(value) : value])));
  const kinds: Kinds = { ...guess(tidy), ...Object.fromEntries(forced) };
  const rows = tidy.map((row) => Object.fromEntries(Object.entries(row).map(([name, value]) => [name, kinds[name] === 'number' && value !== null ? Number(value) : value])));
  return { rows, kinds, doubts, left: Object.keys(kinds).filter((name) => kinds[name] === 'skip') };
}
