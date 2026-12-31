'use client';

import { forwardRef, useMemo, useRef, useState } from 'react';
import type { InputHTMLAttributes, ReactNode, RefObject } from 'react';
import { Combobox as BaseCombobox } from '@base-ui/react/combobox';
import { mergeProps } from '@base-ui/react/merge-props';
import { useControllableState } from '../hooks/useControllableState';
import { CheckIcon, ChevronDownIcon, CloseIcon } from '../icons';
import { recipe } from '../lib/recipe';
import { usePopupRef } from './dialogPopupRef';
import { FieldFrame, accentStyle } from './fieldFrame';
import { fieldControl } from './Input';
import { fieldGroup } from './fieldGroup';
import { GLYPH, TYPE, optionList } from './optionList';
import { usePortalThemeAttribute } from './portalTheme';
import { usePortalType } from './portalType';
import type { FieldProps } from './fieldFrame';
import type { LineFieldProps } from './Input';
import type { SelectOption } from './Select';
import { useMessages } from './LocaleProvider';
import { combobox as comboboxMessages } from '../messages/en/controls';
import type { Labels } from '../messages/messages';

export interface ComboboxOption extends SelectOption {
  /** The heading it is listed under. Groups come in the order their first options do, and options with none have no heading. */
  group?: string;
}

interface ComboboxSharedProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, 'className' | 'size' | 'value' | 'defaultValue' | 'onChange' | 'list'>,
    FieldProps,
    LineFieldProps {
  /** The choices, in the order the list shows them. The same shape `Select` takes, and each can name a `group`. */
  options: readonly ComboboxOption[];
  /** What the list says when nothing matches. The `empty` message when left out. */
  emptyText?: string;
  /**
   * Called with what is typed, to fetch `options` that match it, and with `''`
   * for the ones to start from. Supplying it stops the field narrowing the list
   * itself. Wait for a pause in the typing before asking a server, and drop an
   * answer that a later one has overtaken.
   */
  onSearch?: (text: string) => void;
  /** Options are being fetched. The list says so above the ones it had, and Enter takes nothing until they come. */
  loading?: boolean;
  /** What the list says while `loading`. The `loading` message when left out. */
  loadingText?: string;
  /** Words to use instead of this component's own, for this one alone (ADR 0024). */
  labels?: Labels<'combobox'>;
}

export interface ComboboxProps extends ComboboxSharedProps {
  /** The chosen option's `value`, or `''` for none. Supplying it makes the field controlled; pair it with `onValueChange`. */
  value?: string;
  /** The option chosen at first, for an uncontrolled field. None when left out. */
  defaultValue?: string;
  /** Called with the newly chosen option's `value`, or `''` once the field is cleared. */
  onValueChange?: (value: string) => void;
}

export interface MultiComboboxProps extends ComboboxSharedProps {
  /** The chosen options' `value`s, in the order they were chosen. Supplying it makes the field controlled; pair it with `onValueChange`. */
  value?: readonly string[];
  /** The options chosen at first, for an uncontrolled field. None when left out. */
  defaultValue?: readonly string[];
  /** Called with every chosen option's `value` whenever one is added or taken away. */
  onValueChange?: (value: string[]) => void;
}

const chips = recipe({
  slots: {
    root: 'flex w-full min-w-0 flex-col gap-1.5',
    list: 'flex flex-wrap gap-1.5',
    chip:
      'inline-flex min-w-0 max-w-full items-center border border-edge-default bg-surface-raised pl-2 type-note text-content-primary '
      + '[--ds-focus-offset:0px] data-[disabled]:border-edge-subtle data-[disabled]:text-content-muted',
    text: 'min-w-0 truncate py-1',
    remove:
      'flex size-7 shrink-0 cursor-pointer items-center justify-center border-0 bg-transparent p-0 text-content-secondary '
      + '[--ds-focus-offset:-2px] hover:text-content-primary data-[disabled]:cursor-not-allowed data-[disabled]:text-content-muted '
      + 'touch-targets:size-11',
  },
});

