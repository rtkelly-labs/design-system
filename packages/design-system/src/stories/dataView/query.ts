/**
 * The query behind the box: typed text in, clauses out, and back again.
 *
 * Pure: no React, no clock (`now` is an argument) and no network. The rules know nothing about any
 * one table. Everything they recognise comes from the `Field`s they are given.
 */

import { sayTime } from '../smallCharts/measure';
import { DAY, MINUTE } from '../../constants/time';

export type Operator = 'is' | 'not' | 'has' | 'lacks' | 'gt' | 'gte' | 'lt' | 'lte' | 'in';

export interface Choice {
  value: string;
  label?: string;
  /** Other words people use for it: `broken` for `failed`. */
  words?: readonly string[];
}

export interface Unit {
  /** What is typed after the number, or before it: `m`, `$`. */
  text: string;
  /** What one of it is in the field's own unit. */
  factor: number;
  before?: boolean;
}

export interface Field {
  key: string;
  label: string;
  type: 'choice' | 'number' | 'date' | 'text';
  /** Other names for the field: `took` for `duration`. */
  words?: readonly string[];
  choices?: readonly Choice[];
  units?: readonly Unit[];
  /** Comparing words that can only mean this field: `slower` is `gt` on a duration. */
  compare?: Readonly<Record<string, 'gt' | 'lt'>>;
  /** Words that mean an order by this field: `slowest`. */
  order?: Readonly<Record<string, 'asc' | 'desc'>>;
  format?: (value: number) => string;
  /** Round steps for an axis, smallest first, when they are not tens: `5m` on a duration. */
  steps?: readonly number[];
}

/** One condition. Several values mean any of them. */
export interface Clause {
  field: string;
  op: Operator;
  values: readonly string[];
}

export interface Sort {
  field: string;
  dir: 'asc' | 'desc';
}

/** Every clause must hold. There is one level: no nested groups, and no OR between fields. */
export interface Query {
  clauses: readonly Clause[];
  sort?: Sort;
}

/** What one stretch of the typed text was read as. Nothing typed goes missing from this list. */
export type Part =
  | { kind: 'clause'; text: string; clause: Clause; corrected?: string }
  | { kind: 'sort'; text: string; sort: Sort }
  | { kind: 'text'; text: string; clause: Clause }
  | { kind: 'ignored'; text: string }
  /** `at` is where it starts and ends in what was typed. */
  | { kind: 'unclear'; text: string; options: readonly Clause[]; at: readonly [number, number] }
  | { kind: 'refused'; text: string; why: string };

/** The field a clause has when it searches every column. */
export const ANYWHERE = '*';

export const DATE_PRESETS: ReadonlyArray<{ value: string; label: string; words: readonly string[] }> = [
  { value: 'today', label: 'today', words: ['today'] },
  { value: 'yesterday', label: 'yesterday', words: ['yesterday'] },
  { value: 'last-24h', label: 'last 24 hours', words: ['last 24 hours', 'past day', 'last day'] },
  { value: 'last-7d', label: 'last 7 days', words: ['last 7 days', 'past 7 days', 'past week'] },
  { value: 'this-week', label: 'this week', words: ['this week'] },
  { value: 'last-week', label: 'last week', words: ['last week'] },
  { value: 'last-30d', label: 'last 30 days', words: ['last 30 days', 'past 30 days', 'past month'] },
  { value: 'this-month', label: 'this month', words: ['this month'] },
  { value: 'last-month', label: 'last month', words: ['last month'] },
];

