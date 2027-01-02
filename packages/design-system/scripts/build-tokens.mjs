#!/usr/bin/env node
/**
 * Emit `src/theme.css` from `src/theme/levels.ts`.
 *
 * TypeScript gives exhaustiveness on the TS side of the ladder and nothing at
 * all on the CSS side — which is exactly where the drift lived: nine files
 * hand-listing three theme names, none of them connected, a missed one failing
 * silently by falling back to the root theme. Generating the CSS from the same
 * module closes that, and `--check` turns it into a CI gate rather than a habit.
 *
 *   node scripts/build-tokens.mjs           write the file
 *   node scripts/build-tokens.mjs --check   fail if the file is stale
 *
 * No build dependency: Node 22 strips TypeScript types natively, so this
 * imports the source module directly.
 */

import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { LEVELS, THEME_LEVELS, FIXED_COLOURS, INK_WEIGHT, READER_COLOR_SETS } from '../src/theme/levels.ts';
import { applyHighContrast, applyReaderColors } from '../src/theme/preferences.ts';
import { CONTROL_SIZES, CONTROL_SIZE_ATTRIBUTE, CSS_MEDIUM, LOOPS, LOOP_KEYFRAMES, MEDIA_DEFINITIONS, READER_TEXT_BOOST, stepAtDensity } from '../src/theme/media.ts';
import { FACE_SETTING, HEADING_HYPHENS, STRENGTH_SETTING, TYPE_ROLES, TYPE_SETS, TYPE_SET_ATTRIBUTE, WORD_SPACE } from '../src/theme/type.ts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// Both entrypoints use the same renderer; strict only resets Tailwind namespaces.
const OUTPUT = path.join(ROOT, 'src', 'theme.css');
const STRICT_OUTPUT = path.join(ROOT, 'src', 'theme.strict.css');
const STRICT_RESETS = ['color', 'font', 'radius', 'shadow', 'inset-shadow', 'drop-shadow', 'text-shadow'];

const BANNER = `/* GENERATED FILE — DO NOT EDIT.
 *
 * Source: src/theme/levels.ts   (edit that, not this)
 * Regenerate: pnpm tokens:build   ·   Verify: pnpm tokens:check
 *
 * Import order in a consumer's entrypoint:
 *
 *   @import "tailwindcss";
 *   @import "@umbound/design-system/theme.css";
 *
 * ============================================================================
 * How the cascade works here, because it is not obvious
 * ============================================================================
 *
 * Every level block below declares LITERAL colours. That matters: a custom
 * property containing a var() reference is substituted where it is DECLARED,
 * not where it is used, so a token defined once on :root as var(--something)
 * inherits into descendants already resolved to the root theme's value — and a
 * nested theme panel keeps the outer theme's colours. The previous hand-written
 * token layer worked around that by re-declaring the indirected tokens on every
 * mode class. With literals the problem does not arise at all, and nesting to
 * any depth resolves by ordinary CSS inheritance.
 *
 * The Tailwind --color-* aliases DO indirect through --ds-*, so that a consumer
 * can override a role and have the utilities follow. Those are therefore
 * re-declared inside each level block, which is free in a generated file.
 */`;

/** `--ds-*` custom properties for one level, in a stable order. */
function levelVariables(definition) {
  const lines = [];
  const push = (name, value) => lines.push(`  --ds-${name}: ${value};`);

  for (const [key, value] of Object.entries(definition.surface)) push(`surface-${key}`, value);
  for (const [key, value] of Object.entries(definition.text)) push(`text-${key}`, value);
  for (const [key, value] of Object.entries(definition.border)) push(`border-${key}`, value);
  for (const [key, value] of Object.entries(definition.accent)) push(`accent-${key}`, value);
  for (const [key, value] of Object.entries(definition.intent)) push(`intent-${key}`, value);
  for (const [key, value] of Object.entries(definition.delta)) push(`delta-${key}`, value);
  for (const [key, value] of Object.entries(definition.deltaGround)) push(`delta-ground-${key}`, value);
  for (const [key, value] of Object.entries(definition.statusGround)) push(`status-ground-${key}`, value);
  for (const [key, value] of Object.entries(definition.statusInk)) push(`status-ink-${key}`, value);
  for (const [key, value] of Object.entries(definition.syntax)) push(`syntax-${key}`, value);
  push('code-ground', definition.codeGround);
  // The Hue vocabulary, declared below the Roles above. A component may not
  // read these — see `docs/adr/0001-hues-declared-below-roles.md`. They exist
  // for Targets with no notion of jobs: ANSI's sixteen slots, a diagram
  // needing N distinguishable colours, half a JetBrains scheme.
  for (const [key, value] of Object.entries(definition.palette)) push(`palette-${key}`, value);
  for (const [key, value] of Object.entries(definition.paletteBright))
    push(`palette-bright-${key}`, value);
  push('shadow-color', definition.shadow);
  push('polarity', definition.polarity);

  return lines.join('\n');
}

/**
 * The eight accent/intent roles, in the order the token tables list them.
 *
 * Only used to generate the role-named hard shadows below. Written once here
 * rather than eight times inline, for the same reason the level list lives in
 * `levels.ts`: a ninth role should not be addable in one place and missable in
 * another.
 */
const ACCENT_ROLES = [
  'accent-primary',
  'accent-secondary',
  'accent-tertiary',
  'accent-quiet',
  'intent-info',
  'intent-success',
  'intent-warning',
  'intent-danger',
];

/**
 * Hard shadows that offset in a *role's* colour.
 *
 * `--shadow-hard-md` offsets in `--ds-shadow-color`, which is the right default
 * and the wrong thing for a card that lifts in its own accent — that previously
 * forced a component back onto `shadow-hard-cyan`, i.e. back onto a hue name.
 * Deliberately 4px, matching `hard-md`: the palette-named three are 4px too, so
 * swapping one for the other cannot move a layout.
 */
const ROLE_SHADOWS = ACCENT_ROLES.map(
  (role) => `  --shadow-hard-${role}: 4px 4px 0px 0px var(--ds-${role});`,
).join('\n');

/**
 * The Tailwind-facing aliases and the shadow utilities, repeated per level so
 * that var() substitution re-runs at the themed element. See the banner.
 */
