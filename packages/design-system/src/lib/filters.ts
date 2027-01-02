/**
 * Filter expressions for log, span and event lists — `service=checkout`,
 * `status != 500`, `msg~timeout` — parsed, formatted and matched as data.
 *
 * Pure: no React, no clock. `FilterBar` is the editor; this module is what a
 * page uses to apply the result to its records.
 */

import { filters as filtersMessages } from '../messages/en/controls';
import type { MessagesOf } from '../messages/messages';

/** `=` equals, `!=` does not equal, `~` contains, `!~` does not contain. `>`, `>=`, `<` and `<=` compare numbers. */
export type FilterOperator = '=' | '!=' | '~' | '!~' | '>' | '>=' | '<' | '<=';

/**
 * One condition. Free text — a search across every value — is
 * `{ key: '*', operator: '~', value }`.
 */
export interface Filter {
  /** The field name; dots address nested values. `*` means any field. */
  key: string;
  operator: FilterOperator;
  value: string;
}

/** The key a free-text filter carries. */
export const FREE_TEXT_KEY = '*';

/** What `tryParseFilter` returns for non-empty text: a filter, or why there is none. */
export type FilterParseResult = { ok: true; filter: Filter } | { ok: false; error: string };

/** Every operator, longest first so `!=` is never read as `!` then `=`. */
export const FILTER_OPERATORS: readonly FilterOperator[] = ['!=', '!~', '>=', '<=', '=', '~', '>', '<'];

/** A word for each operator, for an accessible name or a hint. */
export const FILTER_OPERATOR_LABELS: Record<FilterOperator, string> = {
  '=': 'equals',
  '!=': 'does not equal',
  '~': 'contains',
  '!~': 'does not contain',
  '>': 'is more than',
  '>=': 'is at least',
  '<': 'is less than',
  '<=': 'is at most',
};

/** The operators that compare numbers. */
const COMPARE: ReadonlySet<FilterOperator> = new Set(['>', '>=', '<', '<=']);

const WHOLE_QUOTED = /^"((?:[^"\\]|\\.)*)"$/;

function unquote(text: string): string {
  const match = WHOLE_QUOTED.exec(text);
  return match ? match[1]!.replace(/\\(.)/g, '$1') : text;
}

function quote(text: string): string {
  return `"${text.replace(/(["\\])/g, '\\$1')}"`;
}

const NUMBER = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i;
const STARTS_AS_NUMBER = /^[+-]?\.?\d/;
/** Text that ends in what could be a field name, or is `*`. `a-` is not one, so `a->5` stays text; nor is `3`, so `3>2` does. */
const ENDS_IN_FIELD = /^\*$|(?:^|\s)[\p{L}_][^\s<>"!]*(?<!-)$/u;

/**
 * Whether the `<` or `>` at `index` compares. They are common in text people
 * search for (`List<string>`, `a -> b`), so one counts only where a comparison
 * is the likely meaning: a field before it, and a number after it or nothing yet.
 */
function comparisonAt(text: string, index: number): FilterOperator | null {
  const bare = text[index] as '<' | '>';
  const operator: FilterOperator = text[index + 1] === '=' ? `${bare}=` : bare;
  const before = text.slice(0, index).trim();
  const after = unquote(text.slice(index + operator.length).trim());
  const compares = before === '' ? STARTS_AS_NUMBER.test(after)
    : ENDS_IN_FIELD.test(before) && (operator !== bare || after === '' || STARTS_AS_NUMBER.test(after));
  return compares ? operator : null;
}

/** The first operator in `text` and where it starts, or null. */
function findOperator(text: string): { index: number; operator: FilterOperator } | null {
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    // A quote before any operator means the text is not `key op value`.
    if (char === '"') return null;
    if (char === '!' && (text[index + 1] === '=' || text[index + 1] === '~')) {
      return { index, operator: `!${text[index + 1]}` as FilterOperator };
    }
    if (char === '=' || char === '~') return { index, operator: char };
    if (char === '<' || char === '>') {
      const operator = comparisonAt(text, index);
      if (operator) return { index, operator };
    }
  }
  return null;
}