/** Options under their headings, for a list that has any. */
interface Group {
  label: string;
  items: ComboboxOption[];
}

function inGroups(options: readonly ComboboxOption[]): Group[] | null {
  if (!options.some((option) => option.group)) return null;
  const groups = new Map<string, Group>();
  for (const option of options) {
    const label = option.group ?? '';
    const group = groups.get(label);
    if (group) group.items.push(option);
    else groups.set(label, { label, items: [option] });
  }
  return [...groups.values()];
}

interface ComboboxFrameProps extends ComboboxSharedProps {
  slot: string;
  multiple: boolean;
  chosen: readonly string[];
  onChoose: (values: string[]) => void;
}

/** What `Combobox` and `MultiCombobox` share, which is all but how many can be chosen. */
const ComboboxFrame = forwardRef<HTMLInputElement, ComboboxFrameProps>(function ComboboxFrame(
  {
    slot,
    multiple,
    chosen,
    onChoose,
    label,
    error,
    helperText,
    options,
    accent = 'primary',
    className,
    style,
    size,
    labelPlacement = 'above',
    emptyText,
    onSearch,
    loading = false,
    loadingText,
    labels,
    name,
    form,
    disabled,
    readOnly,
    required,
    ...props
  },
  ref,
) {
  const messages = useMessages('combobox', comboboxMessages, labels);
  const portalTheme = usePortalThemeAttribute();
  const { trigger, root, sync } = usePortalType();
  const [input, attach] = usePopupRef(ref);
  const step = size ?? 'inherit';
  const field = fieldGroup({ holds: 2 });
  const styles = optionList();
  const chip = chips();
  const byValue = useMemo(() => new Map(options.map((option) => [option.value, option])), [options]);
  const groups = useMemo(() => inGroups(options), [options]);
  // A chosen option keeps its label once a search has taken it off the list.
  const [known, setKnown] = useState<ReadonlyMap<string, ComboboxOption>>(new Map());
  const news = chosen.flatMap((one) => {
    const option = byValue.get(one);
    return option && option.label !== known.get(one)?.label ? [option] : [];
  });
  if (news.length > 0) setKnown(new Map([...known, ...news.map((option) => [option.value, option] as const)]));
  const find = (one: string) => byValue.get(one) ?? known.get(one);

  const [open, setOpen] = useState(false);
  const tabbed = useRef(false);

  // What `options` were last asked for. They start as the ones for nothing typed.
  const asked = useRef('');
  const ask = (text: string) => {
    if (text === asked.current) return;
    asked.current = text;
    onSearch?.(text);
  };

  const changeOpen = (next: boolean) => {
    setOpen(next);
    if (next) sync();
    else ask('');
  };

  const item = (option: ComboboxOption) => (
    <BaseCombobox.Item
      key={option.value}
      value={option}
      disabled={option.disabled}
      data-slot="combobox-item"
      className={styles.item()}
    >
      <span aria-hidden="true" className={styles.mark()}>
        <BaseCombobox.ItemIndicator><CheckIcon /></BaseCombobox.ItemIndicator>
      </span>
      {option.label}
    </BaseCombobox.Item>
  );

  const control = (
    <BaseCombobox.InputGroup ref={trigger as RefObject<HTMLDivElement | null>} data-slot={slot} className={field.group()}>
      <BaseCombobox.Input
        ref={attach}
        data-slot="combobox-input"
        style={accentStyle(accent, style)}
        className={fieldControl({ invalid: Boolean(error), size: step }).control({ class: [field.input(), className] })}
        {...mergeProps<'input'>({ autoComplete: 'off', spellCheck: false }, props)}
        // Base UI clears the field on Escape once the list is closed, and keeps the key from the dialog round it.
        onKeyDown={(event) => {
          props.onKeyDown?.(event);
          tabbed.current = event.key === 'Tab';
          if (event.key === 'Escape' && !open) event.preventBaseUIHandler();
          // The options still listed answer the text before this one, and Enter would take the first of them.
          if (event.key === 'Enter' && open && loading) {
            event.preventDefault();
            event.preventBaseUIHandler();
          }
        }}
        // Base UI closes the list when focus lands on something else, and Tab from the last control lands on nothing.
        onBlur={(event) => {
          props.onBlur?.(event);
          if (tabbed.current && !event.relatedTarget) changeOpen(false);
        }}
      />
      <div className={field.buttons()}>
        <BaseCombobox.Clear data-slot="combobox-clear" aria-label={multiple ? messages.clearAll : messages.clear} className={field.button()}>
          <CloseIcon className={GLYPH[step]} />
        </BaseCombobox.Clear>
        <BaseCombobox.Trigger
          data-slot="combobox-trigger"
          aria-label={messages.showOptions}
          className={field.button()}
          // Base UI leaves a list open that the arrow keys opened, and hides the field from a screen reader.
          onMouseDown={(event) => {
            if (!open || event.button !== 0) return;
            event.preventBaseUIHandler();
            event.preventDefault();
            changeOpen(false);
          }}
        >
          <ChevronDownIcon className={GLYPH[step]} />
        </BaseCombobox.Trigger>
      </div>
    </BaseCombobox.InputGroup>
  );

  // A value whose option has not come is shown as itself, so choosing another does not lose it.
  const several = multiple ? chosen.map((one) => find(one) ?? { label: one, value: one }) : [];

  return (
    <FieldFrame label={label} error={error} helperText={helperText} disabled={disabled} labelPlacement={labelPlacement}>
      <BaseCombobox.Root<ComboboxOption, boolean>
        items={groups ?? options}
        multiple={multiple}
        // The caller's search has narrowed them already.
        filter={onSearch ? null : undefined}
        name={name}
        form={form}
        disabled={disabled}
        readOnly={readOnly}
        required={required}
        value={multiple ? several : find(chosen[0] ?? '') ?? null}
        // A caller that builds its options as it renders gives new objects each time.
        isItemEqualToValue={(option, other) => option.value === other.value}
        autoHighlight
        open={open}
        onOpenChange={changeOpen}
        onInputValueChange={(text, { reason }) => {
          if (reason === 'input-change' || text === '') ask(text);
        }}
        onValueChange={(next) => {
          const now = Array.isArray(next) ? next : next ? [next] : [];
          // Before the list closes, which can put back options that do not hold this one.
          setKnown((before) => new Map([...before, ...now.map((option) => [option.value, option] as const)]));
          onChoose(now.map((option) => option.value));
        }}
      >
        {multiple ? (
          <BaseCombobox.Chips data-slot="combobox-chosen" className={chip.root()}>
            {control}
            {several.length > 0 && (
              <div data-slot="combobox-chips" className={chip.list()}>
                {several.map((option) => (
                  <BaseCombobox.Chip key={option.value} aria-label={option.label} data-slot="combobox-chip" className={chip.chip()}>
                    <span className={chip.text()}>{option.label}</span>
                    <BaseCombobox.ChipRemove aria-label={messages.remove(option.label)} data-slot="combobox-chip-remove" className={chip.remove()}>
                      <CloseIcon size="sm" />
                    </BaseCombobox.ChipRemove>
                  </BaseCombobox.Chip>
                ))}
              </div>
            )}
          </BaseCombobox.Chips>
        ) : control}
        <BaseCombobox.Portal>
          <BaseCombobox.Positioner
            ref={root}
            {...portalTheme}
            // The input, not the group: a caller can make it narrower.
            anchor={input}
            sideOffset={4}
            className={styles.positioner()}
          >
            <BaseCombobox.Popup
              data-slot="combobox-popup"
              aria-busy={loading || undefined}
              style={accentStyle(accent)}
              className={styles.popup({ class: TYPE[step] })}
            >
              {/* Both stay mounted, as an empty live region has to, so the padding is on what they say. */}
              <BaseCombobox.Status data-slot="combobox-status">
                {loading && <div className={styles.empty()}>{loadingText ?? messages.loading}</div>}
              </BaseCombobox.Status>
              <BaseCombobox.Empty data-slot="combobox-empty">
                {!loading && <div className={styles.empty()}>{emptyText ?? messages.empty}</div>}
              </BaseCombobox.Empty>
              <BaseCombobox.List data-slot="combobox-list" className={styles.list({ class: 'data-[empty]:py-0' })}>
                {groups
                  ? (group: Group): ReactNode => (
                    <BaseCombobox.Group key={group.label} items={group.items} data-slot="combobox-group">
                      {group.label && (
                        <BaseCombobox.GroupLabel data-slot="combobox-group-label" className={styles.heading()}>{group.label}</BaseCombobox.GroupLabel>
                      )}
                      <BaseCombobox.Collection>{item}</BaseCombobox.Collection>
                    </BaseCombobox.Group>
                  )
                  : item}
              </BaseCombobox.List>
            </BaseCombobox.Popup>
          </BaseCombobox.Positioner>
        </BaseCombobox.Portal>
      </BaseCombobox.Root>
    </FieldFrame>
  );
});