const TAILWIND_ALIASES = `  --color-surface-base: var(--ds-surface-base);
  --color-surface-raised: var(--ds-surface-raised);
  --color-surface-sunken: var(--ds-surface-sunken);
  --color-surface-overlay: var(--ds-surface-overlay);
  --color-content-primary: var(--ds-text-primary);
  --color-content-secondary: var(--ds-text-secondary);
  --color-content-muted: var(--ds-text-muted);
  --color-content-inverse: var(--ds-text-inverse);
  --color-edge-strong: var(--ds-border-strong);
  --color-edge-default: var(--ds-border-default);
  --color-edge-subtle: var(--ds-border-subtle);
  --color-accent-primary: var(--ds-accent-primary);
  --color-accent-secondary: var(--ds-accent-secondary);
  --color-accent-tertiary: var(--ds-accent-tertiary);
  --color-accent-quiet: var(--ds-accent-quiet);
  --color-intent-info: var(--ds-intent-info);
  --color-intent-success: var(--ds-intent-success);
  --color-intent-warning: var(--ds-intent-warning);
  --color-intent-danger: var(--ds-intent-danger);
  --color-delta-added: var(--ds-delta-added);
  --color-delta-removed: var(--ds-delta-removed);
  --color-delta-moved: var(--ds-delta-moved);
  --color-delta-ground-added: var(--ds-delta-ground-added);
  --color-delta-ground-removed: var(--ds-delta-ground-removed);
  --color-delta-ground-hunk: var(--ds-delta-ground-hunk);
  --color-status-ground-warning: var(--ds-status-ground-warning);
  --color-status-ground-danger: var(--ds-status-ground-danger);
  --color-status-ink-warning: var(--ds-status-ink-warning);
  --color-status-ink-danger: var(--ds-status-ink-danger);
  --color-syntax-keyword: var(--ds-syntax-keyword);
  --color-syntax-string: var(--ds-syntax-string);
  --color-syntax-constant: var(--ds-syntax-constant);
  --color-syntax-function: var(--ds-syntax-function);
  --color-syntax-type: var(--ds-syntax-type);
  --color-syntax-comment: var(--ds-syntax-comment);
  --color-syntax-punctuation: var(--ds-syntax-punctuation);
  --color-code-ground: var(--ds-code-ground);
  --color-palette-red: var(--ds-palette-red);
  --color-palette-orange: var(--ds-palette-orange);
  --color-palette-yellow: var(--ds-palette-yellow);
  --color-palette-green: var(--ds-palette-green);
  --color-palette-teal: var(--ds-palette-teal);
  --color-palette-cyan: var(--ds-palette-cyan);
  --color-palette-blue: var(--ds-palette-blue);
  --color-palette-violet: var(--ds-palette-violet);
  --color-palette-magenta: var(--ds-palette-magenta);
  --color-palette-pink: var(--ds-palette-pink);
  --color-palette-bright-red: var(--ds-palette-bright-red);
  --color-palette-bright-orange: var(--ds-palette-bright-orange);
  --color-palette-bright-yellow: var(--ds-palette-bright-yellow);
  --color-palette-bright-green: var(--ds-palette-bright-green);
  --color-palette-bright-teal: var(--ds-palette-bright-teal);
  --color-palette-bright-cyan: var(--ds-palette-bright-cyan);
  --color-palette-bright-blue: var(--ds-palette-bright-blue);
  --color-palette-bright-violet: var(--ds-palette-bright-violet);
  --color-palette-bright-magenta: var(--ds-palette-bright-magenta);
  --color-palette-bright-pink: var(--ds-palette-bright-pink);
  --shadow-hard-sm: var(--ds-elev-sm) var(--ds-shadow-color);
  --shadow-hard-md: var(--ds-elev-md) var(--ds-shadow-color);
  --shadow-hard-lg: var(--ds-elev-lg) var(--ds-shadow-color);
${ROLE_SHADOWS}`;



/**
 * Match elements whose NEAREST themed ancestor-or-self is `level`.
 *
 * Reads as: inside this level (or being it), and not inside (or being) a
 * differently-themed element that is itself inside this level. The exclusion is
 * anchored to the level on purpose. Unanchored — "not inside any other level"
 * — it also excluded a sketch panel scoped inside a slate page, so inside
 * every nested provider neither variant matched, and nothing noticed until a
 * component varied its drawing by Level (ADR 0007). `theme.css.test.ts` pins
 * the nested cases.
 *
 * Still not handled: re-entering a level after leaving it inside itself
 * (slate > sketch > slate), where the innermost subtree is excluded. The
 * variables themselves resolve correctly there; only the variant is affected.
 */
function levelVariant(level) {
  const self = `[data-theme="${level}"]`;
  const other = `[data-theme]:not(${self})`;
  return `&:where(${self}, ${self} *):not(:where(${self} ${other}, ${self} ${other} *))`;
}

/**
 * The nearest-ancestor test again, for `data-weight`. A molecule says whether it
 * is drawn strong and the atoms inside follow it, so `strong:` has to match the
 * closest declaration, exactly as a Level does. Weights nest and alternate (a
 * quiet card in a strong section in a quiet page), so this is the unrolled
 * alternation of {@link nearestVariant}, not `levelVariant`'s single exclusion,
 * which left quiet > strong > quiet matching neither variant.
 *
 * DECISION (owner, 2026-12, DESIGN.md §6): quiet is the default everywhere. So the
 * two variants are not symmetrical: `strong:` matches only when the nearest
 * declaration is `strong`, and `quiet:` is its exact complement — the nearest
 * declaration is `quiet`, **or there is none**. Exactly one of them matches any
 * element. Both keep zero specificity (`:not()` takes its argument's, and the
 * argument is all `:where()`), so a utility outside them still wins.
 */
function weightVariant(weight) {
  const strong = nearestVariant('data-weight', 'strong', WEIGHT_VARIANT_DEPTH);
  if (weight === 'strong') return strong;
  return `&:not(${strong.slice(1)})`;
}

