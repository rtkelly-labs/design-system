import { extendTailwindMerge } from 'tailwind-merge';
import { createTV } from 'tailwind-variants/lite';
import { CONTROL_SIZES } from '../theme/media';
import { TYPE_ROLES } from '../theme/type';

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
 * ## Two libraries, one job each
 *
 * Knowing which utilities conflict is `tailwind-merge`. Choosing the classes,
 * from slots and variants, is `tailwind-variants`. It is imported from `/lite`,
 * which has no merger of its own and takes ours: the entry that accepts a merge
 * config, `/config`, ships the conflict table twice and is about double the
 * size, on the path of every component.
 *
 * Neither is part of this package's vocabulary or its public types: nothing
 * else names them, so replacing either is an edit to this file.
 */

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

const merge = extendTailwindMerge<'type-role' | 'type-strength'>(mergeConfig);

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
 * A component of one element gives `base` in place of `slots`, and the recipe
 * returns its class string. `extend` starts from another recipe's slots and
 * variants. Later classes win: the slot, its variants in the order they are
 * written, the compound variants, then the caller's.
 *
 * Deliberately not re-exported from the package entrypoint: it is how the
 * components are written, and its type comes from the library, so exporting it
 * would put that library into the published `.d.ts`.
 */
export const recipe = createTV({ twMerge: merge });

/** Anything accepted as a class: strings, falsy values, arrays, or nested ones. */
export type ClassInput = string | number | null | undefined | false | ClassInput[];

/**
 * Join class names, resolving Tailwind conflicts so the last value wins.
 *
 * For one-off composition outside a recipe — and for consumers building their
 * own components on this system, which is why the signature is written out here
 * rather than inherited from the library. Same merge config as `recipe`, so a
 * control class composed with `cn` resolves the way it does inside a recipe.
 */
export function cn(...inputs: ClassInput[]): string {
  // The merger skips a number, which its types do not say.
  return merge(...(inputs as Parameters<typeof merge>));
}
