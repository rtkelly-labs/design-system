'use client';

import { useId, useRef, useState } from 'react';
import type { ClipboardEvent, KeyboardEvent } from 'react';
import { Button, Fieldset, Input, cn } from '@rtkelly-labs/design-system';
import { isSecret, parseEnv } from './env';

/**
 * Ways to ask for a value that are not one more text box. None is a rule: each
 * suits a kind of setting, and `deployment.tsx` says which it was chosen for.
 */

export interface Preset {
  value: string;
  /** What the button says, where the value alone is not enough: "2 GB" for 2048. */
  label?: string;
}

/** Under the answer in use, whether that is a button or what was typed. */
const CHOSEN = 'before:pointer-events-none before:absolute before:inset-x-0.5 before:bottom-0.5 before:h-1.5 before:bg-accent-primary';

const option =
  'relative -mt-0.5 -ml-0.5 min-h-11 flex-1 cursor-pointer border-2 border-edge-strong bg-surface-base px-3 font-sans text-sm font-medium '
  + 'whitespace-nowrap text-content-secondary hover:bg-surface-raised hover:text-content-primary focus-visible:z-10';

/**
 * A field with its usual answers attached. An answer fills the field, and the
 * field can still be typed over, so there is no "Other" to choose first. The
 * answer in use is marked: its button, or the field when it is nobody's usual.
 *
 * `wide` is for a value that needs the whole line, a command or a path: the
 * answers go under it. A number sits beside its answers.
 */
export function PresetField({
  label,
  value,
  onValueChange,
  presets,
  helperText,
  error,
  inputMode,
  wide,
  onKeyDown,
  id,
}: {
  label: string;
  value: string;
  onValueChange: (value: string) => void;
  presets: readonly Preset[];
  helperText?: string;
  error?: string;
  inputMode?: 'numeric';
  wide?: boolean;
  onKeyDown?: (event: KeyboardEvent<HTMLInputElement>) => void;
  id: string;
}) {
  const message = useId();
  const typed = value !== '' && !error && !presets.some((preset) => preset.value === value);
  return (
    <div className="flex w-full min-w-0 flex-col gap-1.5">
      <label htmlFor={id} className="font-mono text-xs font-bold text-content-secondary">{label}</label>
      <div className={cn('flex flex-col', !wide && 'sm:flex-row')}>
        <div data-chosen={typed || undefined} className={cn('relative shrink-0', !wide && 'sm:w-32', typed && [CHOSEN, 'before:z-20'])}>
          <Input
            id={id}
            value={value}
            inputMode={inputMode}
            spellCheck={false}
            autoComplete="off"
            aria-describedby={message}
            aria-invalid={error ? true : undefined}
            onChange={(event) => onValueChange(event.target.value)}
            onKeyDown={onKeyDown}
            className={cn('relative min-h-11 font-bold focus:z-10', error && 'z-10 border-intent-danger')}
          />
        </div>
        <div role="group" aria-label={`${label}: usual answers`} className={cn('flex min-w-0 flex-1 flex-wrap pl-0.5', !wide && 'sm:pt-0.5 sm:pl-0')}>
          {presets.map((preset) => (
            <button key={preset.value} type="button" aria-pressed={preset.value === value} onClick={() => onValueChange(preset.value)} className={cn(option, preset.value === value && [CHOSEN, 'bg-surface-raised font-bold text-content-primary'])}>
              {preset.label ?? preset.value}
            </button>
          ))}
        </div>
      </div>
      <p id={message} className={cn('m-0 font-mono text-xs', error ? 'font-bold text-intent-danger' : 'text-content-muted')}>
        &gt; {error ?? helperText}
      </p>
    </div>
  );
}

export interface PairPart {
  id: string;
  label: string;
  value: string;
  onValueChange: (value: string) => void;
  inputMode?: 'numeric';
}

/**
 * Two fields that are one answer: a least and a most, a host and a path. They
 * share an edge, a name and one message, because what is wrong with a pair is
 * usually wrong with both.
 */
export function PairField({
  name,
  parts,
  helperText,
  error,
  uneven,
  narrow,
}: {
  /** What the two are together, for assistive technology: their own labels say it on screen. */
  name: string;
  parts: readonly [PairPart, PairPart];
  helperText?: string;
  error?: string;
  /** Give the first part twice the room. */
  uneven?: boolean;
  /** For two short numbers: a field's width says how long its answer is. */
  narrow?: boolean;
}) {
  return (
    <Fieldset aria-label={name} helperText={helperText} error={error}>
      <div className={cn('grid', uneven ? 'grid-cols-[2fr_1fr]' : 'grid-cols-2', narrow && 'sm:w-80')}>
        {parts.map((part, i) => (
          <div key={part.id} className={cn('min-w-0', i === 1 && '-ml-0.5')}>
            <Input
              id={part.id}
              label={part.label}
              value={part.value}
              inputMode={part.inputMode}
              spellCheck={false}
              autoComplete="off"
              onChange={(event) => part.onValueChange(event.target.value)}
              className={cn('relative min-h-11 focus:z-10', error && 'border-intent-danger')}
            />
          </div>
        ))}
      </div>
    </Fieldset>
  );
}

