'use client';

import { forwardRef, useId, useRef, useState } from 'react';
import type { ChangeEvent, HTMLAttributes, KeyboardEvent, ReactNode } from 'react';
import { Field as BaseField } from '@base-ui/react/field';
import { CloseIcon } from '../icons';
import { useControllableState } from '../hooks/useControllableState';
import { recipe } from '../lib/recipe';
import { FREE_TEXT_KEY, describeFilter, formatFilter, sameFilter, tryParseFilter } from '../lib/filters';
import type { Filter } from '../lib/filters';
import { useMessages } from './LocaleProvider';
import { filterBar as filterBarMessages, filters as filtersMessages } from '../messages/en/controls';
import type { Labels } from '../messages/messages';

/** A field `FilterBar` suggests while typing. */
export interface FilterBarField {
  /** The key as it is written in an expression: `service`, `http.status`. */
  key: string;
  /** A human name for the field, shown beside the `key=` suggestion where the browser shows labels. */
  label?: string;
  /** Known values, each suggested as `key=value`. */
  values?: readonly string[];
}

export interface FilterBarProps extends Omit<HTMLAttributes<HTMLDivElement>, 'onChange' | 'defaultValue'> {
  /** The filters, controlled. Pair with `onFiltersChange`. */
  filters?: readonly Filter[];
  /** The filters on first render, uncontrolled. */
  defaultFilters?: readonly Filter[];
  /** Called with the whole next list whenever a chip is added, edited, removed or cleared. */
  onFiltersChange?: (filters: Filter[]) => void;
  /** Fields and values offered as suggestions, through a native `<datalist>`. */
  fields?: readonly FilterBarField[];
  /** The input's accessible name. The `label` message when left out. */
  label?: string;
  /** Keep the label for assistive technology only. Default `false`: it leads the bar. */
  hideLabel?: boolean;
  /** Placeholder text in the empty input. The `placeholder` message when left out. */
  placeholder?: string;
  /** Right-aligned summary — a count such as `42 of 1,204 spans`. */
  summary?: ReactNode;
  /** The label of the button that removes every filter. The `clear` message when left out. */
  clearLabel?: string;
  /**
   * Words to use instead of this component's own, for this one alone (ADR 0024): the bar's, and what it says of an
   * expression it cannot read.
   */
  labels?: Labels<'filterBar'> & Labels<'filters'>;
}

// The bar's `min-h-control`: one line of chips is the current step of the
// control scale — its container's (ADR 0012), `md` outside any — the height of
// a `Button` beside the bar. A chip line is 22px and the bar's edges 4px, so it
// fits every step down to `xs` (28px) with a pixel to spare above and below;
// more chips wrap and the bar grows past it rather than clipping them.
const filterBar = recipe({
  slots: {
    root: 'flex flex-col gap-1 type-note text-content-primary',
    bar:
      'flex min-h-control flex-wrap items-center gap-1.5 border strong:border-2 border-[var(--field-edge)] [--field-edge:var(--ds-border-default)] strong:[--field-edge:var(--ds-border-strong)] bg-surface-base px-2 py-px transition-colors motion-reduce:transition-none '
      + 'focus-within:border-accent-primary',
    label: 'shrink-0 pr-1 type-group text-content-secondary',
    chips: 'flex flex-wrap items-center gap-1.5',
    chip: 'inline-flex max-w-full items-stretch border border-edge-default bg-surface-raised',
    chipEdit:
      'cursor-pointer truncate px-1.5 py-0.5 text-left not-aria-pressed:hover:bg-surface-sunken aria-pressed:bg-accent-primary aria-pressed:text-content-inverse aria-pressed:*:text-inherit',
    chipKey: 'text-content-secondary',
    chipOperator: 'px-0.5 type-strong text-accent-primary',
    chipValue: 'text-content-primary',
    chipRemove:
      'cursor-pointer border-l border-edge-default px-1.5 text-content-secondary hover:bg-surface-sunken hover:text-intent-danger',
    input: 'min-w-[12ch] flex-1 large-targets:h-11 bg-transparent py-0.5 type-note text-content-primary placeholder:text-content-muted',
    clear:
      'shrink-0 cursor-pointer px-1 text-content-secondary underline decoration-dotted underline-offset-2 hover:text-content-primary',
    summary: 'ml-auto shrink-0 pl-2 tabular-nums text-content-secondary',
    error: 'text-intent-danger',
  },
  variants: {
    invalid: {
      true: { bar: 'border-intent-danger focus-within:border-intent-danger [--ds-focus-color:var(--ds-intent-danger)]' },
    },
  },
});

function suggestions(fields: readonly FilterBarField[]): Array<{ value: string; label?: string }> {
  const seen = new Set<string>();
  const out: Array<{ value: string; label?: string }> = [];
  const push = (value: string, label?: string) => {
    if (seen.has(value)) return;
    seen.add(value);
    out.push({ value, label });
  };
  for (const field of fields) {
    push(`${field.key}=`, field.label);
    for (const value of field.values ?? []) {
      push(formatFilter({ key: field.key, operator: '=', value }), field.label);
    }
  }
  return out;
}

function ChipText({ filter, styles }: { filter: Filter; styles: ReturnType<typeof filterBar> }) {
  if (filter.key === FREE_TEXT_KEY && filter.operator === '~') {
    return <span className={styles.chipValue()}>{describeFilter(filter)}</span>;
  }
  return (
    <>
      <span className={styles.chipKey()}>{filter.key}</span>
      <span className={styles.chipOperator()}>{filter.operator}</span>
      <span className={styles.chipValue()}>{filter.value}</span>
    </>
  );
}

