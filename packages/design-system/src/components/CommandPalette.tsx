'use client';

import { forwardRef, useMemo, useRef } from 'react';
import type { ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { Autocomplete } from '@base-ui/react/autocomplete';
import { recipe } from '../lib/recipe';
import { fieldControl } from './Input';
import { Modal } from './Modal';
import type { ModalProps } from './Modal';
import { Spinner } from './Spinner';
import { useMessages } from './LocaleProvider';
import { commandPalette as commandPaletteMessages } from '../messages/en/controls';
import type { Labels } from '../messages/messages';

export interface Command {
  /** Unique in the palette. */
  id: string;
  /** What it does or where it goes, as the reader would say it: "Open settings". */
  label: string;
  /** The heading it is listed under. Groups come in the order they are first met. */
  group?: string;
  /** Other words that find it: "dark light colour" for a theme. */
  keywords?: string;
  /** A glyph before the label. Decoration. */
  icon?: ReactNode;
  /** The keys that do the same without the palette, each drawn as a key. Shown only: bind them yourself. */
  shortcut?: readonly string[];
  /** Shown, and cannot be run. */
  disabled?: boolean;
  /** Runs it. The palette has closed by then, so this can open a dialog or change the page. */
  onSelect?: () => void;
}

export interface CommandPaletteProps extends Omit<ModalProps, 'title' | 'children' | 'footer' | 'initialFocus' | 'closeOnBackdropClick' | 'onSelect'> {
  /** What can be done, in the order to show it before anything is typed. */
  commands: readonly Command[];
  /** Called with the command chosen, after its own `onSelect`. For a list that is all one kind, such as pages. */
  onSelect?: (command: Command) => void;
  /** The dialog's title. The `title` message when left out. */
  title?: string;
  /** Shown in the empty field, and its accessible name. The `placeholder` message when left out. */
  placeholder?: string;
  /** What the list says when nothing matches. The `empty` message when left out. */
  emptyText?: string;
  /** Commands are still on their way. Those already given can be used. */
  loading?: boolean;
  /**
   * Words to use instead of this component's own, for this one alone (ADR 0024). The dialog it is drawn in reads its
   * own words from the same object.
   */
  labels?: Labels<'commandPalette'> & Labels<'modal'>;
}

interface CommandGroup {
  value: string;
  items: Command[];
}

const palette = recipe({
  slots: {
    popup: 'max-w-2xl',
    list: 'mt-3 max-h-[50vh] overflow-y-auto',
    heading: 'px-3 pt-3 pb-1 type-group text-content-muted',
    // The highlight is `Menu`'s and `Select`'s: the accent fill with the inverse ink.
    item:
      'group flex min-h-control cursor-pointer items-center gap-3 px-3 py-1.5 type-data text-content-primary select-none '
      + 'data-[highlighted]:bg-accent-primary data-[highlighted]:text-content-inverse '
      + 'data-[disabled]:cursor-not-allowed data-[disabled]:text-content-muted '
      + 'data-[disabled]:data-[highlighted]:bg-surface-base data-[disabled]:data-[highlighted]:text-content-muted '
      + 'forced-colors:data-[highlighted]:forced-color-adjust-none '
      + 'forced-colors:data-[highlighted]:bg-[Highlight] forced-colors:data-[highlighted]:text-[HighlightText]',
    icon: 'flex shrink-0 items-center',
    label: 'min-w-0 flex-1',
    keys: 'flex shrink-0 gap-1',
    key: 'border border-current px-1.5 type-note',
    status: 'flex items-center gap-2 px-3 pt-4 text-content-muted',
    hints: 'm-0 flex flex-wrap gap-x-4 gap-y-1 type-note text-content-secondary',
  },
});

function grouped(commands: readonly Command[]): CommandGroup[] {
  const groups = new Map<string, Command[]>();
  for (const command of commands) {
    const name = command.group ?? '';
    const group = groups.get(name);
    if (group) group.push(command);
    else groups.set(name, [command]);
  }
  return Array.from(groups, ([value, items]) => ({ value, items }));
}

/**
 * Everything the reader can do or go to, in one list found by typing.
 *
 * A `Modal` that opens in its field. Each word typed has to be somewhere in a
 * command's label, group or `keywords`, in any order; the arrows move, Enter
 * runs the highlighted command, and Escape closes the palette and puts focus
 * back where it was. Focus stays in the field throughout.
 *
 * It binds no key of its own, because the document is yours: open it from your
 * own handler for `⌘K`, and from a button too, or a touch reader has no way in.
 * It is a second way to each command, never the only one. To choose a value for
 * a form use `Combobox`.
 *
 * ```tsx
 * <CommandPalette
 *   open={open}
 *   onOpenChange={setOpen}
 *   commands={[
 *     { id: 'new', label: 'New project', group: 'Projects', shortcut: ['N'], onSelect: create },
 *     { id: 'settings', label: 'Open settings', group: 'Go to', keywords: 'preferences', onSelect: openSettings },
 *   ]}
 * />
 * ```
 */
export const CommandPalette = forwardRef<HTMLDivElement, CommandPaletteProps>(function CommandPalette(
  {
    open,
    onOpenChange,
    commands,
    onSelect,
    title: givenTitle,
    placeholder: givenPlaceholder,
    emptyText,
    loading = false,
    className,
    labels,
    ...props
  },
  ref,
) {
  const messages = useMessages('commandPalette', commandPaletteMessages, labels);
  const title = givenTitle ?? messages.title;
  const placeholder = givenPlaceholder ?? messages.placeholder;
  const input = useRef<HTMLInputElement>(null);
  const styles = palette();
  const groups = useMemo(() => grouped(commands), [commands]);
  const { contains } = Autocomplete.useFilter({ sensitivity: 'base' });
  const matches = ({ label, group = '', keywords = '' }: Command, query: string) =>
    query.trim().split(/\s+/).every((word) => contains(`${label} ${group} ${keywords}`, word));

  const run = (command: Command) => {
    // At once, so a command finds the page as it is without the palette.
    flushSync(() => onOpenChange(false));
    command.onSelect?.();
    onSelect?.(command);
  };

  return (
    <Modal
      ref={ref}
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      labels={labels}
      initialFocus={input}
      data-slot="command-palette"
      className={styles.popup({ class: className })}
      footer={
        <p data-slot="command-palette-hints" className={styles.hints()}>
          <span><kbd>↑</kbd> <kbd>↓</kbd> {messages.hintMove}</span>
          <span><kbd>{messages.keyEnter}</kbd> {messages.hintRun}</span>
          <span><kbd>{messages.keyEscape}</kbd> {messages.hintClose}</span>
        </p>
      }
      {...props}
    >
      <Autocomplete.Root
        open
        inline
        items={groups}
        filter={matches}
        itemToStringValue={(command) => command.label}
        autoHighlight="always"
        keepHighlight
      >
        <Autocomplete.Input
          ref={input}
          aria-label={placeholder}
          placeholder={placeholder}
          autoComplete="off"
          spellCheck={false}
          data-slot="command-palette-input"
          className={fieldControl().control()}
        />
        {/* Both stay mounted: a live region has to be in the page before what it says is. */}
        <Autocomplete.Status data-slot="command-palette-status">
          {loading ? <div className={styles.status()}><Spinner size="sm" label="" aria-hidden="true" /> {messages.loading}</div> : null}
        </Autocomplete.Status>
        <Autocomplete.Empty data-slot="command-palette-empty">
          {loading ? null : <div className={styles.status()}>{emptyText ?? messages.empty}</div>}
        </Autocomplete.Empty>
        <Autocomplete.List aria-label={title} data-slot="command-palette-list" className={styles.list()}>
          {(group: CommandGroup) => (
            <Autocomplete.Group key={group.value} items={group.items} data-slot="command-palette-group">
              {group.value ? <Autocomplete.GroupLabel className={styles.heading()}>{group.value}</Autocomplete.GroupLabel> : null}
              <Autocomplete.Collection>
                {(command: Command) => (
                  <Autocomplete.Item
                    key={command.id}
                    value={command}
                    disabled={command.disabled}
                    data-slot="command-palette-item"
                    className={styles.item()}
                    onClick={() => run(command)}
                  >
                    {command.icon ? <span aria-hidden="true" className={styles.icon()}>{command.icon}</span> : null}
                    <span className={styles.label()}>{command.label}</span>
                    {command.shortcut ? (
                      <span className={styles.keys()}>
                        {command.shortcut.map((key) => <kbd key={key} className={styles.key()}>{key}</kbd>)}
                      </span>
                    ) : null}
                  </Autocomplete.Item>
                )}
              </Autocomplete.Collection>
            </Autocomplete.Group>
          )}
        </Autocomplete.List>
      </Autocomplete.Root>
    </Modal>
  );
});
