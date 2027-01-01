/**
 * The rules that say type is asked for by role, for code outside this package.
 *
 * The type counterpart of `tokenRules.ts` (ADR 0017), and here for the same
 * reason: a copy of a rule is a rule that silently stops matching the original.
 * A consumer runs them at **budget zero**, with the `ds-lint` command.
 *
 * What passes: the roles (`type-label`, `type-strong`), the scale ADR 0017
 * leaves for a consumer's own use (`text-caption` … `text-hero`, `font-bold`),
 * any `var(--ds-*)`, `inherit`, and `0` (the hidden-text idiom). What fails is a
 * size or weight written as a value.
 */

import type { RuleIntent } from './intents.ts';
import { exceptionsIn, scanRules, type Finding } from './tokenRules.ts';

export interface TypeRule {
  id:
    | 'tailwindSize' | 'tailwindWeight' | 'arbitraryType' | 'cssSize' | 'cssWeight' | 'cssShorthand' | 'inlineStyle'
    | 'rawFace' | 'rawWeight' | 'rawStep';
  label: string;
  /** What it enforces, and so why. */
  intent: RuleIntent;
  /** Global, so callers must use `match`/`matchAll`, which reset `lastIndex`. */
  pattern: RegExp;
  fix: string;
}

export const TYPE_RULES: readonly TypeRule[] = [
  {
    id: 'tailwindSize',
    label: "Tailwind's default type sizes",
    intent: 'type',
    pattern: /\btext-(?:xs|sm|base|lg|xl|[2-9]xl)\b(?![\w-])/g,
    fix: 'Use a role: type-heading-1 to type-heading-4, type-body, type-label, type-note, type-data, type-stat, type-code, type-status, type-group.',
  },
  {
    id: 'tailwindWeight',
    label: "Tailwind's weights outside the scale",
    intent: 'type',
    pattern: /\bfont-(?:thin|extralight|light|normal|medium|semibold|extrabold)\b(?![\w-])/g,
    fix: 'Use type-strong or type-normal beside a role, or font-regular, font-bold or font-black.',
  },
  {
    id: 'arbitraryType',
    label: 'Arbitrary type sizes and weights',
    intent: 'type',
    pattern: /\b(?!(?:text|leading)-\[(?:length:)?var\(--ds-[\w-]+\)\])(?:text-\[(?:\d|\.\d|length:|calc|clamp|min\(|max\()[^\]]*\]|font-\[\d[^\]]*\]|leading-\[[^\]]+\])/g,
    fix: 'Use a role, such as type-label. If none fits, that is a design-system change, not a local value.',
  },
  {
    id: 'cssSize',
    label: 'font-size written as a value',
    intent: 'type',
    pattern: /\bfont-size\s*:(?!\s*(?:var\(--ds-|inherit\b|0(?:px|r?em|%)?\s*(?:!important\s*)?(?:[;}]|$)))\s*[^;}\s][^;}\n]*/gm,
    fix: 'Put a role on the element, such as type-label. In a stylesheet, use font-size: var(--ds-type-body) with line-height: var(--ds-leading-body).',
  },
  {
    id: 'cssWeight',
    label: 'font-weight written as a value',
    intent: 'type',
    pattern: /\bfont-weight\s*:(?!\s*(?:var\(--ds-|inherit\b))\s*[^;}\s][^;}\n]*/g,
    fix: 'Use font-weight: var(--ds-weight-regular), var(--ds-weight-bold) or var(--ds-weight-black).',
  },
  {
    id: 'cssShorthand',
    label: 'font shorthand with a written size or weight',
    intent: 'type',
    pattern: /\bfont\s*:\s*(?:[^;:{}]*?\d(?:\.\d+)?(?:px|rem|em|pt|%)|\d{3}\b|(?:bold|bolder|lighter)\b)[^;}\n]*/g,
    fix: 'Write font: var(--ds-weight-bold) var(--ds-type-body)/var(--ds-leading-body) var(--ds-font-body).',
  },
  {
    id: 'inlineStyle',
    label: 'Inline fontSize or fontWeight',
    intent: 'type',
    // A keyword must be the whole string, and not one arm of a type (`'normal' | 'bold'`).
    pattern:
      /\bfont(?:Size(?!\s*[:=]\s*\{?\s*['"`]?0(?:px|r?em|%)?(?![\w.%]))|Weight)\s*[:=]\s*\{?\s*(?:['"`]?\d[\w.%]*|(['"`])(?:bold|bolder|lighter|normal|(?:x{1,2}-)?small|medium|(?:x{1,3}-)?large|smaller|larger)\1(?!\s*\|))/g,
    fix: "Use a role, such as type-label, or 'var(--ds-type-body)' when the value must be inline.",
  },
];

/**
 * What `ds-lint --roles-only` adds: with these, a role is the only way to ask for type. This package holds its own
 * components to them. A consumer may use the scale directly, so there they are asked for.
 */
export const ROLE_ONLY_RULES: readonly TypeRule[] = [
  {
    id: 'rawFace',
    label: 'A font face without a role',
    intent: 'type',
    // `font-mono`, and `font-[…]` or `font-(…)` unless it starts with a digit, which `arbitraryType` finds.
    pattern: /(?<![\w-])font-(?:(?:sans|serif|mono|display)\b(?![\w-])|\[(?!\d)[^\]\s]*\]|\([^)\s]*\))/g,
    fix: 'Use type-code for code and type-data for figures. Every other role sets its own face.',
  },
  {
    id: 'rawWeight',
    label: 'A weight of the scale without a role',
    intent: 'type',
    pattern: /(?<![\w-])font-(?:regular|bold|black)\b(?![\w-])/g,
    fix: 'Use a role that is bold (type-label, type-status, type-group), or type-strong or type-normal beside a role.',
  },
  {
    id: 'rawStep',
    label: 'A size of the scale without a role',
    intent: 'type',
    pattern: /(?<![\w-])text-(?:caption|body|lead|title|display|hero)\b(?![\w-])/g,
    fix: 'Use a role: type-heading-1 to type-heading-4, type-body, type-label, type-note, type-data or type-stat.',
  },
];

/**
 * A line containing this marker is an exception, written at the site with its
 * reason after the colon. `scanTypeRules` skips it and `typeExceptions` lists it,
 * so an exception is visible rather than a silenced rule.
 */
export const TYPE_EXCEPTION_MARKER = 'ds-allow-type:';

/**
 * `@font-face` declares what a face *can* draw, not what text uses, so its
 * `font-weight` range and any `font-size` descriptor are not findings. The block
 * is blanked rather than removed so line numbers still point at the source.
 */
function withoutFontFaces(source: string): string {
  return source.replace(/@font-face\s*\{[^}]*\}/g, (block) => block.replace(/[^\n]/g, ''));
}

/** Every type-by-value violation in one file's source, exceptions excluded. `rolesOnly` adds `ROLE_ONLY_RULES`. */
export function scanTypeRules(source: string, { rolesOnly = false } = {}): Finding<TypeRule['id']>[] {
  const rules = rolesOnly ? [...TYPE_RULES, ...ROLE_ONLY_RULES] : TYPE_RULES;
  return scanRules(withoutFontFaces(source), rules).filter(
    (finding) => !finding.text.includes(TYPE_EXCEPTION_MARKER),
  );
}

/** Every line that claims an exception, with the reason it gives. */
export const typeExceptions = (source: string) => exceptionsIn(source, TYPE_EXCEPTION_MARKER);
