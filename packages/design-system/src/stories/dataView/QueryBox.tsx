import { useId, useMemo, useRef, useState } from 'react';
import type { KeyboardEvent, ReactNode } from 'react';
import { Autocomplete } from '@base-ui/react/autocomplete';
import {
  BookmarkIcon, CalendarIcon, Checkbox, ChartIcon, CloseIcon, FilterIcon, HistoryIcon, Input, Popover, SearchIcon, SegmentedControl, SortIcon, TagIcon, TypeIcon,
} from '../..';
import type { Icon } from '../..';
import { cn } from '../../lib/recipe';
import { usePortalThemeAttribute } from '../../components/portalTheme';
import { DATE_PRESETS, addClause, apply, describe, formatClause, isFiller, read, run } from './query';
import type { Clause, Field, Operator, Query, Row } from './query';
import { complete, settle } from './suggest';
import type { Weight } from '../../lib/theme';
import { plain as n } from '../smallCharts/measure';

const TYPE_ICON: Record<Field['type'], Icon> = { choice: TagIcon, number: ChartIcon, date: CalendarIcon, text: TypeIcon };

const ORDER: Record<Field['type'], [string, string]> = {
  number: ['lowest first', 'highest first'], date: ['oldest first', 'newest first'], choice: ['A to Z', 'Z to A'], text: ['A to Z', 'Z to A'],
};
function sayOrder(sort: { field: string; dir: 'asc' | 'desc' }, fields: readonly Field[]) {
  const field = fields.find((f) => f.key === sort.field)!;
  return `${field.label}, ${ORDER[field.type][sort.dir === 'asc' ? 0 : 1]}`;
}

interface Line {
  id: string;
  icon: Icon;
  body: ReactNode;
  /** What a screen reader hears. */
  said: string;
  aside?: ReactNode;
  take: () => void;
}

function Words({ clause, fields }: { clause: Clause; fields: readonly Field[] }) {
  const said = describe(clause, fields);
  return (
    <>
      <span className="text-content-secondary">{said.field}{said.op ? ` ${said.op}` : ''}</span>{' '}
      <span className="font-semibold">{said.value}</span>
    </>
  );
}