/** The same test, for a set of levels — used for the polarity variants. */
function polarityVariant(levels) {
  const selves = levels.map((level) => `[data-theme="${level}"]`);
  const inside = selves.flatMap((self) => [self, `${self} *`]).join(', ');
  const outside = `[data-theme]${levels.map((level) => `:not([data-theme="${level}"])`).join('')}`;
  const excluded = selves.flatMap((self) => [`${self} ${outside}`, `${self} ${outside} *`]).join(', ');
  return `&:where(${inside}):not(:where(${excluded}))`;
}

/**
 * How many nested `data-render` boundaries `shape:` resolves exactly: shape > content > shape >
 * content. A fifth that re-enters shape mode (shape > content > shape > content > shape) is drawn
 * as content — the variant fails closed, never into a placeholder.
 */
const SHAPE_VARIANT_DEPTH = 4;

/**
 * `shape:` — inside the nearest `data-render`, when that one says `shape`.
 *
 * `levelVariant`'s single exclusion would leave shape > content > shape drawing as content, since
 * the innermost subtree is still inside a content island under a shape. Selectors cannot find the
 * nearest ancestor with an attribute, so the alternation is unrolled instead. With `Cₖ` the chain
 * `shape content shape …` of length k (and anything inside it), an element is in shape mode when
 * the longest such chain above it has odd length:
 *
 *   C1 and not (C2 and not (C3 and not C4))
 *
 * exact up to {@link SHAPE_VARIANT_DEPTH} boundaries. `theme.css.test.ts` pins the cases.
 */
function shapeVariant(depth = SHAPE_VARIANT_DEPTH) {
  return nearestVariant('data-render', 'shape', depth);
}

/**
 * How many nested `data-weight` declarations `strong:` resolves exactly. Past it the innermost
 * subtree fails closed: `strong:` does not match, so it draws quiet, the default.
 */
const WEIGHT_VARIANT_DEPTH = 4;

/**
 * Matches an element whose nearest ancestor-or-self carrying `attr` has `attr="value"`, exact to
 * `depth` alternations: with `Cₖ` the chain `self other self …` of length k (and anything inside
 * it), `C1 and not (C2 and not (C3 and not C4))`.
 */
function nearestVariant(attr, value, depth) {
  const self = `[${attr}="${value}"]`;
  const other = `[${attr}]:not(${self})`;
  const chain = (length) => Array.from({ length }, (_, i) => (i % 2 === 0 ? self : other)).join(' ');
  const within = (length) => `:where(${chain(length)}, ${chain(length)} *)`;
  let selector = '';
  for (let length = depth; length >= 1; length -= 1) {
    selector = length === depth ? within(length) : `${within(length)}:not(${selector})`;
  }
  return `&${selector}`;
}

/** A size of text, with what the reader's text size adds to it: READER_TEXT_BOOST in src/theme/media.ts. */
const boosted = (size) => `calc(${size} + var(--ds-text-boost))`;

/** Tailwind's own sizes above `text-xs`, up to where text is large already. */
const TAILWIND_TEXT = { sm: 0.875, base: 1, lg: 1.125, xl: 1.25, '2xl': 1.5, '3xl': 1.875, '4xl': 2.25 };

/**
 * The web Medium's geometry and time, as `--ds-*` custom properties.
 *
 * On `:root` and **not** inside a level block, which is the whole point of the
 * second axis: these do not vary by Level, so repeating them per level would
 * author the same number twice for two Levels that must agree. Colour is the
 * only thing the level blocks carry.
 *
 * Exactly one Medium reaches CSS, per ADR 0004. `video` and `graphic` are
 * emitted to their own artifacts by their own Emitters — a Medium must never be
 * selectable by an attribute the way a Level is.
 */
function mediumVariables(medium) {
  const def = MEDIA_DEFINITIONS[medium];
  const lines = [];
  const push = (name, value) => lines.push(`  --ds-${name}: ${value};`);
  const u = def.unit === 'rem' ? 'rem' : 'px';

  // 0 until the reader asks for larger text (ADR 0018).
  push('text-boost', `0${u}`);
  def.spacing.forEach((step, i) => push(`space-${i}`, step === 0 ? '0' : `${step}${u}`));
  for (const [name, step] of Object.entries(def.type)) {
    // `type-`, not `text-`: `--ds-text-primary` is already a *colour* on the
    // Level axis. Two axes sharing a prefix is exactly the conflation ADR 0004
    // exists to prevent, and a reader seeing `--ds-text-body` next to
    // `--ds-text-muted` has no way to tell a size from an ink.
    push(`type-${name}`, boosted(`${step.size}${u}`));
    push(`leading-${name}`, `${step.lineHeight}`);
  }
  for (const [name, value] of Object.entries(def.weight)) push(`weight-${name}`, `${value}`);
  // `stroke-`, not `border-`: `--ds-border-strong` is a colour. Same reason.
  for (const [name, value] of Object.entries(def.borderWidth)) push(`stroke-${name}`, `${value}px`);
  for (const [name, value] of Object.entries(def.shadowOffset)) {
    push(`elev-${name}`, `${value}px ${value}px 0px 0px`);
  }
  for (const [name, value] of Object.entries(def.radius)) push(`radius-${name}`, `${value}px`);
  push('duration-instant', `${def.motion.instant}ms`);
  push('duration-quick', `${def.motion.quick}ms`);
  push('duration-considered', `${def.motion.considered}ms`);
  push('ease', def.motion.easing);
  for (const [name, value] of Object.entries(def.layer)) push(`layer-${name}`, `${value}`);
  push('focus-width', `${def.focusRing.width}px`);
  push('focus-offset', `${def.focusRing.offset}px`);
  // The control-height scale (ADR 0011). `control-`, a prefix of its own: a
  // height is geometry, and none of the colour prefixes starts with it.
  for (const [name, step] of Object.entries(def.control)) {
    push(`control-${name}-height`, `${step.height}${u}`);
    push(`control-${name}-inset`, `${step.inset}${u}`);
    push(`control-${name}-size`, boosted(`${step.size}${u}`));
    push(`control-${name}-leading`, boosted(`${step.leading}${u}`));
    push(`control-${name}-glyph`, boosted(`${step.glyph}${u}`));
    push(`control-${name}-gap`, `${step.gap}${u}`);
  }

  for (const [name, value] of Object.entries(WORD_SPACE)) push(`word-${name}`, value);

  return lines.join('\n');
}