/**
 * One of a long list, found by typing.
 *
 * `Select` with a text field in it. Reach for it once the list is too long to
 * read, about fifteen options: a repository, a country, a person. For fewer use
 * `Select`, for several answers `MultiCombobox`, and to let the reader give an
 * answer that is not in the list use `Input`: this field only ever holds one of
 * its `options`, and text that is not one is put back when the reader leaves.
 *
 * Typing narrows the list to labels that contain what was typed, whatever its
 * case or accents. For a list too long to send, `onSearch` says what was typed
 * and the caller gives the `options` that match. The arrows move through the
 * list, Enter takes the highlighted option, Escape closes it, and focus never
 * leaves the text. Built on Base UI's combobox, which submits the option's
 * `value` under `name`.
 *
 * ```tsx
 * <Combobox label="Repository" name="repo" options={repositories} placeholder="Search repositories" />
 * ```
 */
export const Combobox = forwardRef<HTMLInputElement, ComboboxProps>(function Combobox({ value, defaultValue = '', onValueChange, ...props }, ref) {
  // Held here and not by Base UI, which looks for the default once: the options may not have arrived yet.
  const [chosen, setChosen] = useControllableState(value, defaultValue, onValueChange);
  return (
    <ComboboxFrame
      ref={ref}
      slot="combobox"
      multiple={false}
      // `''` is "nothing chosen", as on `Select`.
      chosen={chosen ? [chosen] : []}
      onChoose={([next = '']) => setChosen(next)}
      {...props}
    />
  );
});

/**
 * Several of a long list, found by typing.
 *
 * `Combobox` that takes any number: the reviewers of a change, the regions of a
 * rollout. What is chosen is listed under the field, each with a button to take
 * it away. For a few choices use `Checkbox`es, which show them all at once.
 *
 * Enter adds the highlighted option, or takes it away if it is chosen. In an
 * empty field Backspace takes away the last one, and the left arrow goes to
 * what is chosen, where Backspace takes away the one it is on. Each `value` is
 * submitted under the same `name`.
 *
 * ```tsx
 * <MultiCombobox label="Reviewers" name="reviewer" options={people} defaultValue={['ada']} />
 * ```
 */
export const MultiCombobox = forwardRef<HTMLInputElement, MultiComboboxProps>(function MultiCombobox(
  { value, defaultValue = [], onValueChange, ...props },
  ref,
) {
  const [chosen, setChosen] = useControllableState<readonly string[], string[]>(value, defaultValue, onValueChange);
  return <ComboboxFrame ref={ref} slot="multi-combobox" multiple chosen={chosen} onChoose={setChosen} {...props} />;
});
