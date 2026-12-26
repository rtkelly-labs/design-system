/**
 * The style recipe builder every component uses.
 *
 * A *recipe* is the set of class strings one component needs: a base, one entry
 * per element it renders (a "slot"), and the variants that switch between them.
 * `src/components/Input.tsx` is the worked example.
 *
 * ## Why a builder at all
 *
 * Components used to compose classes by appending the consumer's `className` to
 * the end of a template string. That does nothing. Tailwind decides which of two
 * conflicting utilities wins by **CSS source order**, not by the order they
 * appear in the class attribute — so a consumer passing `bg-surface-raised` to a
 * component whose base is `bg-surface-base` got whichever the stylesheet
 * happened to emit later. Every `className` prop in this package was unreliable
 * in exactly that way.
 *
 * A recipe resolves conflicts before the class string reaches the DOM, so the
 * caller's value genuinely wins. That is a correctness fix, not an ergonomic one.
 *
 * ## The engine is an implementation detail
 *
 * `tailwind-variants` is what currently builds these, chosen because most
 * components here style more than one element — a field is a label, a control
 * and a message — and the alternatives model one element per recipe. It is not
 * part of this package's vocabulary or its public types: components import
 * `recipe` from here, and nothing downstream names the library. Swapping it is
 * then an edit to this file rather than to thirty components.
 */

import { createTV, cnMerge } from 'tailwind-variants';
import { CONTROL_SIZES } from '../theme/media';
import { TYPE_ROLES } from '../theme/type';

/**
 * Almost nothing needs declaring here, which is worth knowing before anyone
 * adds to it: the class merger classifies our semantic tokens correctly with no
 * configuration at all. `bg-surface-raised` beats `bg-surface-base`,
 * `text-accent-primary` beats `text-content-primary`, and — the case that
 * actually matters — a colour and a size in the same `text-*` position are
 * recognised as different properties, so `text-content-primary text-sm`
 * survives intact.
 *
 * The hard shadows are the exception. `shadow-hard-md` is read as a custom
 * shadow value while `shadow-none` is read as box-shadow, so without this the
 * two would both survive and the CSS would arbitrate — meaning `shadow-none`
 * could not reliably clear a hard shadow. Declaring the scale puts them in one
 * group.
 *
 * The control scale (ADR 0011) is the second. The merger does not know
 * `control-md` is a size, so `text-control-md` was read as a *colour* and
 * dropped beside `text-content-primary`, and a caller's `h-8` did not replace
 * `h-control-md` but raced it in CSS. Naming the steps as spacing and as font
 * sizes puts each in its right group.
 *
 * Not exported from the package: it describes the merger's config format, which
 * is exactly the detail this module exists to contain.
 */
const CONTROL_STEPS = CONTROL_SIZES.map((size) => `control-${size}`);
/** The inherited step (ADR 0012) beside the named ones: `h-control`, `text-control`. */
const CONTROL_KEYS = ['control', ...CONTROL_STEPS];

/** The type roles (ADR 0017): a later role replaces an earlier one, and any font, size or weight before it. */
const TYPE_ROLE_NAMES = Object.keys(TYPE_ROLES);

const mergeConfig = {
  extend: {
    classGroups: { 'type-role': [{ type: TYPE_ROLE_NAMES }], 'type-strength': [{ type: ['normal', 'strong'] }] },
    conflictingClassGroups: {
      'type-role': ['type-strength', 'font-family', 'font-size', 'font-weight', 'leading', 'tracking', 'text-transform'],
      'type-strength': ['font-weight'],
      'font-weight': ['type-strength'],
    },
    theme: {
      spacing: [...CONTROL_KEYS, ...CONTROL_KEYS.map((step) => `${step}-glyph`)],
      text: CONTROL_KEYS,
      shadow: [
        'hard-sm',
        'hard-md',
        'hard-lg',
        // The role-named hard shadows belong in the same group: a card that
        // sets `shadow-hard-accent-primary` on hover still needs
        // `shadow-none` to be able to clear it.
        'hard-accent-primary',
        'hard-accent-secondary',
        'hard-accent-tertiary',
        'hard-accent-quiet',
        'hard-intent-info',
        'hard-intent-success',
        'hard-intent-warning',
        'hard-intent-danger',
      ],
    },
  },
} as const;

/**
 * Build a component's styles.
 *
 * ```ts
 * const field = recipe({
 *   slots: { root: 'flex flex-col', label: 'text-xs uppercase' },
 *   variants: { invalid: { true: { label: 'text-intent-danger' } } },
 * });
 *
 * const styles = field({ invalid: true });
 * <label className={styles.label({ class: className })} />
 * ```
 *
 * Deliberately not re-exported from the package entrypoint. Its type comes from
 * the underlying library, so exporting it would put that library back into the
 * published `.d.ts` and make it a breaking change to replace.
 */
export const recipe = createTV({ twMergeConfig: mergeConfig });

/** Anything accepted as a class: strings, falsy values, arrays, or nested ones. */
export type ClassInput = string | number | null | undefined | false | ClassInput[];

/**
 * Join class names, resolving Tailwind conflicts so the last value wins.
 *
 * For one-off composition outside a recipe — and for consumers building their
 * own components on this system, which is why the signature is written out here
 * rather than inherited from the library.
 */
export function cn(...inputs: ClassInput[]): string {
  // The underlying merger returns `undefined` when everything is filtered out.
  // A `className` of `undefined` is legal in React but awkward to compose with,
  // so this narrows to a string — which is also why the signature is written
  // here rather than inherited. Same merge config as `recipe`, so a control
  // class composed with `cn` resolves the way it does inside a recipe.
  return cnMerge(...(inputs as Parameters<typeof cnMerge>))({ twMergeConfig: mergeConfig }) ?? '';
}