export interface Variable {
  id: string;
  name: string;
  value: string;
}

/**
 * Names and values, as many as there are. One row to a pair, and pasting the
 * lines of a `.env` file into a name makes a row of each. A name that says it
 * holds a secret has its value hidden until it is asked for.
 */
export function VariableRows({
  rows,
  onRowsChange,
  errorFor,
}: {
  rows: readonly Variable[];
  onRowsChange: (rows: Variable[]) => void;
  errorFor: (row: Variable) => string | undefined;
}) {
  const uid = useId();
  const next = useRef(0);
  const list = useRef<HTMLUListElement>(null);
  const add = useRef<HTMLButtonElement>(null);
  const [said, setSaid] = useState('');
  const [revealed, setRevealed] = useState<readonly string[]>([]);
  const make = (name = '', value = ''): Variable => ({ id: `${uid}${next.current++}`, name, value });
  const set = (id: string, change: Partial<Variable>) => onRowsChange(rows.map((row) => (row.id === id ? { ...row, ...change } : row)));

  function paste(event: ClipboardEvent<HTMLInputElement>, row: Variable) {
    const found = parseEnv(event.clipboardData.getData('text'));
    if (found.length === 0) return;
    event.preventDefault();
    const at = rows.findIndex((r) => r.id === row.id);
    const made = found.map((f) => make(f.name, f.value));
    // The row pasted into is filled when it is empty, and kept when it is not.
    onRowsChange([...rows.slice(0, row.name || row.value ? at + 1 : at), ...made, ...rows.slice(at + 1)]);
    setSaid(`${made.length} added`);
  }

  function remove(row: Variable) {
    onRowsChange(rows.filter((r) => r.id !== row.id));
    setSaid(`${row.name || 'Empty row'} removed`);
    add.current?.focus();
  }

  return (
    <div className="flex flex-col gap-4">
      {rows.length > 0 ? (
        <ul ref={list} className="m-0 flex list-none flex-col gap-3 p-0 sm:gap-0">
          {rows.map((row, i) => {
            const error = errorFor(row);
            const message = `${row.id}-error`;
            const secret = isSecret(row.name);
            const shown = !secret || revealed.includes(row.id);
            return (
              <li key={row.id} className="sm:-mt-0.5 sm:first:mt-0">
                <div className="grid grid-cols-[minmax(0,1fr)_2.75rem] sm:grid-cols-[2fr_3fr_2.75rem]">
                  <Input
                    id={row.id}
                    aria-label={`Name ${i + 1}`}
                    placeholder="NAME"
                    value={row.name}
                    spellCheck={false}
                    autoComplete="off"
                    aria-describedby={error ? message : undefined}
                    aria-invalid={error ? true : undefined}
                    onPaste={(event) => paste(event, row)}
                    onChange={(event) => set(row.id, { name: event.target.value })}
                    className={cn('relative min-h-11 font-bold focus:z-10', error && 'z-10 border-intent-danger')}
                  />
                  <div className="relative col-start-1 -mt-0.5 min-w-0 sm:col-start-2 sm:mt-0 sm:-ml-0.5">
                    <Input
                      type={shown ? 'text' : 'password'}
                      aria-label={`Value of ${row.name || `name ${i + 1}`}`}
                      placeholder="value"
                      value={row.value}
                      spellCheck={false}
                      autoComplete={secret ? 'new-password' : 'off'}
                      onChange={(event) => set(row.id, { value: event.target.value })}
                      className={cn('relative min-h-11 focus:z-10', secret && 'pr-20')}
                    />
                    {secret ? (
                      <button
                        type="button"
                        aria-pressed={shown}
                        aria-label={`Reveal ${row.name}`}
                        onClick={() => setRevealed((ids) => (shown ? ids.filter((id) => id !== row.id) : [...ids, row.id]))}
                        className="absolute inset-y-0.5 right-0.5 z-20 cursor-pointer border-0 bg-transparent px-3 font-sans text-sm text-content-secondary underline underline-offset-4 hover:text-content-primary"
                      >
                        {shown ? 'Hide' : 'Reveal'}
                      </button>
                    ) : null}
                  </div>
                  <button
                    type="button"
                    aria-label={`Remove ${row.name || `row ${i + 1}`}`}
                    onClick={() => remove(row)}
                    className="col-start-2 row-span-2 row-start-1 -ml-0.5 cursor-pointer border-2 border-edge-strong bg-surface-base font-mono text-lg text-content-secondary hover:bg-content-primary hover:text-surface-base sm:col-start-3 sm:row-span-1"
                  >
                    <span aria-hidden="true">&times;</span>
                  </button>
                </div>
                {error ? <p id={message} className="m-0 py-2 font-mono text-xs font-bold text-intent-danger">&gt; {error}</p> : null}
              </li>
            );
          })}
        </ul>
      ) : null}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <Button
          ref={add}
          type="button"
          size="sm"
          onClick={() => {
            const row = make();
            onRowsChange([...rows, row]);
            requestAnimationFrame(() => list.current?.querySelector<HTMLInputElement>('li:last-child input')?.focus());
          }}
        >
          Add a variable
        </Button>
        <p className="m-0 font-sans text-sm text-content-secondary">Or paste the lines of a .env file into a name.</p>
        <p role="status" className="sr-only">{said}</p>
      </div>
    </div>
  );
}