/** The same values under the names Tailwind emits utilities from. */
function mediumTheme(medium) {
  const def = MEDIA_DEFINITIONS[medium];
  const lines = [];
  for (const name of Object.keys(def.type)) {
    lines.push(`  --text-${name}: var(--ds-type-${name});`);
    lines.push(`  --text-${name}--line-height: var(--ds-leading-${name});`);
  }
  // Tailwind's own smallest step is the caption's size, so `text-xs` cannot fall below the scale.
  lines.push('  --text-xs: var(--ds-type-caption);');
  // Its other sizes stay, and grow with the reader's text size as the scale does.
  for (const [name, size] of Object.entries(TAILWIND_TEXT)) lines.push(`  --text-${name}: ${boosted(`${size}rem`)};`);
  for (const name of Object.keys(def.weight)) {
    lines.push(`  --font-weight-${name}: var(--ds-weight-${name});`);
  }
  for (const name of Object.keys(def.radius)) {
    lines.push(`  --radius-${name}: var(--ds-radius-${name});`);
  }
  // Tailwind's own radius scale, overridden to this Medium's value.
  //
  // This is what replaces `*, *::before, *::after { border-radius: 0 !important }`
  // (#54). That rule reached every element in a consumer's document, including
  // markup this package has never heard of, and the only way out of it was a
  // second `!important`. Redefining the scale instead means every `rounded-*`
  // utility resolves to the Medium's radius while a consumer's own CSS is
  // untouched — which is the difference between a token and a reset.
  //
  // `rounded-full` is deliberately not here: it does not read `--radius-*`, and
  // a pill is a shape a caller asks for explicitly rather than one they inherit.
  for (const name of ['xs', 'sm', 'md', 'lg', 'xl', '2xl', '3xl', '4xl']) {
    lines.push(`  --radius-${name}: var(--ds-radius-none);`);
  }

  // Tailwind's `--spacing` is deliberately NOT mapped, and this is the
  // interesting one.
  //
  // It is a single multiplier: `p-N` resolves to N x the step. The Medium's
  // scale is not linear — web runs 0, .25, .5, .75, 1, 1.5, 2, 3, 4, 6, 8 —
  // so setting `--spacing: 0.25rem` makes `p-4` agree with `--ds-space-4` at
  // 1rem and then diverge at every rung above it: `p-5` is 1.25rem where
  // `--ds-space-5` is 1.5rem. Two meanings for the same number, and the sort
  // of thing that reads as correct in review because the first five agree.
  //
  // Video's scale settles it — 0, 8, 16, 24, 32, 48, 64, 96, 128, 192, 256 is
  // not a multiple of anything, so no multiplier could carry it even if the
  // web's happened to be linear.
  //
  // So `--ds-space-*` stays a vocabulary a caller reads by name, Tailwind keeps
  // its own scale for utilities, and the two are not pretended to be the same
  // thing. The index naming invites the confusion and is worth revisiting.

  // Motion, so `duration-quick` and `ease-brutalist` exist as utilities. The
  // 19 wall-clock transitions the Remotion evaluation measured are exactly what
  // these are for — a component naming a duration rather than a number is what
  // lets the `video` Medium give it frames instead of milliseconds.
  for (const name of ['instant', 'quick', 'considered']) {
    lines.push(`  --duration-${name}: var(--ds-duration-${name});`);
  }

  // Stacking, so `z-overlay` is a name rather than a magic number.
  for (const name of Object.keys(def.layer)) {
    lines.push(`  --z-index-${name}: var(--ds-layer-${name});`);
  }
  lines.push('  --ease-brutalist: var(--ds-ease);');

  // The control scale, as the utilities a control is sized with:
  // `h-control-md` (and `min-h-`), `w-control-md` for a square and
  // `min-w-control-md` for one that may grow (Tailwind's `min-w-` does not
  // read `--width-*`), `px-control-md`,
  // `text-control-md` (size and leading together) and `size-control-md-glyph`.
  // Named keys in Tailwind's own namespaces, not `--spacing-*`: that would also
  // mint `m-control-md` and `gap-control-md`, which mean nothing.
  for (const name of Object.keys(def.control)) {
    lines.push(`  --height-control-${name}: var(--ds-control-${name}-height);`);
    lines.push(`  --width-control-${name}: var(--ds-control-${name}-height);`);
    // `min-w-*` reads `--min-width-*`, not `--width-*`: without its own key,
    // `min-w-control-md` compiled to nothing.
    lines.push(`  --min-width-control-${name}: var(--ds-control-${name}-height);`);
    lines.push(`  --min-width-control-${name}: var(--ds-control-${name}-height);`);
    lines.push(`  --padding-control-${name}: var(--ds-control-${name}-inset);`);
    lines.push(`  --text-control-${name}: var(--ds-control-${name}-size);`);
    lines.push(`  --text-control-${name}--line-height: var(--ds-control-${name}-leading);`);
    lines.push(`  --size-control-${name}-glyph: var(--ds-control-${name}-glyph);`);
    lines.push(`  --gap-control-${name}: var(--ds-control-${name}-gap);`);
  }
  return lines.join('\n');
}

const roleCase = (role, set) => (role.capitals?.includes(set) ? 'uppercase' : 'none');
const roleTracking = (role, set) => (role.tracking && (!role.capitals || role.capitals.includes(set)) ? `${role.tracking}em` : 'normal');

/** The sizes of each set (ADR 0017), and the capitals of a role that has them in one set only. `page` is also what a role falls back to with no set declared. */
function typeSets() {
  return TYPE_SETS.map((set) => {
    const body = Object.entries(TYPE_ROLES).flatMap(([name, role]) => {
      const [size, leading] = role.size[set];
      const lines = [`  --ds-role-${name}-size: ${size}rem;`, `  --ds-role-${name}-leading: ${leading};`];
      // A role whose capitals depend on the set says so in every set, so one inside another is right.
      if (role.capitals && role.capitals.length < TYPE_SETS.length) lines.push(`  --ds-role-${name}-case: ${roleCase(role, set)};`, `  --ds-role-${name}-tracking: ${roleTracking(role, set)};`);
      return lines;
    });
    return `[${TYPE_SET_ATTRIBUTE}="${set}"] {\n${body.join('\n')}\n}`;
  }).join('\n\n');
}

