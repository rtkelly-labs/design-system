'use client';

import { forwardRef, useMemo, useState } from 'react';
import type { InputHTMLAttributes, RefObject } from 'react';
import { Combobox as BaseCombobox } from '@base-ui/react/combobox';
import { mergeProps } from '@base-ui/react/merge-props';
import { CheckIcon, ChevronDownIcon, CloseIcon } from '../icons';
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

export interface ComboboxProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, 'className' | 'size' | 'value' | 'defaultValue' | 'onChange' | 'list'>,
    FieldProps,
    LineFieldProps {
  /** The choices, in the order the list shows them. The same shape `Select` takes. */
  options: readonly SelectOption[];
  /** The chosen option's `value`, or `''` for none. Supplying it makes the field controlled; pair it with `onValueChange`. */
  value?: string;
  /** The option chosen at first, for an uncontrolled field. None when left out. */
  defaultValue?: string;
  /** Called with the newly chosen option's `value`, or `''` once the field is cleared. */
  onValueChange?: (value: string) => void;
  /** What the list says when nothing matches. */
  emptyText?: string;
}

/**
 * One of a long list, found by typing.
 *
 * `Select` with a text field in it. Reach for it once the list is too long to
 * read, about fifteen options: a repository, a country, a person. For fewer use
 * `Select`, and to let the reader give an answer that is not in the list use
 * `Input`: this field only ever holds one of its `options`, and text that is
 * not one is put back when the reader leaves.
 *
 * Typing narrows the list to labels that contain what was typed, whatever its
 * case or accents. The arrows move through it, Enter takes the highlighted
 * option, Escape closes it, and focus never leaves the text. Built on Base UI's
 * combobox, which submits the option's `value` under `name`.
 *
 * ```tsx
 * <Combobox label="Repository" name="repo" options={repositories} placeholder="Search repositories" />
 * ```
 */
export const Combobox = forwardRef<HTMLInputElement, ComboboxProps>(function Combobox(
  {
    label,
    error,
    helperText,
    options,
    /** Semantic accent for the focus border, the highlighted row and the chosen mark. */
    accent = 'primary',
    /** Merged onto the control itself, not the label-and-error group. */
    className,
    style,
    size,
    labelPlacement = 'above',
    value,
    defaultValue,
    onValueChange,
    emptyText = 'Nothing matches',
    name,
    form,
    disabled,
    readOnly,
    required,
    ...props
  },
  ref,
) {
  const portalTheme = usePortalThemeAttribute();
  const { trigger, root, sync } = usePortalType();
  const [input, attach] = usePopupRef(ref);
  const step = size ?? 'inherit';
  const field = fieldGroup({ holds: 2 });
  const styles = optionList();
  const byValue = useMemo(() => new Map(options.map((option) => [option.value, option])), [options]);
  // `''` is "nothing chosen", as on `Select`.
  const find = (one: string) => byValue.get(one) ?? null;
  // Held here and not by Base UI, which looks for the default once: the options may not have arrived yet.
  const [chosen, setChosen] = useState(defaultValue ?? '');

  return (
    <FieldFrame label={label} error={error} helperText={helperText} disabled={disabled} labelPlacement={labelPlacement}>
      <BaseCombobox.Root<SelectOption>
        items={options}
        name={name}
        form={form}
        disabled={disabled}
        readOnly={readOnly}
        required={required}
        value={find(value ?? chosen)}
        // A caller that builds its options as it renders gives new objects each time.
        isItemEqualToValue={(option, chosen) => option.value === chosen.value}
        autoHighlight
        onOpenChange={(open) => {
          if (open) sync();
        }}
        onValueChange={(next) => {
          setChosen(next?.value ?? '');
          onValueChange?.(next?.value ?? '');
        }}
      >
        <BaseCombobox.InputGroup ref={trigger as RefObject<HTMLDivElement | null>} data-slot="combobox" className={field.group()}>
          <BaseCombobox.Input
            ref={attach}
            data-slot="combobox-input"
            style={accentStyle(accent, style)}
            className={fieldControl({ invalid: Boolean(error), size: step }).control({ class: [field.input(), className] })}
            {...mergeProps<'input'>({ autoComplete: 'off', spellCheck: false }, props)}
            // Base UI clears the field on Escape once the list is closed, and keeps the key from the dialog round it.
            onKeyDown={(event) => {
              props.onKeyDown?.(event);
              if (event.key === 'Escape' && event.currentTarget.getAttribute('aria-expanded') !== 'true') event.preventBaseUIHandler();
            }}
          />
          <div className={field.buttons()}>
            <BaseCombobox.Clear data-slot="combobox-clear" aria-label="Clear" className={field.button()}>
              <CloseIcon className={GLYPH[step]} />
            </BaseCombobox.Clear>
            <BaseCombobox.Trigger data-slot="combobox-trigger" aria-label="Show options" className={field.button()}>
              <ChevronDownIcon className={GLYPH[step]} />
            </BaseCombobox.Trigger>
          </div>
        </BaseCombobox.InputGroup>
        <BaseCombobox.Portal>
          <BaseCombobox.Positioner
            ref={root}
            {...portalTheme}
            // The input, not the group: a caller can make it narrower.
            anchor={input}
            sideOffset={4}
            className={styles.positioner()}
          >
            <BaseCombobox.Popup data-slot="combobox-popup" style={accentStyle(accent)} className={styles.popup({ class: TYPE[step] })}>
              {/* Stays mounted while there are matches, as an empty live region has to, so the padding is on what it says. */}
              <BaseCombobox.Empty data-slot="combobox-empty">
                <div className={styles.empty()}>{emptyText}</div>
              </BaseCombobox.Empty>
              <BaseCombobox.List data-slot="combobox-list" className={styles.list({ class: 'data-[empty]:py-0' })}>
                {(option: SelectOption) => (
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
                )}
              </BaseCombobox.List>
            </BaseCombobox.Popup>
          </BaseCombobox.Positioner>
        </BaseCombobox.Portal>
      </BaseCombobox.Root>
    </FieldFrame>
  );
});