/**
 * Parse one expression, saying why when it cannot be one. Returns null for
 * empty or whitespace-only text.
 *
 * - `key op value`, whitespace around the operator ignored: `status != 500`.
 * - A value in double quotes keeps its spaces and may hold `"` as `\"`:
 *   `route="/v1/orders"`.
 * - `<`, `<=`, `>` and `>=` take a plain number: `duration > 5`. Elsewhere `<`
 *   and `>` are part of the text, as in `List<string>`.
 * - Text with no operator, or text wholly in quotes, is free text.
 * - An operator with nothing before it, or nothing after it, is an error.
 *
 * @param messages the words an error is said in, English when left out
 */
export function tryParseFilter(text: string, messages: MessagesOf<'filters'> = filtersMessages): FilterParseResult | null {
  const trimmed = text.trim();
  if (!trimmed) return null;
  if (WHOLE_QUOTED.test(trimmed)) {
    return { ok: true, filter: { key: FREE_TEXT_KEY, operator: '~', value: unquote(trimmed) } };
  }
  const found = findOperator(trimmed);
  if (!found) return { ok: true, filter: { key: FREE_TEXT_KEY, operator: '~', value: trimmed } };
  const key = trimmed.slice(0, found.index).trim();
  const rawValue = trimmed.slice(found.index + found.operator.length).trim();
  const compares = COMPARE.has(found.operator);
  if (!key) return { ok: false, error: messages.missingField({ operator: found.operator, example: compares ? `duration${found.operator}5` : `service${found.operator}checkout` }) };
  if (/[\s!]/.test(key)) return { ok: false, error: messages.notField({ key }) };
  const value = unquote(rawValue);
  if (!rawValue || (!value && !WHOLE_QUOTED.test(rawValue))) {
    return { ok: false, error: messages.missingValue({ expression: `${key}${found.operator}` }) };
  }
  if (compares && !NUMBER.test(value)) {
    return { ok: false, error: messages.notNumber({ value, example: `${key}${found.operator}5` }) };
  }
  return { ok: true, filter: { key, operator: found.operator, value } };
}

/**
 * Parse one expression into a filter: `service=checkout`, `status != 500`,
 * `msg~timeout`, `route="/v1/orders"`; plain text becomes free text. Null for
 * empty text and for text that is not a valid expression — `tryParseFilter`
 * says why.
 */
export function parseFilter(text: string): Filter | null {
  const result = tryParseFilter(text);
  return result?.ok ? result.filter : null;
}

/** Whether a free-text value must be quoted to survive a round trip. */
function freeTextNeedsQuotes(value: string): boolean {
  return value === '' || value !== value.trim() || value.startsWith('"') || /[=~]/.test(value) || findOperator(value) !== null;
}

function valueNeedsQuotes(value: string): boolean {
  return value === '' || value !== value.trim() || value.startsWith('"');
}

/**
 * The expression a filter was written as — `service=checkout`, or the bare
 * text for free text. `parseFilter(formatFilter(f))` gives `f` back, for any
 * filter `parseFilter` can return.
 */
export function formatFilter(filter: Filter): string {
  if (filter.key === FREE_TEXT_KEY && filter.operator === '~') {
    return freeTextNeedsQuotes(filter.value) ? quote(filter.value) : filter.value;
  }
  const value = valueNeedsQuotes(filter.value) ? quote(filter.value) : filter.value;
  // `a>` equals 5 is `a> =5`: without the space it reads as `a` is at least 5.
  const gap = filter.operator === '=' && /[<>]$/.test(filter.key) ? ' ' : '';
  return `${filter.key}${gap}${filter.operator}${value}`;
}

/**
 * A filter as a reader sees it: `service = checkout`, or `“timeout”` for
 * free text. Used for chip text and accessible names.
 */
export function describeFilter(filter: Filter): string {
  if (filter.key === FREE_TEXT_KEY && filter.operator === '~') return `“${filter.value}”`;
  return `${filter.key} ${filter.operator} ${filter.value}`;
}

