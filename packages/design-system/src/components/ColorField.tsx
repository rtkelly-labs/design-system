'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { InputHTMLAttributes, RefAttributes } from 'react';
import { Field as BaseField } from '@base-ui/react/field';
import { PipetteIcon } from '../icons';
import { toHex } from '../theme/contrast';
import { cn } from '../lib/recipe';
import { Button } from './Button';
import { FieldFrame, accentStyle } from './fieldFrame';
import type { FieldProps } from './fieldFrame';
import { fieldControl } from './Input';
import { useMessages } from './LocaleProvider';
import { colorField as colorFieldMessages } from '../messages/en/controls';
import type { Labels } from '../messages/messages';

/** Not in TypeScript's DOM library, since only Chromium has it. */
interface EyeDropper {
  open(options: { signal: AbortSignal }): Promise<{ sRGBHex: string }>;
}
const eyeDropper = () => (window as { EyeDropper?: new () => EyeDropper }).EyeDropper;
const never = () => () => {};

export interface ColorFieldProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, 'className' | 'defaultValue' | 'onChange' | 'size' | 'type' | 'value'>, FieldProps {
  /** Words to use instead of this component's own, for this one alone (ADR 0024). */
  labels?: Labels<'colorField'>;
  /** What the field says, which while somebody types need not be a colour yet. `toHex(value)` is `null` until it is. */
  value: string;
  /** Called with what was typed, or with `#rrggbb` when a colour was picked. */
  onValueChange: (value: string) => void;
}

/**
 * A colour, to type, to choose, or to pick off the screen.
 *
 * The field takes hex, `rgb()` and `rgba()`. The well beside it shows the last
 * colour it could read and opens the browser's own picker. Where the browser
 * can pick a colour from anywhere on the screen, which today is Chromium, there
 * is a button for that too.
 *
 * It is for colours that are data: a label's, a calendar's, a brand's. The
 * colours of an interface are roles, and `nearestColors` finds the role nearest
 * to a colour.
 *
 * @example
 * ```tsx
 * <ColorField label="Label colour" value={color} onValueChange={setColor} error={toHex(color) ? undefined : 'Enter hex or rgb()'} />
 * ```
 */
export function ColorField(
  {
    ref,
    label,
    error,
    helperText,
    /** Semantic accent for the focus border. */
    accent = 'primary',
    value,
    onValueChange,
    /** Ignores the reader, and greys the label with the field. */
    disabled = false,
    /** Shows the colour, and refuses to change it. */
    readOnly = false,
    className,
    id,
    style,
    labels,
    ...props
  }: ColorFieldProps & RefAttributes<HTMLInputElement>,
) {
  const hex = toHex(value);
  // The well keeps its colour while another is typed.
  const [last, setLast] = useState(hex);
  if (hex && hex !== last) setLast(hex);
  const canPick = useSyncExternalStore(never, () => eyeDropper() !== undefined, () => false);
  const messages = useMessages('colorField', colorFieldMessages, labels);
  const name = label ?? props['aria-label'] ?? messages.name;
  const locked = disabled || readOnly;
  const picking = useRef<AbortController | null>(null);
  // Closes the picker if the field is locked or goes while it is open.
  useEffect(() => () => picking.current?.abort(), [locked]);
  const pick = async () => {
    const { signal } = (picking.current = new AbortController());
    const picked = await new (eyeDropper()!)().open({ signal }).catch(() => null);
    // Nothing after Escape, which leaves the colour as it was.
    if (picked && !signal.aborted) onValueChange(picked.sRGBHex);
  };
  const styles = fieldControl({ invalid: Boolean(error) });
  return (
    <FieldFrame label={label} error={error} helperText={helperText} disabled={disabled}>
      <div data-slot="color-field" className="flex gap-control">
        <input
          type="color"
          data-slot="color-field-well"
          aria-label={messages.choose({ name })}
          // Empty is the browser's own default, black.
          value={last ?? ''}
          disabled={locked}
          onChange={(event) => onValueChange(event.target.value)}
          className={cn(
            'h-control w-control shrink-0 cursor-pointer appearance-none border-2 border-edge-strong bg-transparent p-0 forced-color-adjust-none',
            'disabled:cursor-not-allowed',
            disabled && 'border-edge-subtle opacity-50',
            '[&::-moz-color-swatch]:border-0 [&::-webkit-color-swatch]:border-0 [&::-webkit-color-swatch-wrapper]:p-0',
          )}
        />
        <BaseField.Control
          ref={ref}
          id={id}
          data-slot="field-control"
          autoComplete="off"
          spellCheck={false}
          style={accentStyle(accent, style)}
          className={styles.control({ class: cn('min-w-0 flex-1', className) })}
          {...props}
          disabled={disabled}
          readOnly={readOnly}
          value={value}
          onValueChange={onValueChange}
        />
        {canPick && (
          <Button type="button" square aria-label={messages.pick({ name })} disabled={locked} onClick={pick}>
            <PipetteIcon size="sm" />
          </Button>
        )}
      </div>
    </FieldFrame>
  );
}
