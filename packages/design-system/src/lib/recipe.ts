import { extendTailwindMerge } from 'tailwind-merge';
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
 * ## Two halves, and only one is a dependency
 *
 * Knowing which utilities conflict is `tailwind-merge`: a table of all of
 * Tailwind, which has to follow each release. Choosing the classes is the
 * builder below, which is small and rarely changes. The libraries that do both
 * cost more, on the path of every component (`scripts/dependency-manifest.mjs`).
 *
 * The merger is not part of this package's vocabulary or its public types:
 * nothing else names it, so replacing it is an edit to this file.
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

/** Anything accepted as a class: strings, falsy values, arrays, or nested ones. */
export type ClassInput = string | number | null | undefined | false | ClassInput[];

const merge = extendTailwindMerge<'type-role' | 'type-strength'>(mergeConfig) as (...inputs: ClassInput[]) => string;

type Axes = Record<string, Record<string, unknown>>;
type SlotClasses<S extends string> = { [K in S]?: ClassInput };

/** A variant's values as a caller writes them: `true` for the key `'true'`, `1` for `'1'`. */
type Value<K> = K extends 'true' | 'false' ? boolean : K extends `${infer N extends number}` ? N | K : K;
type Choices<V extends Axes> = { [A in keyof V]?: Value<keyof V[A]> };
/** What a recipe is called with: a choice per variant, and the caller's class, which wins. Either name will do. */
type Props<V extends Axes> = Choices<V> & { class?: ClassInput; className?: ClassInput };

/** Everything but the classes a recipe starts from. `C` is what one variant value holds. */
interface Options<V extends Axes, All extends Axes, C> {
  variants?: { [A in keyof V]: { [K in keyof V[A]]: C } };
  /** Classes for a combination. An array matches any of its values. */
  compoundVariants?: ({ [A in keyof All]?: Value<keyof All[A]> | Value<keyof All[A]>[] } & { class: C })[];
  defaultVariants?: Choices<All>;
}

export type ClassRecipe<V extends Axes> = (props?: Props<V>) => string;
export interface SlotRecipe<S extends string, V extends Axes> {
  /** A slot takes the same props, for one element whose choices differ from the rest. */
  (props?: Props<V>): { [K in S]: (props?: Props<V>) => string };
  layers: Layer[];
}

type Choice = Record<string, unknown>;
type OwnProps = Choice & { class?: ClassInput; className?: ClassInput };
type ClassesOf = (props?: OwnProps) => string;

/** One recipe's options as the builder reads them. The types above are what a caller is held to. */
interface Layer {
  extend?: { layers: Layer[] };
  base?: ClassInput;
  slots?: Record<string, ClassInput>;
  variants?: Record<string, Record<string, ClassInput | Record<string, ClassInput>>>;
  compoundVariants?: Choice[];
  defaultVariants?: Choice;
}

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
 * components are written, not something a consumer calls.
 */
export function recipe<V extends Axes = {}>(options: { base: ClassInput } & Options<V, NoInfer<V>, ClassInput>): ClassRecipe<V>;
export function recipe<S extends string, V extends Axes = {}, ES extends string = never, EV extends Axes = {}>(
  options: { extend?: SlotRecipe<ES, EV>; slots: Record<S, ClassInput> } & Options<V, NoInfer<V & EV>, SlotClasses<NoInfer<S | ES>>>,
): SlotRecipe<S | ES, V & EV>;
export function recipe(options: Layer): unknown {
  const layers = [...(options.extend?.layers ?? []), options];
  const slots = [...new Set(layers.flatMap((layer) => Object.keys(layer.slots ?? {})))];
  const variants = layers.flatMap((layer) => Object.entries(layer.variants ?? {}));
  const compounds = layers.flatMap((layer) => layer.compoundVariants ?? []);
  const axes = [...new Set(variants.map(([axis]) => axis))];
  const defaults: Choice = Object.assign({}, ...layers.map((layer) => layer.defaultVariants));

  const choose = (props: Choice = {}, otherwise = defaults): Choice =>
    Object.fromEntries(axes.map((axis) => [axis, String(props[axis] ?? otherwise[axis] ?? false)]));

  /** The classes of one element, before the caller's. `slot` is empty in a recipe of one element. */
  function merged(slot: string, choice: Choice) {
    const own = (classes: unknown) => (slot ? (classes as Choice | undefined)?.[slot] : classes) as ClassInput;
    const matches = ([axis, wanted]: [string, unknown]) => axis === 'class' || [wanted].flat().some((value) => String(value) === choice[axis]);
    return merge(
      layers.map((layer) => (slot ? layer.slots?.[slot] : layer.base)),
      variants.map(([axis, values]) => own(values[choice[axis] as string])),
      compounds.map((compound) => Object.entries(compound).every(matches) && own(compound.class)),
    );
  }

  // Merging is the slow part and a render repeats it, so each combination is merged once.
  const known = new Map<string, Record<string, ClassesOf>>();
  /** Every element's class function, for one set of choices. */
  function elements(choice: Choice) {
    const key = Object.values(choice).join();
    const found = known.get(key);
    if (found) return found;
    const made = Object.fromEntries((slots.length ? slots : ['']).map((slot) => {
      let classes: string | undefined;
      const classesOf: ClassesOf = (props) => {
        // The one element whose choices differ from the rest.
        if (props && axes.some((axis) => props[axis] !== undefined)) return elements(choose(props, choice))[slot]!({ class: [props.class, props.className] });
        classes ??= merged(slot, choice);
        return props?.class || props?.className ? merge(classes, props.class, props.className) : classes;
      };
      return [slot, classesOf];
    }));
    // Only values that no variant has could fill this, from a caller without types.
    if (known.size >= 1000) known.clear();
    known.set(key, made);
    return made;
  }

  if (!slots.length) return (props?: OwnProps) => elements(choose(props))['']!({ class: props?.class, className: props?.className });
  return Object.assign((props?: OwnProps) => elements(choose(props)), { layers });
}

/**
 * Join class names, resolving Tailwind conflicts so the last value wins.
 *
 * For one-off composition outside a recipe — and for consumers building their
 * own components on this system, which is why the signature is written out here
 * rather than inherited from the library. Same merge config as `recipe`, so a
 * control class composed with `cn` resolves the way it does inside a recipe.
 */
export function cn(...inputs: ClassInput[]): string {
  return merge(...inputs);
}