/**
 * A query bar for log, span and event lists: each condition is a chip —
 * `service = checkout`, `status != 500`, `msg ~ timeout` — and one text input
 * adds more.
 *
 * Type `key=value` (or `!=`, `~`, `!~`, a comparison such as `duration>5`, or
 * plain text to search everything) and press Enter to add a chip. Backspace in the empty input removes the last
 * chip; Escape clears the input. Pressing a chip's text puts it back in the
 * input for editing — Enter replaces it in place, Escape abandons the edit.
 *
 * Suggestions come from `fields` through a native `<datalist>`, so the browser
 * owns the list, its keyboard and its announcements; there is no popup or
 * focus model here. Expressions are parsed by `parseFilter` from
 * `lib/filters`, and `matchFilters` applies the result to records.
 *
 * An expression that cannot be parsed — `=value` with no field — stays in the
 * input with a message joined to its `aria-describedby`. The label, the
 * message and their wiring are Base UI's `Field`, as on every control here.
 */
export const FilterBar = forwardRef<HTMLDivElement, FilterBarProps>(function FilterBar(
  {
    filters: filtersProp,
    defaultFilters,
    onFiltersChange,
    fields,
    label,
    hideLabel = false,
    placeholder,
    summary,
    clearLabel,
    className,
    labels,
    ...props
  },
  ref,
) {
  const messages = useMessages('filterBar', filterBarMessages, labels);
  const parseMessages = useMessages('filters', filtersMessages, labels);
  const [filters, commit] = useControllableState<readonly Filter[], Filter[]>(filtersProp, () => defaultFilters ?? [], onFiltersChange);
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<number | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const baseId = useId();
  const listId = `${baseId}-suggestions`;
  const styles = filterBar({ invalid: Boolean(error) });
  const options = fields?.length ? suggestions(fields) : [];


  const reset = () => {
    setText('');
    setError(null);
    setEditing(null);
  };

  const submit = () => {
    const result = tryParseFilter(text, parseMessages);
    if (!result) {
      reset();
      return;
    }
    if (!result.ok) {
      setError(result.error);
      return;
    }
    const filter = result.filter;
    const index = editing !== null && editing < filters.length ? editing : null;
    const rest = index === null ? filters : filters.filter((_, at) => at !== index);
    if (!rest.some((existing) => sameFilter(existing, filter))) {
      const next = [...filters];
      if (index === null) next.push(filter);
      else next[index] = filter;
      commit(next);
    } else if (index !== null) {
      // The edit now duplicates another chip: drop the one being edited.
      commit(rest.slice());
    }
    reset();
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      submit();
    } else if (event.key === 'Escape') {
      if (text || editing !== null || error) {
        event.preventDefault();
        reset();
      }
    } else if (event.key === 'Backspace' && text === '' && filters.length > 0 && editing === null) {
      event.preventDefault();
      commit(filters.slice(0, -1));
    }
  };

  const onChange = (event: ChangeEvent<HTMLInputElement>) => {
    setText(event.target.value);
    if (error) setError(null);
  };

  const remove = (index: number) => {
    commit(filters.filter((_, at) => at !== index));
    if (editing !== null) {
      if (editing === index) reset();
      else if (editing > index) setEditing(editing - 1);
    }
    inputRef.current?.focus();
  };

  const edit = (index: number) => {
    const filter = filters[index];
    if (!filter) return;
    setText(formatFilter(filter));
    setError(null);
    setEditing(index);
    inputRef.current?.focus();
  };

  return (
    <BaseField.Root ref={ref} data-slot="filter-bar" invalid={Boolean(error)} {...props} className={styles.root({ className })}>
      <div data-slot="filter-bar-field" className={styles.bar()}>
        <BaseField.Label data-slot="filter-bar-label" className={styles.label({ class: hideLabel ? 'sr-only' : undefined })}>
          {label ?? messages.label}
        </BaseField.Label>
        {filters.length > 0 ? (
          <ul aria-label={messages.active} className={styles.chips()}>
            {filters.map((filter, index) => {
              const described = describeFilter(filter);
              return (
                <li key={`${index}:${formatFilter(filter)}`} data-slot="filter-bar-chip" className={styles.chip()}>
                  <button
                    type="button"
                    aria-label={messages.edit(described)}
                    aria-pressed={editing === index}
                    onClick={() => edit(index)}
                    className={styles.chipEdit()}
                  >
                    <ChipText filter={filter} styles={styles} />
                  </button>
                  <button
                    type="button"
                    aria-label={messages.remove(described)}
                    onClick={() => remove(index)}
                    className={styles.chipRemove()}
                  >
                    <CloseIcon />
                  </button>
                </li>
              );
            })}
          </ul>
        ) : null}
        <BaseField.Control
          ref={inputRef}
          type="text"
          value={text}
          onChange={onChange}
          onKeyDown={onKeyDown}
          placeholder={placeholder ?? messages.placeholder}
          autoComplete="off"
          spellCheck={false}
          list={options.length ? listId : undefined}
          data-slot="filter-bar-input"
          className={styles.input()}
        />
        {options.length ? (
          <datalist id={listId}>
            {options.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label ?? option.value}
              </option>
            ))}
          </datalist>
        ) : null}
        {filters.length > 0 ? (
          <button
            type="button"
            onClick={() => {
              commit([]);
              reset();
              inputRef.current?.focus();
            }}
            className={styles.clear()}
          >
            {clearLabel ?? messages.clear}
          </button>
        ) : null}
        {summary !== undefined && summary !== null ? (
          <span data-slot="filter-bar-summary" className={styles.summary()}>
            {summary}
          </span>
        ) : null}
      </div>
      {error ? (
        <BaseField.Description data-slot="filter-bar-error" className={styles.error()}>
          {error}
        </BaseField.Description>
      ) : null}
    </BaseField.Root>
  );
});

FilterBar.displayName = 'FilterBar';
