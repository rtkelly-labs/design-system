import { recipe } from '../lib/recipe';

// The open list of `Select` and `Combobox`, in a module of its own for the reason
// `floatingSurface.ts` is one. The closed trigger is `fieldControl`, so it matches the text
// controls; everything that only exists once the list is open is here. The
// highlighted row is an accent fill with inverse text and the chosen row
// carries an accent mark: selection devices in the sense
// `auditSelectionDevices` means, never a surface swap, and pairs
// `check:contrast` measures under `select.*`. (Comments inside the object
// literal would ship: esbuild keeps them there.)
export const optionList = recipe({
  slots: {
    trigger:
      'flex items-center justify-between gap-3 text-start data-[disabled]:cursor-not-allowed '
      + 'data-[disabled]:border-edge-subtle data-[disabled]:bg-surface-sunken data-[disabled]:text-content-muted',
    value: 'truncate data-[placeholder]:text-content-muted',
    icon: 'flex shrink-0 text-content-secondary',
    // No compositor layer at high pixel density — `floatingSurface.ts` has why.
    positioner: 'z-top will-change-auto!',
    popup:
      'min-w-[var(--anchor-width)] border-2 border-edge-strong bg-surface-raised type-body '
      + 'text-content-primary shadow-hard-md',
    list: 'max-h-[min(var(--available-height),20rem)] overflow-y-auto py-1',
    item:
      'group flex cursor-pointer items-center gap-2 px-3 py-2 select-none large-targets:min-h-11 '
      + 'data-[highlighted]:bg-[var(--field-accent)] data-[highlighted]:text-content-inverse '
      + 'data-[selected]:type-strong '
      // Forced colours drop the fill, and draw a plate behind the words of whatever puts it back.
      + 'forced-colors:data-[highlighted]:forced-color-adjust-none forced-colors:data-[highlighted]:bg-[Highlight] '
      + 'forced-colors:data-[highlighted]:text-[HighlightText] '
      + 'data-[disabled]:cursor-not-allowed data-[disabled]:text-content-muted',
    mark: 'w-[1.25em] shrink-0 text-[var(--field-accent)] group-data-[highlighted]:text-content-inverse forced-colors:group-data-[highlighted]:text-[HighlightText]',
    empty: 'px-3 py-2 text-content-muted',
    heading: 'px-3 pt-3 pb-1 type-label text-content-secondary',
  },
});

/** The options' type, at the step of the field they open from. Spelled out for Tailwind. */
export const TYPE = {
  inherit: 'text-control',
  xs: 'text-control-xs',
  sm: 'text-control-sm',
  md: 'text-control-md',
  lg: 'text-control-lg',
} as const;

/** The chevron at each step of the control scale. Spelled out for Tailwind. */
export const GLYPH = {
  inherit: 'size-control-glyph',
  xs: 'size-control-xs-glyph',
  sm: 'size-control-sm-glyph',
  md: 'size-control-md-glyph',
  lg: 'size-control-lg-glyph',
} as const;