/**
 * One utility per role: `type-label`. Each property reads the role's own variable and falls back to
 * the setting, and neither is copied to `:root`: a copy would be worked out there once, and a
 * container that swapped the setting would change nothing (the trap `currentControlTheme` records).
 *
 * The font and the word space are important because `styles.css` forces both on bare heading and code
 * tags: a role has to win whichever tag carries it. So a role's font is changed by its variable, and
 * a `font-*` utility beside it does nothing.
 *
 * A heading breaks a word that is longer than its line. The other roles do not: in a button, a badge
 * or a table cell, `anywhere` lets a column shrink until short words break too.
 */
function typeUtilities() {
  const roles = Object.entries(TYPE_ROLES).map(([name, role]) => {
    const own = (field, fallback) => `var(--ds-role-${name}-${field}, ${fallback})`;
    const [size, leading] = role.size.page;
    return `@utility type-${name} {
  font-family: ${own('face', `var(${FACE_SETTING[role.face]})`)} !important;
  font-size: ${boosted(own('size', `${size}rem`))};
  line-height: ${own('leading', leading)};
  font-weight: ${own('strength', `var(${STRENGTH_SETTING[role.strength]})`)};
  letter-spacing: ${own('tracking', roleTracking(role, 'page'))};
  word-spacing: ${own('word', `var(--ds-word-${role.face === 'code' ? 'code' : 'text'})`)} !important;
  text-transform: ${own('case', roleCase(role, 'page'))};
  font-variant-numeric: ${own('figures', role.figures ? 'tabular-nums' : 'normal')};${name.startsWith('heading-') ? `\n  overflow-wrap: anywhere;\n  hyphens: var(${HEADING_HYPHENS}, manual);\n  hyphenate-limit-chars: 12 4 4;` : ''}
}`;
  });
  const strengths = Object.entries(STRENGTH_SETTING).map(([name, setting]) => `@utility type-${name} {\n  font-weight: var(${setting});\n}`);
  // Here and not in `styles.css`, which the strict setup leaves out. In code a hyphen reads as part of the name.
  const code = '@layer base {\n  code, kbd, samp, pre { hyphens: manual; }\n}';
  return [...roles, ...strengths, code].join('\n\n');
}

/** The fields of a control step, as the suffixes of its custom properties. */
const CONTROL_FIELDS = ['height', 'inset', 'size', 'leading', 'glyph', 'gap'];

/**
 * The current control step (ADR 0012): `--ds-control-<field>` with no step in
 * its name, which is what a control given no `size` reads. `:root` declares
 * `md`; any element declaring `data-control-size` re-declares it for its
 * subtree, and custom-property inheritance makes the nearest declaration win
 * at any depth — no variant, no unrolling.
 *
 * Every value is a `var()` of the one Medium above: the attribute selects a
 * step *within* the web Medium, exactly as a control's `size` prop does. It
 * never selects a Medium (ADR 0004).
 */
function currentControlStep(medium) {
  const def = MEDIA_DEFINITIONS[medium];
  const blocks = [];
  // `md` first: it shares its block with `:root`, which has the same
  // specificity as an attribute, so a step declared on `<html>` itself has to
  // come later in the sheet to win.
  const names = ['md', ...Object.keys(def.control).filter((name) => name !== 'md')];
  for (const name of names) {
    const selector = name === 'md' ? `:root, [${CONTROL_SIZE_ATTRIBUTE}="md"]` : `[${CONTROL_SIZE_ATTRIBUTE}="${name}"]`;
    const body = CONTROL_FIELDS.map((field) => `  --ds-control-${field}: var(--ds-control-${name}-${field});`);
    blocks.push(`${selector} {\n${body.join('\n')}\n}`);
  }
  return blocks.join('\n\n');
}

/**
 * The current step's utilities: `h-control`, `w-control`, `min-h-control`,
 * `px-control`, `text-control`, `size-control-glyph`, `gap-control`.
 *
 * `@theme inline`, not `@theme`: a plain theme key is declared on `:root`,
 * where `var(--ds-control-height)` would resolve once to `md` and every
 * descendant would inherit that literal — a container's step would change
 * nothing (the trap `theme.css.test.ts` records for Levels). Inline, the
 * utility itself reads `var(--ds-control-height)` where it is used.
 */
function currentControlTheme() {
  return [
    '  --height-control: var(--ds-control-height);',
    '  --width-control: var(--ds-control-height);',
    '  --min-width-control: var(--ds-control-height);',
    '  --padding-control: var(--ds-control-inset);',
    '  --text-control: var(--ds-control-size);',
    '  --text-control--line-height: var(--ds-control-leading);',
    '  --size-control-glyph: var(--ds-control-glyph);',
    '  --gap-control: var(--ds-control-gap);',
  ].join('\n');
}

/**
 * The looping animations, as `--animate-ds-*` tokens plus their keyframes.
 *
 * Emitted here rather than in `styles.css` because `theme.css` is the
 * consumer contract: a Tailwind build that imports only this file must be able
 * to generate every utility the compiled components write, and
 * `animate-ds-spin` with no `--animate-ds-spin` behind it generates nothing
 * (#302). The period reads `--ds-duration-considered` rather than a literal,
 * so it follows the one Medium this file carries; the keyframes are invariant.
 * Tailwind only emits a keyframe whose `--animate-*` is used, so a consumer
 * who renders none of these components pays nothing for them.
 */
function loopTheme() {
  const lines = [];
  for (const [name, loop] of Object.entries(LOOPS)) {
    const easing = { linear: 'linear', steps: 'steps(1, end)', medium: 'var(--ds-ease)' }[loop.easing];
    lines.push(
      `  --animate-ds-${name}: ds-${loop.keyframes} calc(var(--ds-duration-considered) * ${loop.periods}) ${easing} infinite;`,
    );
  }
  for (const [name, frames] of Object.entries(LOOP_KEYFRAMES)) {
    lines.push('');
    lines.push(`  @keyframes ds-${name} {`);
    for (const [selector, declarations] of Object.entries(frames)) {
      lines.push(`    ${selector} {`);
      for (const [property, value] of Object.entries(declarations)) lines.push(`      ${property}: ${value};`);
      lines.push('    }');
    }
    lines.push('  }');
  }
  return lines.join('\n');
}