const FILLER = new Set(
  'a all and any are by find for from get give i in is item items list me of on only please row rows run runs show that the to was were where which with'.split(' '),
);
/** Whether leaving these words out changes nothing, so there is no need to say so. */
export const isFiller = (text: string) => text.toLowerCase().split(' ').every((word) => word === 'or' || FILLER.has(word));
const NOT = new Set(['not', 'except', 'excluding', 'without', "isn't", 'no']);
const COMPARE: ReadonlyArray<[string, Operator]> = [
  ['more than', 'gt'], ['greater than', 'gt'], ['at least', 'gte'], ['over', 'gt'], ['above', 'gt'],
  ['less than', 'lt'], ['at most', 'lte'], ['under', 'lt'], ['below', 'lt'],
  ['>=', 'gte'], ['<=', 'lte'], ['>', 'gt'], ['<', 'lt'],
];
/** The same clause turned round: `not over 5` is `at most 5`. */
const OPPOSITE: Record<Operator, Operator> = { is: 'not', not: 'is', in: 'not', has: 'lacks', lacks: 'has', gt: 'lte', lte: 'gt', gte: 'lt', lt: 'gte' };
export const negate = (clause: Clause, date = false): Clause => ({ ...clause, op: date && clause.op === 'not' ? 'in' : OPPOSITE[clause.op] });
const SYMBOL: Partial<Record<Operator, string>> = { gt: '>', gte: '>=', lt: '<', lte: '<=' };

interface Word {
  text: string;
  low: string;
  quoted: boolean;
  /** Where it starts and ends in what was typed. */
  from: number;
  to: number;
}

function words(input: string): Word[] {
  const found = input.matchAll(/-?[\w.-]+(?::|>=|<=|>|<)(?:"[^"]*"|[^\s"]*)+|"[^"]*"|\S+/g);
  return [...found]
    .map(({ 0: raw, index: from }) => {
      const quoted = raw.length > 1 && raw.startsWith('"') && raw.endsWith('"');
      const text = quoted ? raw.slice(1, -1) : raw.replace(/[,;.?!]+$/, '');
      return { text, low: text.toLowerCase(), quoted, from, to: from + (quoted ? raw : text).length };
    })
    .filter((word) => word.text !== '');
}

/** One edit apart: a letter wrong, missing, extra, or two swapped. */
export function nearly(a: string, b: string): boolean {
  if (a === b || Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  if (a.length === b.length) {
    return a.slice(i + 1) === b.slice(i + 1)
      || (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2));
  }
  return a.length > b.length ? a.slice(i + 1) === b.slice(i) : a.slice(i) === b.slice(i + 1);
}

/** How many words, starting at `at`, spell `phrase`. Zero when they do not. */
function spells(list: readonly Word[], at: number, phrase: string): number {
  const parts = phrase.toLowerCase().split(' ');
  return parts.every((part, i) => list[at + i]?.low === part && !list[at + i]!.quoted) ? parts.length : 0;
}

/** The longest phrase of `options` found at `at`. */
function longest<T>(list: readonly Word[], at: number, options: Iterable<[string, T]>): { size: number; value: T } | null {
  let best: { size: number; value: T } | null = null;
  for (const [phrase, value] of options) {
    const size = spells(list, at, phrase);
    if (size > (best?.size ?? 0)) best = { size, value };
  }
  return best;
}

const fieldNames = (field: Field) => [field.key, field.label, ...(field.words ?? [])];
const choiceNames = (choice: Choice) => [choice.value, ...(choice.label ? [choice.label] : []), ...(choice.words ?? [])];

function findField(fields: readonly Field[], name: string): Field | undefined {
  const low = name.toLowerCase();
  return fields.find((field) => fieldNames(field).some((n) => n.toLowerCase() === low));
}

function choicePhrases(fields: readonly Field[]): Array<[string, { field: Field; choice: Choice }]> {
  return fields.flatMap((field) =>
    (field.choices ?? []).flatMap((choice) =>
      choiceNames(choice).map((name): [string, { field: Field; choice: Choice }] => [name, { field, choice }])));
}

/** `5m`, `$2`, `90` against a field's units. `sure` when a unit was given that only it has. */
function readNumber(field: Field, text: string, next: string | undefined): { value: number; size: number; sure: boolean } | null {
  const match = /^([^\d.-]*)(-?\d[\d,]*(?:\.\d+)?|\.\d+)([a-z%]*)$/i.exec(text);
  if (!match) return null;
  const amount = Number(match[2]!.replace(/,/g, ''));
  const [, before, , after] = match;
  const units = field.units ?? [];
  if (before) {
    const unit = units.find((u) => u.before && u.text === before);
    return unit && !after ? { value: amount * unit.factor, size: 1, sure: true } : null;
  }
  if (after) {
    const unit = units.find((u) => !u.before && u.text === after.toLowerCase());
    return unit ? { value: amount * unit.factor, size: 1, sure: true } : null;
  }
  const unit = units.find((u) => !u.before && u.text === next?.toLowerCase());
  if (unit) return { value: amount * unit.factor, size: 2, sure: true };
  return { value: amount * (units[0]?.factor ?? 1), size: 1, sure: false };
}

