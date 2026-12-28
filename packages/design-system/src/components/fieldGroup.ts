import { recipe } from '../lib/recipe';

// A field with buttons in its right-hand end: `Combobox` and `DatePicker`.
//
// The input is `fieldControl`'s own box at its full width, so its edge, focus
// ring and disabled ground are an `Input`'s, and a caller's ref, class and
// props all reach one element. The buttons lie over the padding kept for them.
// Not exported from the package, for the reason `floatingSurface.ts` gives.
export const fieldGroup = recipe({
  slots: {
    group: 'relative w-full',
    input: '',
    buttons: 'absolute inset-y-0 right-0 flex',
    button:
      'flex cursor-pointer items-center justify-center border-0 bg-transparent px-2.5 py-0 text-content-secondary '
      + '[--ds-focus-offset:-2px] hover:text-content-primary disabled:cursor-not-allowed disabled:text-content-muted',
  },
  variants: {
    /** How many there is room for. */
    holds: { 1: { input: 'pr-10' }, 2: { input: 'pr-20' } },
  },
});