/** The variables `changed` sets differently from `definition`: a diff, so a field a setting starts to touch is emitted without a second list. */
function changedVariables(definition, changed) {
  const before = new Set(levelVariables(definition).split('\n'));
  return levelVariables(changed).split('\n').filter((line) => line && !before.has(line)).join('\n');
}

/** The side of a large target, in CSS pixels: WCAG 2.5.5. */
const LARGE_TARGET_PX = 44;
const LARGE_TARGET = `${LARGE_TARGET_PX / 16}rem`;

/** The control scale at a density: each step with the space of the one it becomes, and its own type. Never a wider inset: a phone has height to give, and no width. */
function controlStepsAt(medium, density) {
  const { control, unit } = MEDIA_DEFINITIONS[medium];
  return CONTROL_SIZES.flatMap((size) => {
    const to = stepAtDensity(size, density);
    const { height, gap } = control[to];
    const moved = { height, inset: Math.min(control[size].inset, control[to].inset), gap };
    return Object.entries(moved)
      .filter(([field, value]) => value !== control[size][field])
      .map(([field, value]) => `  --ds-control-${size}-${field}: ${value}${unit};`);
  }).join('\n');
}

/** The steps large targets raise to {@link LARGE_TARGET_PX}, and at a density only those the rule for the standard one leaves wrong. */
function largeControlSteps(medium, density = 'standard') {
  const { control, unit } = MEDIA_DEFINITIONS[medium];
  const least = LARGE_TARGET_PX / 16;
  return CONTROL_SIZES.map((size) => {
    const drawn = control[stepAtDensity(size, density)].height;
    const already = density !== 'standard' && control[size].height < least ? least : drawn;
    return [size, Math.max(least, drawn), already];
  })
    .filter(([, height, already]) => height !== already)
    .map(([size, height]) => `  --ds-control-${size}-height: ${height}${unit};`)
    .join('\n');
}

/**
 * The reader's settings (ADR 0018): overrides of whichever Level is active,
 * selected by a `data-a11y-*` attribute that is on the document only while the
 * setting is. By default none is, and nothing here matches.
 */
function readerSettings() {
  const [firstLevel] = THEME_LEVELS;
  // (0,2,0) beats a level block's (0,1,0). The first selector is a document with
  // no Level set, which the first Level draws; the second is a document with
  // both attributes, the third a themed panel inside it.
  const blocks = (attribute, change) =>
    THEME_LEVELS.map((level) => {
      const selector = [
        ...(level === firstLevel ? [`:root${attribute}:not([data-theme])`] : []),
        `${attribute}[data-theme="${level}"]`,
        `${attribute} [data-theme="${level}"]`,
      ].join(',\n');
      return `${selector} {\n${changedVariables(LEVELS[level], change(level, LEVELS[level]))}\n}`;
    }).join('\n\n');

  return `
/* ==========================================================================
   The reader's settings — an override of the active Level (ADR 0018)
   ========================================================================== */

/* Colours. READER_COLORS in src/theme/levels.ts. */
${READER_COLOR_SETS.map((set) => blocks(`[data-a11y-colors="${set}"]`, (level, def) => applyReaderColors(level, def, set))).join('\n\n')}

/* With no colour to tell code apart, weight and slant do it. */
[data-a11y-colors="none"] :is(.text-syntax-keyword, [style*="--ds-syntax-keyword"]) {
  font-weight: 700;
}

[data-a11y-colors="none"] :is(.text-syntax-type, [style*="--ds-syntax-type"]) {
  font-style: italic;
}

/* Contrast. After the colours, so the two can be on together. */
${blocks('[data-a11y-contrast="high"]', (_, def) => applyHighContrast(def))}

/* In high contrast every surface is the same colour, so a state shown by a
 * utility such as \`hover:bg-surface-raised\` is outlined instead. One that a
 * component decides for itself uses the \`high-contrast:\` variant. */
[data-a11y-contrast="high"] :is(
  [class*="hover:bg-surface-"]:hover:not(:focus-visible, :disabled, [aria-disabled="true"]),
  [class*="[highlighted]:bg-surface-"][data-highlighted],
  [class*="aria-selected:bg-surface-"][aria-selected="true"]:not(:focus-visible),
  [class*="aria-pressed:bg-surface-"][aria-pressed="true"]:not(:focus-visible),
  [class*="[current=page]:bg-surface-"][aria-current="page"]:not(:focus-visible)
) {
  outline: 2px solid var(--ds-border-strong);
  outline-offset: -2px;
}

/* Motion is \`motion-reduce:\`, above. This is the one movement no class asks for. */
:root[data-a11y-motion="reduced"] {
  scroll-behavior: auto;
}

/* Text. Every size of text has this in it, and nothing else does. */
${Object.entries(READER_TEXT_BOOST).filter(([, boost]) => boost > 0).map(([text, boost]) => `:root[data-a11y-text="${text}"] {\n  --ds-text-boost: ${boost}rem;\n}`).join('\n\n')}

/* Density. Every step of the control scale takes the space of the next one down
 * or up, and keeps its type, so a control follows whatever its size. Roomy makes
 * none wider. */
${['compact', 'roomy'].map((density) => `:root[data-a11y-density="${density}"] {\n${controlStepsAt(CSS_MEDIUM, density)}\n}`).join('\n\n')}

/* Targets. Every step of the control scale under 44px is raised to it, so a
 * control follows whatever its size. One off the scale uses \`large-targets:\`. */
:root[data-a11y-targets="large"] {
${largeControlSteps(CSS_MEDIUM)}
}

${['compact', 'roomy'].map((density) => `:root[data-a11y-targets="large"][data-a11y-density="${density}"] {\n${largeControlSteps(CSS_MEDIUM, density)}\n}`).join('\n\n')}

/* In \`base\`, so a utility on the control still wins. An \`sr-only\` one has no target to size. */
@layer base {
  :root[data-a11y-targets="large"] :is(button, summary):not(.sr-only) {
    min-width: ${LARGE_TARGET};
    min-height: ${LARGE_TARGET};
  }
}
`;
}