/** Whether two filters say the same thing. */
export function sameFilter(a: Filter, b: Filter): boolean {
  return a.key === b.key && a.operator === b.operator && a.value === b.value;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * The value at `key`: the flat key first (`record['attributes.http.route']`),
 * then the dotted path (`record.attributes.http.route`). A segment may itself
 * contain dots, so each remainder is tried flat before descending.
 */
export function lookupField(record: Record<string, unknown>, key: string): unknown {
  if (Object.prototype.hasOwnProperty.call(record, key)) return record[key];
  const parts = key.split('.');
  for (let cut = 1; cut < parts.length; cut += 1) {
    const head = parts.slice(0, cut).join('.');
    const next = Object.prototype.hasOwnProperty.call(record, head) ? record[head] : undefined;
    if (isRecord(next)) {
      const found = lookupField(next, parts.slice(cut).join('.'));
      if (found !== undefined) return found;
    }
  }
  return undefined;
}

/** The comparable strings a value holds: itself, or each element of an array. */
function scalars(value: unknown): string[] {
  if (value === null || value === undefined) return [];
  if (Array.isArray(value)) return value.flatMap(scalars);
  if (typeof value === 'string') return [value];
  if (typeof value === 'number' || typeof value === 'boolean' || typeof value === 'bigint') return [String(value)];
  return [];
}

/** Every string, number and boolean anywhere inside a value. */
function everyScalar(value: unknown): string[] {
  if (isRecord(value)) return Object.values(value).flatMap(everyScalar);
  if (Array.isArray(value)) return value.flatMap(everyScalar);
  return scalars(value);
}

/** Whether any candidate that is a number compares as asked. */
function someNumber(candidates: string[], value: string, holds: (candidate: number, limit: number) => boolean): boolean {
  if (!NUMBER.test(value)) return false;
  return candidates.some((candidate) => NUMBER.test(candidate) && holds(Number(candidate), Number(value)));
}

function matchOne(candidates: string[], filter: Filter): boolean {
  const needle = filter.value.toLowerCase();
  switch (filter.operator) {
    case '=':
      return candidates.some((candidate) => candidate === filter.value);
    case '!=':
      return !candidates.some((candidate) => candidate === filter.value);
    case '~':
      return candidates.some((candidate) => candidate.toLowerCase().includes(needle));
    case '!~':
      return !candidates.some((candidate) => candidate.toLowerCase().includes(needle));
    case '>':
      return someNumber(candidates, filter.value, (candidate, limit) => candidate > limit);
    case '>=':
      return someNumber(candidates, filter.value, (candidate, limit) => candidate >= limit);
    case '<':
      return someNumber(candidates, filter.value, (candidate, limit) => candidate < limit);
    case '<=':
      return someNumber(candidates, filter.value, (candidate, limit) => candidate <= limit);
  }
}

/**
 * Whether a record satisfies the filters (no filters matches all).
 *
 * - Filters combine with AND, except that several `=` on one field are a choice:
 *   `status=failed` with `status=cancelled` matches either.
 * - `=` and `!=` compare exactly; `~` and `!~` are case-insensitive substring tests.
 * - `>`, `>=`, `<` and `<=` compare numbers, and never match a value that is not one.
 *   They are JavaScript numbers: past about 16 digits, neighbours compare as equal.
 * - Numbers and booleans compare by their string form, so `status=500` works.
 * - An array matches when any element does; `!=`/`!~` when none does.
 * - A missing field has no value to match, so it passes only `!=` and `!~`.
 * - Key `*` searches every string, number and boolean in the record, nested included.
 */
export function matchFilters(record: Record<string, unknown>, filters: readonly Filter[]): boolean {
  // Each field that has an `=`, and whether any of its `=` has matched.
  const choices = new Map<string, boolean>();
  for (const filter of filters) {
    const candidates = filter.key === FREE_TEXT_KEY ? everyScalar(record) : scalars(lookupField(record, filter.key));
    const matches = matchOne(candidates, filter);
    if (filter.operator === '=' && filter.key !== FREE_TEXT_KEY) {
      choices.set(filter.key, matches || choices.get(filter.key) === true);
    } else if (!matches) {
      return false;
    }
  }
  return [...choices.values()].every(Boolean);
}
