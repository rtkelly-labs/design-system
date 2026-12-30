import { addClause, ANYWHERE, apply, DATE_PRESETS, describe, formatClause, negate, read, run } from './query';
import type { Clause, Field, Part, Query, Row } from './query';

/** One line of the list. `text` is what the box holds once it is taken. */
export interface Suggestion {
  id: string;
  kind: 'field' | 'value' | 'choice';
  field: string;
  label: string;
  hint?: string;
  /** Rows left if it were added to what is already asked. */
  count?: number;
  text: string;
}

const names = (field: Field) => [field.label, field.key, ...(field.words ?? [])];
const starts = (name: string, part: string) => name.toLowerCase().startsWith(part) || (part.length > 2 && name.toLowerCase().includes(part));

/** The query as it would be with these parts added, for counting. */
export function count(rows: readonly Row[], query: Query, clause: Clause, fields: readonly Field[], now: number): number {
  return run(rows, { clauses: addClause(query.clauses, clause) }, fields, now).length;
}

/** Rows left once all of these parts are added. */
const counted = (rows: readonly Row[], query: Query, parts: readonly Part[], fields: readonly Field[], now: number) =>
  run(rows, { clauses: apply(query, parts).clauses }, fields, now).length;

function valuesOf(field: Field, part: string, rows: readonly Row[]): Clause[] {
  const clause = (op: Clause['op'], value: string): Clause => ({ field: field.key, op, values: [value] });
  if (field.choices) return field.choices.filter((c) => !part || [c.value, c.label ?? '', ...(c.words ?? [])].some((w) => starts(w, part))).map((c) => clause('is', c.value));
  if (field.type === 'date') return DATE_PRESETS.filter((p) => !part || starts(p.label, part.replace(/-/g, ' '))).map((p) => clause('in', p.value));
  if (field.type === 'number') {
    if (part) return [];
    // Limits that divide these rows usefully: the middle, the top quarter, the top twentieth.
    const all = rows.map((r) => Number(r[field.key])).sort((a, b) => a - b);
    const unit = field.units?.[0]?.factor ?? 1;
    const step = (at: number) => { const v = (all[Math.floor(all.length * at)] ?? 0) / unit; return v >= 10 ? Math.round(v / 5) * 5 : v >= 1 ? Math.round(v) : Math.round(v * 10) / 10; };
    return [...new Set([0.5, 0.75, 0.95].map(step))].filter((v) => v > 0).map((v) => clause('gt', String(v * unit)));
  }
  const tally = new Map<string, number>();
  for (const row of rows) { const v = String(row[field.key]); if (!part || starts(v, part)) tally.set(v, (tally.get(v) ?? 0) + 1); }
  return [...tally].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([v]) => clause('has', v));
}

/** Ways to finish the word being typed. Empty once it is finished. */
export function complete(input: string, query: Query, fields: readonly Field[], rows: readonly Row[], now: number): Suggestion[] {
  const value = (field: Field, clause: Clause, before: string, text = `${before}${formatClause(clause, fields)}`): Suggestion => {
    // Said and counted as it will be once taken, with a `not` before it and the values already there.
    const parts = read(text, fields);
    const last = parts.at(-1);
    const said = describe(last?.kind === 'clause' ? last.clause : clause, fields);
    return { id: text, kind: 'value', field: field.key, label: `${said.field} ${said.op} ${said.value}`.replace(/ {2,}/g, ' '), count: counted(rows, query, parts, fields, now), text };
  };
  const inField = /^(.*?)(-?)([\w.-]+):([^\s"]*)$/s.exec(input);
  const field = inField && fields.find((f) => names(f).some((n) => n.toLowerCase() === inField[3]!.toLowerCase()));
  if (inField && field) {
    const [, before, minus, , typed] = inField as unknown as [string, string, string, string, string];
    const cut = typed.lastIndexOf(',') + 1;
    const taken = typed.slice(0, cut);
    return valuesOf(field, typed.slice(cut).toLowerCase(), rows)
      .filter((c) => c.values[0] !== typed.slice(cut))
      .slice(0, 8)
      .map((c) => value(field, minus ? negate(c) : c, before, taken ? `${before}${minus}${field.key}:${taken}${c.values[0]}` : undefined));
  }
  if (!input || /\s$/.test(input) || /"[^"]*$/.test(input)) return [];
  // The last two words first, so `needs y` finds `needs you`.
  for (const size of [2, 1]) {
    const tail = new RegExp(`(?:\\S+\\s+){${size - 1}}\\S+$`).exec(input)?.[0];
    if (!tail) continue;
    const before = input.slice(0, -tail.length);
    const part = tail.toLowerCase();
    if (part.length < 2) continue;
    const found: Suggestion[] = [];
    for (const f of fields) {
      if (f.choices) for (const c of valuesOf(f, part, rows)) if (c.values[0] !== part) found.push(value(f, c, before));
      if (names(f).some((n) => n.toLowerCase().startsWith(part))) found.push({ id: `field ${f.key}`, kind: 'field', field: f.key, label: f.label, hint: 'choose a value', text: `${before}${f.key}:` });
    }
    // A word that is already a whole value needs no finishing.
    const whole = read(tail, fields);
    if (whole.length === 1 && (whole[0]!.kind === 'clause' && !whole[0]!.corrected || whole[0]!.kind === 'sort')) return [];
    if (found.length > 0) return found.slice(0, 6);
  }
  return [];
}

/** The two or more things an unclear word could be, each with the text that settles it. */
export function settle(input: string, parts: readonly Part[], query: Query, fields: readonly Field[], rows: readonly Row[], now: number): Suggestion[] {
  return parts.flatMap((part) => part.kind !== 'unclear' ? [] : part.options.map((clause): Suggestion => {
    const said = describe(clause, fields);
    const exact = formatClause(clause, fields);
    const text = `${input.slice(0, part.at[0])}${exact}${input.slice(part.at[1])}`;
    return {
      id: `settle ${exact}`, kind: 'choice', field: clause.field, label: `${said.field} ${said.op} ${said.value}`, hint: `for “${part.text}”`,
      count: counted(rows, query, read(text, fields), fields, now), text,
    };
  }));
}

export const isPlainText = (clause: Clause) => clause.field === ANYWHERE;
