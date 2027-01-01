import { recipe } from '../lib/recipe';

// A field with buttons in its right-hand end: `Combobox` and `DatePicker`.
//
// The input is `fieldControl`'s own box at its full width, so its edge, focus
// ring and disabled ground are an `Input`'s, and a caller's ref, class and
// props all reach one element. The buttons lie over the padding kept for them:
// they follow the input and are drawn back over its end, so they stay on it when
// a caller makes it narrower.
// Not exported from the package, for the reason `floatingSurface.ts` gives.
export const fieldGroup = recipe({
  slots: {
    group: 'group/field flex w-full',
    input: 'min-w-0',
    buttons: 'flex shrink-0 justify-end',
    button:
      'flex cursor-pointer items-center justify-center border-0 bg-transparent px-2.5 py-0 text-content-secondary '
      + '[--ds-focus-offset:-2px] hover:text-content-primary disabled:cursor-not-allowed disabled:text-content-muted',
  },
  variants: {
    /** How many there is room for. The side is the group's, where the buttons are: a caller's `dir` is the input's alone. */
    holds: {
      1: { input: 'group-not-rtl/field:pr-10 group-rtl/field:pl-10', buttons: '-ms-10 w-10' },
      2: { input: 'group-not-rtl/field:pr-20 group-rtl/field:pl-20', buttons: '-ms-20 w-20' },
    },
  },
});