function render(strict = false) {
  const resets = strict
    ? '  /* Remove Tailwind defaults before restoring the system aliases. */\n' +
      STRICT_RESETS.map((name) => `  --${name}-*: initial;`).join('\n') + '\n\n'
    : '';
  const [firstLevel] = THEME_LEVELS;
  const byPolarity = (polarity) => THEME_LEVELS.filter((l) => LEVELS[l].polarity === polarity);

  const sections = [];

  sections.push(strict ? BANNER.replace('/theme.css', '/theme.strict.css') : BANNER);
  sections.push(`
/* Tailwind v4 skips node_modules during automatic content detection, so the
 * utilities used inside the compiled components would never be generated in a
 * consumer's build without this. */
@source "./";`);

  sections.push(`
/* ==========================================================================
   Variants — one per level, plus the two polarity groups
   ==========================================================================

   Prefer a role token over a variant: a component written against
   --ds-surface-raised needs no variant at all and picks up a fifth level for
   free. Reach for these only for what tokens genuinely cannot express, such as
   a different border weight on one level. */

${THEME_LEVELS.map((level) => `@custom-variant ${level} (${levelVariant(level)});`).join('\n')}

/* Polarity is a declared property of a level, so these are derived rather than
 * being the axis the system hangs off. Use them for non-colour utilities that
 * genuinely depend on light-vs-dark — a shadow spread, an image filter — never
 * for colour, which the tokens already handle. */
${(['dark', 'light'])
  .filter((polarity) => {
    // A level may be *named* for its polarity, in which case the per-level
    // variant above has already emitted this exact rule and emitting it again
    // is a duplicate declaration — harmless while that polarity has one level,
    // and silently divergent the moment it has two, with the later definition
    // winning.
    //
    // Inert as it stands: the levels are `slate` and `sketch`, so neither
    // takes `dark` or `light`. Kept because it costs one array filter and the
    // alternative is a footgun armed by a rename.
    const clash = THEME_LEVELS.includes(polarity);
    return !clash;
  })
  .map((polarity) => `@custom-variant ${polarity} (${polarityVariant(byPolarity(polarity))});`)
  .join('\n')}

/* Weight: how heavily a molecule is drawn. See \`Weight\` in lib/theme.ts and
 * DESIGN.md §6. Quiet is the default: \`quiet:\` matches where no weight is declared.
 * Colour and shadow only: a quiet atom keeps its box. */
${['strong', 'quiet'].map((weight) => `@custom-variant ${weight} (${weightVariant(weight)});`).join('\n')}

/* \`light:\` is not declared here: a level named \`light\` already declares it
 * above, and the two would be the same rule. \`dark:\` still spans polarity
 * rather than naming a level, which is why it survives the collapse. */`);

  sections.push(`
/* \`shape:\` — inside the nearest \`data-render="shape"\`, content draws as
   fixed-size placeholders (\`src/lib/shape.ts\`, ADR 0008). */

@custom-variant shape (${shapeVariant()});`);

  sections.push(`
/* The reader's settings, as variants (ADR 0018). \`motion-reduce:\` is Tailwind's
 * own, answered by the page's setting as well as the system's: \`reduced\` asks
 * for it with the system silent, and \`full\` declines it. \`reader-colors:\` is
 * for what colour alone was telling apart, while any reader colour set is on, and
 * \`high-contrast:\` for what one surface against another was.
 * \`large-targets:\` is for a control off the control scale, while the reader asks
 * for large ones, and \`touch-targets:\` for one that a touch screen makes large too.
 * \`roomy:\` is for one off the scale while the page is roomy. */
@custom-variant motion-reduce {
  @media (prefers-reduced-motion: reduce) {
    &:where(:root:not([data-a11y-motion="full"]), :root:not([data-a11y-motion="full"]) *) {
      @slot;
    }
  }
  &:where(:root[data-a11y-motion="reduced"], :root[data-a11y-motion="reduced"] *) {
    @slot;
  }
}
@custom-variant reader-colors (&:where(:root[data-a11y-colors] *));
@custom-variant high-contrast (&:where(:root[data-a11y-contrast="high"] *));
@custom-variant large-targets (&:where(:root[data-a11y-targets="large"] *));
@custom-variant roomy (&:where(:root[data-a11y-density="roomy"] *));
@custom-variant touch-targets {
  @media (any-pointer: coarse) {
    @slot;
  }
  &:where(:root[data-a11y-targets="large"] *) {
    @slot;
  }
}

/* \`rtl:\` is Tailwind's own, stopped at a \`dir="ltr"\`. Tailwind's matches
 * anything under a \`dir="rtl"\`, and so reaches into a chart or a code block
 * that is pinned left to right on a right-to-left page (ADR 0025). Not
 * \`:dir(rtl)\`, which says exactly this: the build rewrites it as a list of
 * languages for the browsers that lack it, and a page's \`lang\` is not its \`dir\`. */
@custom-variant rtl (&:where([dir="rtl"], [dir="rtl"] *):not(:where([dir="rtl"] [dir="ltr"], [dir="rtl"] [dir="ltr"] *)));`);

  sections.push(`
/* ==========================================================================
   Utility surface
   ==========================================================================

   Declaring the token here is what makes Tailwind emit \`bg-surface-raised\`,
   \`text-accent-primary\`, \`border-edge-subtle\` and friends. The values are
   references; the literals live in the level blocks below. */

@theme {
${resets}${TAILWIND_ALIASES}

  --font-sans: var(--ds-font-body);
  --font-display: var(--ds-font-display);
  --font-mono: var(--ds-font-mono);
}`);

  sections.push(`
/* ==========================================================================
   Fixed colours — level-independent, and that is the point
   ==========================================================================

   These three do not swap with the level. \`--color-black\` and
   \`--color-white\` below DO — they are compat aliases tracking
   \`surface.base\` and \`text.primary\`, which is why \`--color-black\`
   resolves to #ffffff on the \`white\` level. Use these when true black or
   true white is meant; use \`surface.base\` for a page ground. */

:root {
${Object.entries(FIXED_COLOURS)
  .map(([key, value]) => `  --ds-fixed-${key}: ${value};`)
  .join('\n')}
}

@theme {
${Object.keys(FIXED_COLOURS)
  .map((key) => `  --color-fixed-${key}: var(--ds-fixed-${key});`)
  .join('\n')}
}`);

  sections.push(`
/* ==========================================================================
   The web Medium — geometry and time, level-independent
   ==========================================================================

   The second axis. A Level varies colour and is selected at runtime; a Medium
   varies geometry and time and is selected at build time by which artifact is
   being emitted. Neither varies on the other's axis, so none of this appears
   inside a level block. See \`docs/adr/0004-two-axes-level-and-medium.md\`.

   \`video\` and \`graphic\` are real Media with their own numbers — a 1080p
   frame's type scale is not this one scaled — and they are emitted to their own
   artifacts rather than to a selector here. */

:root {
${mediumVariables(CSS_MEDIUM)}
}

@theme {
${mediumTheme(CSS_MEDIUM)}
}

/* The current control step — what a control given no \`size\` reads (ADR 0012).
 * \`data-control-size\` on any element sets it for the subtree; the nearest
 * declaration wins, by inheritance. */

${currentControlStep(CSS_MEDIUM)}

@theme inline {
${currentControlTheme()}
}

/* Type roles (ADR 0017), declared in \`src/theme/type.ts\`. A component writes
 * \`type-label\` or \`type-code\`, and \`type-strong\` or \`type-normal\` where one
 * part differs. \`data-type-set\` on a page picks its sizes and whether group labels are in capitals; overriding a
 * setting there (\`--ds-font-mono\`) or one role (\`--ds-role-label-strength\`)
 * swaps it for everything inside. The values are defaults: every one can be
 * changed, and a set of your own is a \`[data-type-set="yours"]\` rule. */
${typeSets()}

${typeUtilities()}

/* Looping animations — \`animate-ds-step\`, \`-step-slow\`, \`-march\`, \`-march-slow\`, \`-blink\`, \`-spin\`, \`-spin-slow\`, \`-pulse\`, \`-track\`.
 * Declared in \`src/theme/media.ts\` (\`LOOPS\`); the period is a multiple of
 * the Medium's \`considered\` duration and the keyframes are invariant.
 * \`prefers-reduced-motion\` is answered at the call site with \`motion-reduce:\`. */
@theme {
${loopTheme()}
}`);

  sections.push(`
/* ==========================================================================
   Typography roles — level-independent
   ========================================================================== */

:root {
  /* Fallback chains matter as much as the first choice: when the web font has
   * not loaded — a blocked CDN, a slow connection, the first paint — the next
   * entry decides the metrics, and a different fallback reflows the page. These
   * chains are the ones the global rules in styles.css have always used, so the
   * tokens and the globals now agree instead of quietly disagreeing.
   *
   * Every stack ends its shipped part with the two symbol faces, before any
   * system font: both are unicode-range bounded, so they draw only what the text
   * face lacks, and a symbol never falls to whatever the machine has installed.
   * check:fonts holds every rendered character to that.
   *
   * After them is a place for a consumer's face for a script these do not draw
   * (ADR 0024): \`--ds-font-body-more: "Noto Sans Arabic"\`. It comes after the
   * symbols so that no character the package draws itself changes, and before
   * the system's so that the script is not left to the machine. Unset, it
   * repeats the first face, which adds nothing. */
  --ds-font-display: var(--font-barlow, "Barlow"), "Symbols Nerd Font Mono", "DS Symbols", var(--ds-font-display-more, var(--font-barlow, "Barlow")), sans-serif;
  --ds-font-body: var(--font-barlow, "Barlow"), "Symbols Nerd Font Mono", "DS Symbols", var(--ds-font-body-more, var(--font-barlow, "Barlow")), -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  --ds-font-mono: var(--font-jetbrains-mono, "JetBrains Mono"), "Symbols Nerd Font Mono", "DS Symbols", var(--ds-font-mono-more, var(--font-jetbrains-mono, "JetBrains Mono")), "Courier New", monospace;
}`);

  sections.push(`
/* ==========================================================================
   The ladder
   ========================================================================== */
`);

  for (const level of THEME_LEVELS) {
    const definition = LEVELS[level];
    // The first level doubles as the unthemed default so a consumer who forgets
    // to set data-theme gets a complete, legible palette rather than a
    // half-painted page.
    const selector =
      level === firstLevel ? `:root, [data-theme="${level}"]` : `[data-theme="${level}"]`;

    sections.push(`/* ${definition.label} — ${definition.description} */
${selector} {
  color-scheme: ${definition.polarity};
  --ds-ink-weight: ${INK_WEIGHT[definition.polarity]};

${levelVariables(definition)}

${TAILWIND_ALIASES}

}
`);
  }

  sections.push(readerSettings());

  sections.push(`/* Native form controls, scrollbars and the caret follow \`color-scheme\`, which
 * each level declares above. Without it a light level renders dark scrollbars
 * and an unreadable date picker while every styled element looks correct. */
`);

  // Applied on every themed root, not only the document, so a nested panel of the
  // other polarity takes its own weight. In the base layer because the level
  // blocks above are unlayered: written there, the weight would beat `font-bold`
  // on the element that carries data-theme.
  sections.push(`/* Running-text weight by polarity — INK_WEIGHT in src/theme/levels.ts. */
@layer base {
  :root, [data-theme] {
    font-weight: var(--ds-ink-weight);
  }
}
`);

  return `${sections.join('\n')}`.replace(/\n{3,}/g, '\n\n').trimStart() + '\n';
}

const outputs = [[OUTPUT, render()], [STRICT_OUTPUT, render(true)]];
const check = process.argv.includes('--check');

for (const [output, css] of outputs) {
  if (check) {
    let existing = '';
    try {
      existing = readFileSync(output, 'utf8');
    } catch {
      console.error(`${path.basename(output)} is missing. Run \`pnpm tokens:build\`.`);
      process.exit(1);
    }
    if (existing !== css) {
      console.error(
        `${path.basename(output)} is out of date with src/theme/levels.ts.\nRun \`pnpm tokens:build\` and commit the result.`,
      );
      process.exit(1);
    }
    console.log(`${path.basename(output)} is up to date (${THEME_LEVELS.length} levels).`);
  } else {
    writeFileSync(output, css, 'utf8');
    console.log(
      `Wrote src/${path.basename(output)} — ${THEME_LEVELS.length} levels: ${THEME_LEVELS.join(', ')}`,
    );
  }
}