/** A month, a day, a minute, or an exact moment. */
const DATE = /^\d{4}-\d{2}(-\d{2}(T\d{2}:\d{2}(:\d{2}\.\d{3})?)?)?$/i;
function readDate(text: string): string | null {
  const low = text.toLowerCase();
  const preset = DATE_PRESETS.find((p) => p.value === low || p.words.includes(low));
  if (preset) return preset.value;
  if (!DATE.test(low) || (low.includes('t') && Number.isNaN(Date.parse(`${low.toUpperCase()}Z`)))) return null;
  return low.toUpperCase();
}

/** `status:failed,cancelled`, `-repo:docs`, `duration:>5m`, `duration>5m`. */
function readExact(fields: readonly Field[], text: string): Part | null {
  const match = /^(-?)([\w.-]+?)(:|>=|<=|>|<)(.*)$/.exec(text);
  if (!match) return null;
  const [, minus, name, sign, rest] = match as unknown as [string, string, string, string, string];
  const field = findField(fields, name);
  if (!field) {
    if (name.toLowerCase() !== 'sort') return null;
    const target = findField(fields, rest.replace(/^-/, ''));
    return target
      ? { kind: 'sort', text, sort: { field: target.key, dir: rest.startsWith('-') ? 'desc' : 'asc' } }
      : { kind: 'refused', text, why: `There is no field called ${rest.replace(/^-/, '') || '…'} to sort by.` };
  }
  let op: Operator = field.type === 'text' ? 'has' : field.type === 'date' ? 'in' : 'is';
  let raw = rest;
  const symbol = sign === ':' ? /^(>=|<=|>|<)/.exec(rest)?.[1] : sign;
  if (symbol) {
    op = COMPARE.find(([s]) => s === symbol)![1];
    if (sign === ':') raw = rest.slice(symbol.length);
  }
  if (minus) op = OPPOSITE[op];
  if (!raw) return { kind: 'refused', text, why: `Add a value after ${name}${sign}` };
  const values = (raw.match(/"[^"]*"|[^,]+/g) ?? []).map((v) => v.replace(/^"|"$/g, ''));
  if (field.type === 'number') {
    const read = values.map((v) => readNumber(field, v, undefined));
    if (read.some((v) => !v)) return { kind: 'refused', text, why: `${field.label} needs a number.` };
    return { kind: 'clause', text, clause: { field: field.key, op, values: read.map((v) => String(v!.value)) } };
  }
  if (symbol && field.type !== 'date') return { kind: 'refused', text, why: `${field.label} cannot be more or less than something.` };
  if (field.type === 'date') {
    const read = values.map((v) => readDate(v));
    if (read.some((v) => !v)) return { kind: 'refused', text, why: `${field.label} needs a date, such as 2026-12-01 or last-week.` };
    return { kind: 'clause', text, clause: { field: field.key, op, values: read as string[] } };
  }
  if (field.choices) {
    const read = values.map((v) => field.choices!.find((c) => choiceNames(c).some((n) => n.toLowerCase() === v.toLowerCase()))?.value);
    const missing = read.indexOf(undefined);
    if (missing >= 0) return { kind: 'refused', text, why: `${field.label} has no value ${values[missing]}.` };
    return { kind: 'clause', text, clause: { field: field.key, op, values: read as string[] } };
  }
  return { kind: 'clause', text, clause: { field: field.key, op, values } };
}

/** Reads typed text. It never throws, and every word is in one of the parts it returns. */
export function read(input: string, fields: readonly Field[]): Part[] {
  const list = words(input);
  const parts: Part[] = [];
  const choices = choicePhrases(fields);
  const dates = fields.filter((field) => field.type === 'date');
  const numbers = fields.filter((field) => field.type === 'number');
  const said = (from: number, size: number) => list.slice(from, from + size).map((w) => w.text).join(' ');
  let i = 0;
  let not = -1;
  let hint: { field: Field; at: number } | null = null;
  const start = () => (not >= 0 ? not : hint ? hint.at : i);
  const settle = () => { not = -1; hint = null; };
  const add = (size: number, part: (text: string, at: readonly [number, number]) => Part) => {
    const from = start();
    const to = Math.min(list.length, i + size);
    parts.push(part(said(from, to - from), [list[from]!.from, list[to - 1]!.to]));
    i += size;
    settle();
  };

  while (i < list.length) {
    const word = list[i]!;
    const text = (value: string, op: Operator = 'has'): Clause => ({ field: ANYWHERE, op, values: [value] });

    if (word.quoted) { add(1, (t) => ({ kind: 'text', text: t, clause: text(word.text, not >= 0 ? 'lacks' : 'has') })); continue; }

    const exact = readExact(fields, word.text);
    if (exact) {
      const turned = not >= 0 && exact.kind === 'clause' ? { ...exact, clause: negate(exact.clause, dates.some((f) => f.key === exact.clause.field)) } : exact;
      add(1, (t) => ({ ...turned, text: t }));
      continue;
    }

    if (NOT.has(word.low) && i + 1 < list.length) { if (not < 0) not = hint ? hint.at : i; i++; continue; }

    if (word.low === 'or' && parts.length > 0 && i + 1 < list.length) {
      const before = parts[parts.length - 1]!;
      const after = longest(list, i + 1, choices);
      const same = before.kind === 'clause' && after?.value.field.key === before.clause.field;
      if (before.kind === 'clause' && after && !same) {
        add(1, () => ({ kind: 'refused', text: 'or', why: 'Conditions on different fields are always combined with and.' }));
      } else add(1, (t) => ({ kind: 'ignored', text: t }));
      continue;
    }

    // An order: `slowest`, `slowest first`, `sorted by cost`.
    const sorted = longest(list, i, [['sorted by', 0], ['sort by', 0], ['ordered by', 0], ['order by', 0]]);
    if (sorted) {
      const target = longest(list, i + sorted.size, fields.flatMap((f) => fieldNames(f).map((n): [string, Field] => [n, f])));
      if (target) {
        add(sorted.size + target.size, (t) => ({ kind: 'sort', text: t, sort: { field: target.value.key, dir: target.value.type === 'text' || target.value.type === 'choice' ? 'asc' : 'desc' } }));
        continue;
      }
    }
    const order = longest(list, i, fields.flatMap((f) => Object.entries(f.order ?? {}).map(([w, dir]): [string, Sort] => [w, { field: f.key, dir }])));
    if (order) {
      const size = order.size + (list[i + order.size]?.low === 'first' ? 1 : 0);
      add(size, (t) => ({ kind: 'sort', text: t, sort: order.value }));
      continue;
    }

    // A comparison: `over 5m`, `slower than 5m`, `cost under $2`.
    const byField = longest(list, i, fields.flatMap((f) => Object.entries(f.compare ?? {}).map(([w, op]): [string, { field: Field; op: Operator }] => [`${w} than`, { field: f, op }])));
    const plain = byField ? null : longest(list, i, COMPARE);
    if (byField || plain) {
      const size = (byField ?? plain)!.size;
      const asked = byField ? byField.value.op : plain!.value;
      const op = not >= 0 ? OPPOSITE[asked] : asked;
      const amount = list[i + size]?.text ?? '';
      const after = list[i + size + 1]?.text;
      const candidates = byField ? [byField.value.field] : hint?.field.type === 'number' ? [hint.field] : numbers;
      const matches = candidates.map((field) => ({ field, n: readNumber(field, amount, after) })).filter((m) => m.n);
      const sure = matches.filter((m) => m.n!.sure);
      const pick = sure.length === 1 ? sure[0] : matches.length === 1 ? matches[0] : undefined;
      const clause = (m: (typeof matches)[number]): Clause => ({ field: m.field.key, op, values: [String(m.n!.value)] });
      if (pick) { add(size + pick.n!.size, (t) => ({ kind: 'clause', text: t, clause: clause(pick) })); continue; }
      if (matches.length > 1) { add(size + 1, (t, at) => ({ kind: 'unclear', text: t, at, options: matches.map(clause) })); continue; }
    }

    // A time: `last week`, `since 2026-12-01`, `before last month`.
    const edge = longest<Operator>(list, i, [['since', 'gte'], ['after', 'gt'], ['before', 'lt'], ['until', 'lte']]);
    const at = i + (edge?.size ?? 0);
    const preset = longest(list, at, DATE_PRESETS.flatMap((p) => p.words.map((w): [string, string] => [w, p.value])));
    const day = preset ?? (list[at] && DATE.test(list[at]!.low) && readDate(list[at]!.low) ? { size: 1, value: readDate(list[at]!.low)! } : null);
    if (day && dates.length > 0) {
      const field = hint?.field.type === 'date' ? hint.field : dates[0]!;
      const asked = edge?.value ?? 'in';
      const op = not >= 0 ? OPPOSITE[asked] : asked;
      add((edge?.size ?? 0) + day.size, (t) => ({ kind: 'clause', text: t, clause: { field: field.key, op, values: [day.value] } }));
      continue;
    }

    // What to look for in the field said just before: `branch failed` is about the branch.
    if (hint?.field.type === 'text' && !FILLER.has(word.low)) {
      const field = hint.field;
      add(1, (t) => ({ kind: 'clause', text: t, clause: { field: field.key, op: not >= 0 ? 'lacks' : 'has', values: [word.text] } }));
      continue;
    }

    // A value of a field: `failed`, `needs you`. The field said just before it wins.
    const hinted = hint?.field.choices ? longest(list, i, choicePhrases([hint.field])) : null;
    const known = hinted ?? longest(list, i, choices);
    if (known) {
      const rivals = hinted ? [] : choices.filter(([phrase, c]) => spells(list, i, phrase) === known.size && c.field !== known.value.field);
      const op: Operator = not >= 0 ? 'not' : 'is';
      const one = (c: { field: Field; choice: Choice }): Clause => ({ field: c.field.key, op, values: [c.choice.value] });
      add(known.size, (t, at) => rivals.length > 0
        ? { kind: 'unclear', text: t, at, options: [known.value, ...rivals.map(([, c]) => c)].map(one) }
        : { kind: 'clause', text: t, clause: one(known.value) });
      continue;
    }

    // A field's name, which says what the next words are about.
    const named = longest(list, i, fields.flatMap((f) => fieldNames(f).map((n): [string, Field] => [n, f])));
    if (named && i + named.size < list.length) { if (!hint) hint = { field: named.value, at: not >= 0 ? not : i }; i += named.size; continue; }

    if (FILLER.has(word.low)) {
      if (hint || not >= 0) { i++; continue; }
      add(1, (t) => ({ kind: 'ignored', text: t }));
      continue;
    }

    // A value with a letter wrong. Long words only, and only when one value is that close.
    if (word.low.length >= 5) {
      const near = choices.filter(([phrase]) => phrase.length >= 5 && nearly(word.low, phrase.toLowerCase()));
      const only = new Set(near.map(([, c]) => `${c.field.key}:${c.choice.value}`));
      if (only.size === 1) {
        const { field, choice } = near[0]![1];
        add(1, (t) => ({ kind: 'clause', text: t, corrected: choice.label ?? choice.value, clause: { field: field.key, op: not >= 0 ? 'not' : 'is', values: [choice.value] } }));
        continue;
      }
    }

    add(1, (t) => ({ kind: 'text', text: t, clause: text(word.text, not >= 0 ? 'lacks' : 'has') }));
  }
  if (start() < i) parts.push({ kind: 'ignored', text: said(start(), i - start()) });

  // Plain words side by side are one phrase to look for.
  return parts.reduce<Part[]>((out, part) => {
    const last = out[out.length - 1];
    if (part.kind === 'text' && last?.kind === 'text' && part.clause.op === last.clause.op) {
      const text = `${last.text} ${part.text}`;
      out[out.length - 1] = { kind: 'text', text, clause: { ...last.clause, values: [`${last.clause.values[0]} ${part.clause.values[0]}`] } };
    } else if (part.kind === 'ignored' && last?.kind === 'ignored') {
      out[out.length - 1] = { kind: 'ignored', text: `${last.text} ${part.text}` };
    } else out.push(part);
    return out;
  }, []);
}

const JOINS = new Set<Operator>(['is', 'not', 'in']);

/**
 * Adds a clause. Two values for one field become one clause that takes either, because asking for
 * a run that is both failed and cancelled is never what was meant.
 */
export function addClause(clauses: readonly Clause[], next: Clause): Clause[] {
  const at = clauses.findIndex((c) => c.field === next.field && c.op === next.op);
  const found = clauses[at];
  if (!found) return [...clauses, next];
  const values = JOINS.has(next.op) || next.field === ANYWHERE && found.values.includes(next.values[0]!)
    ? [...new Set([...found.values, ...next.values])]
    : next.field === ANYWHERE || next.op === 'has' || next.op === 'lacks' ? null : next.values;
  if (!values) return [...clauses, next];
  return clauses.map((c, i) => (i === at ? { ...c, values } : c));
}

export function apply(query: Query, parts: readonly Part[]): Query {
  return parts.reduce<Query>((q, part) => {
    if (part.kind === 'clause' || part.kind === 'text') return { ...q, clauses: addClause(q.clauses, part.clause) };
    if (part.kind === 'sort') return { ...q, sort: part.sort };
    return q;
  }, query);
}

const quote = (value: string) => (/^[\w./-]+$/.test(value) ? value : `"${value.replace(/"/g, '')}"`);

/** A bare number is in the field's first unit. One that would not come back the same, such as 123s in minutes, says its unit. */
function formatNumber(value: number, { units = [] }: Field): string {
  const same = (factor: number) => Number(String(value / factor)) * factor === value;
  const first = units[0]?.factor ?? 1;
  const unit = same(first) ? undefined : units.find((u) => !u.before && same(u.factor));
  return unit ? `${value / unit.factor}${unit.text}` : String(value / first);
}

/** A clause as it can be typed, saved or put in a URL. `read` turns it back into the same clause. */
export function formatClause(clause: Clause, fields: readonly Field[]): string {
  if (clause.field === ANYWHERE) return `${clause.op === 'lacks' ? 'not ' : ''}"${clause.values[0]!.replace(/"/g, '')}"`;
  const minus = clause.op === 'not' || clause.op === 'lacks' ? '-' : '';
  const field = fields.find((f) => f.key === clause.field);
  const values = clause.values.map((v) => (field?.type === 'number' ? formatNumber(Number(v), field) : field?.type === 'date' ? v : quote(v)));
  return `${minus}${clause.field}:${SYMBOL[clause.op] ?? ''}${values.join(',')}`;
}

export function format(query: Query, fields: readonly Field[]): string {
  const sort = query.sort ? [`sort:${query.sort.dir === 'desc' ? '-' : ''}${query.sort.field}`] : [];
  return [...query.clauses.map((c) => formatClause(c, fields)), ...sort].join(' ');
}

/** The words on a chip: `Status`, `is`, `failed or cancelled`. */
export function describe(clause: Clause, fields: readonly Field[]): { field: string; op: string; value: string } {
  if (clause.field === ANYWHERE) return { field: 'Any column', op: clause.op === 'lacks' ? 'lacks' : 'has', value: `“${clause.values[0]}”` };
  const field = fields.find((f) => f.key === clause.field)!;
  const many = clause.values.length > 1;
  const names = clause.values.map((value) => {
    if (field.type === 'number') return field.format?.(Number(value)) ?? value;
    if (field.type === 'date') return DATE_PRESETS.find((p) => p.value === value)?.label ?? (value.includes('T') ? sayTime(Date.parse(`${value}Z`)) : value);
    return field.choices?.find((c) => c.value === value)?.label ?? value;
  });
  const date = field.type === 'date';
  const op: Record<Operator, string> = {
    is: 'is', not: date ? 'not in' : 'is not', has: 'has', lacks: 'lacks', in: 'in',
    gt: date ? 'after' : 'over', gte: date ? 'since' : 'at least', lt: date ? 'before' : 'under', lte: date ? 'until' : 'at most',
  };
  const day = date && /^(today|yesterday)$/.test(clause.values[0]!);
  const said = day && clause.op === 'in' ? '' : day && clause.op === 'not' ? 'not' : op[clause.op];
  const joined = many ? `${names.slice(0, -1).join(', ')} ${clause.op === 'not' ? 'nor' : 'or'} ${names[names.length - 1]}` : names[0]!;
  return { field: field.label, op: said, value: joined };
}


/** The times a date value covers, `[from, to)`, in UTC. Weeks start on Monday. */
export function dateRange(value: string, now: number): [number, number] {
  const date = new Date(now);
  const today = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
  const week = today - ((date.getUTCDay() + 6) % 7) * DAY;
  const month = (offset: number) => Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + offset, 1);
  switch (value) {
    case 'today': return [today, today + DAY];
    case 'yesterday': return [today - DAY, today];
    case 'last-24h': return [now - DAY, now + 1];
    case 'last-7d': return [now - 7 * DAY, now + 1];
    case 'last-30d': return [now - 30 * DAY, now + 1];
    case 'this-week': return [week, week + 7 * DAY];
    case 'last-week': return [week - 7 * DAY, week];
    case 'this-month': return [month(0), month(1)];
    case 'last-month': return [month(-1), month(0)];
    default: {
      if (value.includes('T')) { const from = Date.parse(`${value}Z`); return [from, from + (value.length === 16 ? MINUTE : 1)]; }
      const [y, m, d] = value.split('-').map(Number) as [number, number, number | undefined];
      return d ? [Date.UTC(y, m - 1, d), Date.UTC(y, m - 1, d + 1)] : [Date.UTC(y, m - 1, 1), Date.UTC(y, m, 1)];
    }
  }
}