function ClauseEditor({ clause, field, rows, query, fields, now, onChange }: {
  clause: Clause; field?: Field; rows: readonly Row[]; query: Query; fields: readonly Field[]; now: number; onChange: (next: Clause) => void;
}) {
  const [typed, setTyped] = useState(() => (field?.type === 'number' ? String(Number(clause.values[0]) / (field.units?.[0]?.factor ?? 1)) : clause.values[0]!));
  const ways = (list: Array<[Operator, string]>) => (
    <SegmentedControl
      label="How it is compared" hideLabel value={clause.op} choices={list.map(([value, label]) => ({ value, label }))}
      onValueChange={(op) => onChange({ ...clause, op: op as Operator })}
    />
  );
  const others = query.clauses.filter((c) => c !== clause);
  if (field?.choices) {
    return (
      <div className="flex flex-col gap-3">
        {ways([['is', 'Is'], ['not', 'Is not']])}
        <ul className="flex flex-col gap-1">
          {field.choices.map((choice) => (
            <li key={choice.value} className="flex items-center justify-between gap-4 text-sm">
              <Checkbox
                label={choice.label ?? choice.value} checked={clause.values.includes(choice.value)}
                onCheckedChange={(on) => {
                  const values = field.choices!.map((c) => c.value).filter((v) => (v === choice.value ? on : clause.values.includes(v)));
                  if (values.length > 0) onChange({ ...clause, values });
                }}
              />
              <span className="tabular-nums text-content-muted">{n(run(rows, { clauses: addClause(others, { ...clause, op: 'is', values: [choice.value] }) }, fields, now).length)}</span>
            </li>
          ))}
        </ul>
      </div>
    );
  }
  if (field?.type === 'date') {
    return (
      <div className="flex flex-col gap-3">
        {ways([['in', 'In'], ['not', 'Not in'], ['gte', 'Since'], ['lt', 'Before']])}
        <div className="grid grid-cols-2 gap-1" data-control-size="sm">
          {DATE_PRESETS.map((p) => (
            <button
              key={p.value} type="button" aria-pressed={clause.values[0] === p.value} onClick={() => onChange({ ...clause, values: [p.value] })}
              className="h-control cursor-pointer px-2 text-start text-sm hover:bg-surface-sunken aria-pressed:bg-accent-primary aria-pressed:font-bold aria-pressed:text-content-inverse"
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>
    );
  }
  const number = field?.type === 'number';
  const change = (text: string) => {
    setTyped(text);
    if (text.trim() === '' || (number && !(Number(text) >= 0))) return;
    onChange({ ...clause, values: [number ? String(Number(text) * (field!.units?.[0]?.factor ?? 1)) : text] });
  };
  return (
    <div className="flex flex-col gap-3">
      {ways(number ? [['gt', 'Over'], ['lt', 'Under']] : [['has', 'Has'], ['lacks', 'Lacks']])}
      <Input label={number ? `${field!.label} (${field!.units![0]!.text === 'm' ? 'minutes' : field!.units![0]!.text})` : 'Text'} size="sm" value={typed} inputMode={number ? 'decimal' : 'text'} onChange={(e) => change(e.target.value)} />
    </div>
  );
}

/** How each direction draws the same box. */
const STYLES = {
  quiet: {
    group: 'min-h-control border-b border-edge-default has-[input:focus-visible]:border-accent-primary has-[input:focus-visible]:shadow-[0_1px_0_0_var(--ds-accent-primary)]',
    mark: 'items-center self-start h-control pe-2.5 text-content-muted',
    line: 'gap-x-1 gap-y-1 py-1.5',
    chip: 'group/chip inline-flex h-7 max-w-full items-center',
    chipText: 'cursor-pointer truncate text-start underline decoration-edge-default decoration-dotted decoration-1 underline-offset-[5px] hover:decoration-accent-primary hover:decoration-solid aria-expanded:decoration-accent-primary aria-expanded:decoration-solid',
    // The cross waits for the pointer or the keyboard, and is always there on a touch screen.
    chipClose: 'inline-flex size-6 cursor-pointer items-center justify-center text-content-muted opacity-0 group-hover/chip:opacity-100 group-focus-within/chip:opacity-100 pointer-coarse:opacity-100 hover:text-intent-danger',
    input: 'h-7 min-w-[16ch] text-base',
    popup: 'border border-edge-strong shadow-hard-sm',
    item: 'min-h-9 data-[highlighted]:bg-surface-sunken',
    piece: 'gap-1 not-last:after:text-content-muted not-last:after:content-["·"]',
  },
  strong: {
    group: 'min-h-16 border-2 border-edge-strong bg-surface-raised shadow-hard-lg has-[input:focus-visible]:border-accent-primary has-[input:focus-visible]:shadow-hard-accent-primary',
    mark: 'w-10 items-center justify-center bg-accent-primary text-content-inverse sm:w-16',
    line: 'gap-2 px-2 py-2.5 sm:px-3',
    chip: 'inline-flex h-10 max-w-full items-stretch border-2 border-edge-strong bg-surface-base',
    chipText: 'inline-flex min-w-0 cursor-pointer items-stretch text-start hover:bg-surface-sunken aria-expanded:bg-surface-sunken',
    chipClose: 'inline-flex w-8 shrink-0 sm:w-9 cursor-pointer items-center justify-center border-s-2 border-edge-strong hover:bg-status-ground-danger hover:text-status-ink-danger',
    input: 'h-10 min-w-[12ch] text-xl font-semibold placeholder:font-semibold',
    popup: 'border-2 border-edge-strong shadow-hard-lg text-base!',
    item: 'min-h-12 data-[highlighted]:bg-accent-primary data-[highlighted]:text-content-inverse data-[highlighted]:**:text-content-inverse',
    piece: 'gap-1 border-2 border-current px-2 py-0.5',
  },
} satisfies Record<Weight, Record<string, string>>;

/** The loud chip prints the field as a stamp and the value large. "Is" goes without saying. */
function Plate({ clause, fields }: { clause: Clause; fields: readonly Field[] }) {
  const said = describe(clause, fields);
  return (
    <>
      <span className="flex shrink-0 items-center bg-content-primary px-2 type-status text-content-inverse">{said.field}</span>{' '}
      <span className="truncate px-2 leading-9 font-bold sm:px-2.5 sm:text-lg">{said.op && said.op !== 'is' ? `${said.op} ` : ''}{said.value}</span>
    </>
  );
}

export interface SavedView { name: string; query: string }

export interface QueryBoxProps {
  query: Query;
  onQueryChange: (next: Query) => void;
  fields: readonly Field[];
  rows: readonly Row[];
  now: number;
  views?: readonly SavedView[];
  /** What the rows are: `runs`. */
  noun?: string;
  weight?: Weight;
}

/**
 * One box for every search on a table. Plain words are read against the table's fields, the reading
 * is shown before it is applied, and each condition becomes a chip that opens its own small editor.
 */
export function QueryBox({ query, onQueryChange, fields, rows, now, views = [], noun = 'rows', weight = 'quiet' }: QueryBoxProps) {
  const styles = STYLES[weight];
  const strong = weight === 'strong';
  const [text, setText] = useState('');
  const [open, setOpen] = useState(false);
  const [recent, setRecent] = useState<readonly string[]>([]);
  const input = useRef<HTMLInputElement>(null);
  const noteId = useId();
  const portalTheme = usePortalThemeAttribute();

  const parts = useMemo(() => read(text, fields), [text, fields]);
  // Joined as they will be once applied, so the chips here are the chips that follow.
  const reading = useMemo(() => apply({ clauses: [] }, parts), [parts]);
  const next = useMemo(() => apply(query, parts), [query, parts]);
  const found = useMemo(() => (text ? run(rows, next, fields, now).length : 0), [text, rows, next, fields, now]);
  const notes = parts.flatMap((p) =>
    p.kind === 'refused' ? [p.why] : p.kind === 'ignored' ? (isFiller(p.text) ? [] : [`Not used: ${p.text}`]) : p.kind === 'clause' && p.corrected ? [`Read “${p.text}” as ${p.corrected}`] : []);

  const commit = (to: Query, typed: string) => {
    onQueryChange(to);
    if (typed) setRecent((list) => [typed, ...list.filter((r) => r !== typed)].slice(0, 4));
    setText('');
    setOpen(false);
  };
  const replace = (to: string) => {
    // Taking a value finishes the job. Taking a field asks for its value next.
    if (/:$/.test(to)) { setText(to); setOpen(true); return; }
    const settled = read(to, fields);
    if (settled.some((p) => p.kind === 'unclear' || p.kind === 'refused')) { setText(to); setOpen(true); return; }
    commit(apply(query, settled), to);
  };

  const groups: Array<{ label: string; items: Line[] }> = [];
  const fieldIcon = (key: string) => TYPE_ICON[fields.find((f) => f.key === key)?.type ?? 'text'];
  const completions = complete(text, query, fields, rows, now);
  const line = (s: (typeof completions)[number]): Line => ({
    id: s.id, icon: fieldIcon(s.field), said: `${s.label}${s.count === undefined ? '' : `, ${n(s.count)} ${noun}`}`,
    body: <>{s.label}{s.hint ? <span className="text-content-muted"> {s.hint}</span> : null}</>, aside: s.count === undefined ? undefined : n(s.count), take: () => replace(s.text),
  });
  if (text.trim()) {
    const unclear = settle(text, parts, query, fields, rows, now);
    if (completions.length > 0) groups.push({ label: 'Finish the word', items: completions.map(line) });
    if (unclear.length > 0) groups.push({ label: 'Which one?', items: unclear.map(line) });
    if (reading.clauses.length > 0 || reading.sort) {
      const said = [...reading.clauses.map((c) => Object.values(describe(c, fields)).filter(Boolean).join(' ')), ...(reading.sort ? [`sorted by ${sayOrder(reading.sort, fields)}`] : [])];
      const piece = cn('inline-flex items-center', styles.piece);
      groups.push({
        label: 'Read as',
        items: [{
          id: 'reading', icon: FilterIcon, said: `${said.join(', and ')}. ${n(found)} ${noun}`, aside: `${n(found)} ${noun}`, take: () => commit(next, text.trim()),
          body: (
            <span className="flex flex-wrap items-center gap-1.5">
              {reading.clauses.map((c) => <span key={formatClause(c, fields)} className={piece}><Words clause={c} fields={fields} /></span>)}
              {reading.sort && <span className={piece}><SortIcon size="sm" /> <span className="font-semibold">{sayOrder(reading.sort, fields)}</span></span>}
            </span>
          ),
        }],
      });
    }
  } else {
    if (recent.length > 0) groups.push({ label: 'Recent', items: recent.map((r) => ({ id: `recent ${r}`, icon: HistoryIcon, said: r, body: r, take: () => commit(apply(query, read(r, fields)), r) })) });
    if (views.length > 0) groups.push({ label: 'Saved views', items: views.map((v) => ({ id: `view ${v.name}`, icon: BookmarkIcon, said: v.name, body: v.name, aside: n(run(rows, apply({ clauses: [] }, read(v.query, fields)), fields, now).length), take: () => commit(apply({ clauses: [] }, read(v.query, fields)), '') })) });
    groups.push({ label: 'Fields', items: fields.map((f) => ({ id: `field ${f.key}`, icon: TYPE_ICON[f.type], said: f.label, body: f.label, take: () => replace(`${f.key}:`) })) });
  }

  const drop = (clause: Clause) => { onQueryChange({ ...query, clauses: query.clauses.filter((c) => c !== clause) }); input.current?.focus(); };
  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    const box = event.currentTarget;
    const atEnd = box.selectionStart === text.length && box.selectionEnd === text.length;
    if (event.key === 'Backspace' && text === '' && query.clauses.length > 0) {
      event.preventDefault();
      const last = query.clauses[query.clauses.length - 1]!;
      drop(last);
      setText(formatClause(last, fields));
      setOpen(true);
    } else if (event.key === 'ArrowRight' && atEnd && completions[0]) {
      event.preventDefault();
      setText(completions[0].text.endsWith(':') ? completions[0].text : `${completions[0].text} `);
    }
  };

  return (
    <Autocomplete.Root
      items={groups} mode="none" value={text} open={open && groups.length > 0} autoHighlight={text.trim() ? 'always' : false} openOnInputClick
      itemToStringValue={() => text}
      onOpenChange={(to, details) => { if (details.reason !== 'item-press') setOpen(to); }}
      onValueChange={(value, details) => { if (details.reason !== 'item-press') { setText(value); setOpen(true); } }}
    >
      <Autocomplete.InputGroup
        data-slot="query-box"
        className={cn('flex w-full items-stretch font-sans', styles.group)}
      >
        <span aria-hidden="true" className={cn('flex shrink-0', styles.mark)}><SearchIcon size={strong ? 'xl' : 'md'} /></span>
        <div className={cn('flex min-w-0 flex-1 flex-wrap items-center', styles.line)}>
        {query.clauses.length > 0 && (
          <ul aria-label="Conditions" className="contents">
            {query.clauses.map((clause, i) => {
              const field = fields.find((f) => f.key === clause.field);
              const words = describe(clause, fields);
              const said = Object.values(words).filter(Boolean).join(' ');
              // A plate leaves `is` out, and its name says what it shows.
              const shown = strong && words.op === 'is' ? `${words.field} ${words.value}` : said;
              return (
                <li key={`${clause.field} ${i}`} className={styles.chip}>
                  <Popover title={field?.label ?? 'Any column'} trigger={<button type="button" aria-label={`Change ${shown}`} className={styles.chipText}>{strong ? <Plate clause={clause} fields={fields} /> : <Words clause={clause} fields={fields} />}</button>}>
                    <ClauseEditor clause={clause} field={field} rows={rows} query={query} fields={fields} now={now} onChange={(to) => onQueryChange({ ...query, clauses: query.clauses.map((c) => (c === clause ? to : c)) })} />
                  </Popover>
                  <button type="button" aria-label={`Remove ${said}`} onClick={() => drop(clause)} className={styles.chipClose}><CloseIcon size={strong ? 'md' : 'sm'} /></button>
                </li>
              );
            })}
          </ul>
        )}
        <Autocomplete.Input
          ref={input} aria-label={`Search ${noun}`} aria-describedby={open && groups.length > 0 ? noteId : undefined} spellCheck={false} autoComplete="off" onKeyDown={onKeyDown} enterKeyHint="search"
          placeholder={query.clauses.length > 0 ? (strong ? 'And…' : 'Add to the search') : strong ? 'Slowest failed runs last week' : `Search ${noun}, such as slowest failed runs last week`}
          className={cn('flex-1 bg-transparent text-content-primary placeholder:text-content-muted [--ds-focus-width:0px]', styles.input)}
        />
        {(query.clauses.length > 0 || text) && (
          <button
            type="button" onClick={() => { onQueryChange({ ...query, clauses: [] }); setText(''); input.current?.focus(); }}
            className="h-7 cursor-pointer px-2 text-sm text-content-secondary underline underline-offset-2 hover:text-content-primary"
          >
            Clear
          </button>
        )}
        </div>
      </Autocomplete.InputGroup>
      <Autocomplete.Portal>
        <Autocomplete.Positioner {...portalTheme} sideOffset={strong ? 10 : 4} align="start" className="z-top w-(--anchor-width) will-change-auto!">
          <Autocomplete.Popup className={cn('flex max-h-[min(26rem,var(--available-height))] flex-col bg-surface-raised font-sans text-sm text-content-primary', styles.popup)}>
            <Autocomplete.List className="min-h-0 overflow-y-auto py-1">
              {(group: (typeof groups)[number]) => (
                <Autocomplete.Group key={group.label} items={group.items}>
                  <Autocomplete.GroupLabel className="px-3 pt-2 pb-1 text-xs font-semibold text-content-secondary">{group.label}</Autocomplete.GroupLabel>
                  <Autocomplete.Collection>
                    {(item: Line) => (
                      <Autocomplete.Item
                        key={item.id} value={item} aria-label={item.said} onClick={item.take}
                        className={cn('flex cursor-pointer items-center gap-2.5 px-3 py-1', styles.item)}
                      >
                        <item.icon size="sm" className="text-content-secondary" />
                        <span className="min-w-0 flex-1">{item.body}</span>
                        {item.aside !== undefined && <span className="shrink-0 tabular-nums text-content-secondary">{item.aside}</span>}
                      </Autocomplete.Item>
                    )}
                  </Autocomplete.Collection>
                </Autocomplete.Group>
              )}
            </Autocomplete.List>
            <Autocomplete.Status id={noteId} className="flex flex-wrap gap-x-5 gap-y-1 border-t border-edge-default bg-surface-base px-3 py-2 text-xs text-content-secondary">
              {notes.length > 0 ? notes.map((note) => <span key={note}>{note}</span>)
                : text.trim() ? <><span>Enter applies</span>{completions.length > 0 && <span>Right arrow finishes the word</span>}<span>Quotes search for the exact words</span></>
                  : <span>Type what you want in plain words, or choose a field</span>}
            </Autocomplete.Status>
          </Autocomplete.Popup>
        </Autocomplete.Positioner>
      </Autocomplete.Portal>
    </Autocomplete.Root>
  );
}