export interface Line {
  key: string;
  label: string;
  value: string;
  fallback: string;
  helperText: string;
  presets: readonly Preset[];
}

/**
 * Settings as lines to read, for a set that is checked far more than it is
 * changed. The ones that differ from their defaults are shown, and the rest are
 * named on one line. Pressing a line opens its field where it is.
 */
export function ReadLines({ lines, onValueChange }: { lines: readonly Line[]; onValueChange: (key: string, value: string) => void }) {
  const uid = useId();
  const [open, setOpen] = useState<string | null>(null);
  const [all, setAll] = useState(false);
  // What Escape puts back.
  const before = useRef('');
  // What is shown is decided when the page opens, so a line does not vanish while it is being edited.
  const [shown] = useState(() => lines.filter((line) => line.value !== line.fallback).map((line) => line.key));
  const isShown = (line: Line) => all || shown.includes(line.key) || line.value !== line.fallback;
  const rest = lines.filter((line) => !isShown(line));
  const focus = (id: string) => requestAnimationFrame(() => document.getElementById(id)?.focus());

  return (
    <div>
      <ul className="m-0 list-none p-0">
        {lines.filter(isShown).map((line) => {
          const field = `${uid}${line.key}`;
          const trigger = `${field}-line`;
          const close = () => {
            setOpen(null);
            focus(trigger);
          };
          return (
            <li key={line.key} className="border-b border-edge-subtle first:border-t">
              {open === line.key ? (
                <div
                  className="relative my-3 flex flex-col gap-4 border-2 border-edge-strong bg-surface-raised p-4 before:absolute before:inset-y-0 before:left-0 before:w-2 before:bg-accent-primary sm:pl-6"
                >
                  <PresetField
                    id={field}
                    label={line.label}
                    value={line.value}
                    onValueChange={(value) => onValueChange(line.key, value)}
                    presets={line.presets}
                    helperText={`${line.helperText}. The default is ${line.fallback}`}
                    wide
                    onKeyDown={(event) => {
                      if (event.key !== 'Escape' && event.key !== 'Enter') return;
                      event.preventDefault();
                      if (event.key === 'Escape') onValueChange(line.key, before.current);
                      close();
                    }}
                  />
                  <Button type="button" size="sm" className="self-start" onClick={close}>Done</Button>
                </div>
              ) : (
                <button
                  id={trigger}
                  type="button"
                  onClick={() => {
                    before.current = line.value;
                    setOpen(line.key);
                    focus(field);
                  }}
                  className="grid min-h-12 w-full cursor-pointer grid-cols-[minmax(0,1fr)_auto] items-center gap-x-6 border-0 bg-transparent px-0 py-2.5 text-left text-content-primary hover:bg-surface-raised sm:grid-cols-[10rem_minmax(0,1fr)_auto]"
                >
                  <span className="col-span-2 font-sans text-sm text-content-secondary sm:col-span-1">{line.label}</span>
                  <span className={cn('min-w-0 font-mono text-base break-words', line.value === line.fallback ? 'text-content-secondary' : 'font-bold')}>
                    {line.value || 'Not set'}
                  </span>
                  <span className="font-sans text-sm text-content-secondary underline underline-offset-4">Edit</span>
                </button>
              )}
            </li>
          );
        })}
      </ul>
      {rest.length > 0 ? (
        <button
          type="button"
          onClick={() => {
            const first = rest[0];
            setAll(true);
            if (first) focus(`${uid}${first.key}-line`);
          }}
          className="min-h-12 w-full cursor-pointer border-0 bg-transparent px-0 py-2.5 text-left font-sans text-sm text-content-secondary hover:text-content-primary"
        >
          <span className="mr-2 font-bold text-accent-primary">+ {rest.length} on {rest.length === 1 ? 'its default' : 'their defaults'}</span>
          {rest.map((line) => line.label.toLowerCase()).join(', ')}
        </button>
      ) : null}
    </div>
  );
}