export type Row = Readonly<Record<string, string | number>>;

export function holds(clause: Clause, row: Row, fields: readonly Field[], now: number): boolean {
  const contains = (value: unknown, part: string) => String(value).toLowerCase().includes(part.toLowerCase());
  if (clause.field === ANYWHERE) {
    const found = fields.some((f) => f.type !== 'date' && f.type !== 'number' && contains(row[f.key], clause.values[0]!)) || contains(row.id, clause.values[0]!);
    return clause.op === 'lacks' ? !found : found;
  }
  const value = row[clause.field]!;
  const isDate = fields.find((f) => f.key === clause.field)?.type === 'date';
  const test = (wanted: string): boolean => {
    if (isDate) {
      const [from, to] = dateRange(wanted, now);
      const time = Number(value);
      if (clause.op === 'gte') return time >= from;
      if (clause.op === 'gt') return time >= to;
      if (clause.op === 'lt') return time < from;
      if (clause.op === 'lte') return time < to;
      return time >= from && time < to;
    }
    switch (clause.op) {
      case 'gt': return Number(value) > Number(wanted);
      case 'gte': return Number(value) >= Number(wanted);
      case 'lt': return Number(value) < Number(wanted);
      case 'lte': return Number(value) <= Number(wanted);
      case 'has': case 'lacks': return contains(value, wanted);
      default: return String(value) === wanted;
    }
  };
  const found = clause.values.some(test);
  if (clause.op === 'not' || clause.op === 'lacks') return !found;
  return found;
}

export function run<T extends Row>(rows: readonly T[], query: Query, fields: readonly Field[], now: number): T[] {
  const out = rows.filter((row) => query.clauses.every((clause) => holds(clause, row, fields, now)));
  const { sort } = query;
  if (!sort) return out;
  const sign = sort.dir === 'desc' ? -1 : 1;
  return out.sort((a, b) => {
    const x = a[sort.field]!;
    const y = b[sort.field]!;
    return sign * (typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y)));
  });
}
