/**
 * The rules that say a colour must be addressed as a role.
 *
 * These live here, in one place, because two very different things enforce them:
 *
 *   - `scripts/check-tokens.mjs` runs them over `src/components` and
 *     `src/stories` as a **ratchet**. Those files carry pre-existing debt, so
 *     each rule has a budget and CI fails only when a number rises.
 *   - `@umbound/design-system-report`'s linter runs them over a report's TSX
 *     at **budget zero**. A
 *     report is new code written today; there is no debt to grandfather, and a
 *     hex literal in one renders identically on `slate` and on `sketch`, which
 *     is the whole failure the ladder exists to prevent.
 *
 * The check script imports this `.ts` file directly — Node strips the types.
 * That is worth preserving: the previous arrangement had the rules written out
 * in a script, so anything else wanting them had to copy the regexes, and a copy
 * is a rule that silently stops matching the original.
 */

import type { Intent } from './intents.ts';

export interface TokenRule {
  id: 'hex' | 'colourNumbers' | 'rawPalette' | 'legacyAlias' | 'darkVariant';
  label: string;
  /** What it enforces, and so why. */
  intent: Intent;
  /** Global, so callers must use `match`/`matchAll`, which reset `lastIndex`. */
  pattern: RegExp;
  fix: string;
}

export const TOKEN_RULES: readonly TokenRule[] = [
  {
    id: 'hex',
    label: 'Hex literals',
    intent: 'colour',
    pattern: /#[0-9a-fA-F]{3,8}\b/g,
    fix: 'Use a --ds-* token or a semantic utility (bg-surface-raised, text-accent-primary).',
  },
  {
    id: 'colourNumbers',
    label: 'Colours written as numbers, such as rgb()',
    intent: 'colour',
    // `rgba(0, 0, 0, 0)` is what a browser answers for no colour, so code compares with it.
    pattern: /\b(?:rgba?|hsla?|hwb|(?:ok)?(?:lab|lch))\((?!(?:\s*0\s*,){3}\s*0\s*\))\s*[+-]?[\d.][^()]*\)/g,
    fix: 'Use a --ds-* token or a semantic utility. For a fainter one, mix it: color-mix(in oklab, var(--ds-text-primary) 12%, transparent).',
  },
  {
    id: 'rawPalette',
    label: 'Literal Tailwind palette utilities',
    intent: 'colour',
    pattern:
      /\b(?:bg|text|border(?:-[trblxyse])?|divide|placeholder|ring|from|to|via|fill|stroke|outline|shadow|decoration|caret|accent)-(?:white|black|zinc|gray|slate|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)(?:-\d{2,3})?(?:\/\d{1,3})?\b/g,
    fix: 'Use the semantic utilities: bg-surface-*, text-content-*, border-edge-*, text-intent-*.',
  },
  {
    id: 'legacyAlias',
    label: 'Legacy brutalist-* colour aliases',
    intent: 'colour',
    // `brutalist-card` / `-btn` / `-badge` are component classes in styles.css,
    // already written against roles — they are not colour names and stay.
    pattern: /\bbrutalist-(?:cyan|neonCyan|pink|yellow|neonGreen|green|cyberOrange|darkBg|shadow-color)\b/g,
    fix: 'Use accent-*/intent-* utilities or --ds-* tokens. Blocks removing the compat block in theme.css.',
  },
  {
    id: 'darkVariant',
    label: 'dark: colour variants',
    intent: 'themes',
    pattern: /\bdark:(?:bg|text|border|divide|placeholder|ring|from|to|via)-/g,
    fix: 'Tokens switch on their own. dark: is only for non-colour utilities, and matches every dark level.',
  },
];

export interface Finding<Id extends string = string> {
  ruleId: Id;
  line: number;
  match: string;
  /** The trimmed source line, or lines when the match runs over several, for pointing at the offence. */
  text: string;
}

const blank = (text: string) => ' '.repeat(text.length);

/** `* {`, `*, *::before {`, or the first line of a selector list. */
const SELECTOR = /^\*(?:[^{]*\{|\s*,)/;

/**
 * Rule matching, shared by the ratchet, `ds-lint` and the report linter.
 *
 * Comment lines are skipped, and that is not a loophole being left open: this
 * very file, `AGENTS.md`'s examples and the rules' own `fix` strings all name
 * the forbidden patterns in prose. Without the skip the checker's first finding
 * would be itself. A line that starts with `*` is a comment too, unless it is
 * outside a block comment and reads as CSS's universal selector.
 *
 * Each pattern is matched against the whole source, so one that allows
 * whitespace after a colon also finds a value written on the next line.
 */
export function scanRules<Id extends string>(
  source: string,
  rules: readonly { id: Id; pattern: RegExp }[],
): Finding<Id>[] {
  const lines = source.split('\n');
  const starts: number[] = [];
  let offset = 0;
  let open = false;
  const code = lines
    .map((line) => {
      starts.push(offset);
      offset += line.length + 1;
      const text = line.trim();
      const starred = text.startsWith('*') && (open || !SELECTOR.test(text));
      const comment = starred || text.startsWith('//') || text.startsWith('/*');
      const opens = line.lastIndexOf('/*');
      const closes = line.lastIndexOf('*/');
      if (opens >= 0 || closes >= 0) open = opens > closes;
      if (!comment) return line;
      // Code can follow the block comments that end on this line.
      const from = line.length - line.trimStart().length + (text.startsWith('/*') ? 2 : 0);
      const end = text.startsWith('//') ? -1 : line.indexOf('*/', from);
      if (end < 0) return blank(line);
      const rest = line.slice(end + 2).replace(/^(?:\s*\/\*.*?\*\/)+/, blank);
      return blank(line.slice(0, end + 2)) + (/^\s*\/[/*]/.test(rest) ? blank(rest) : rest);
    })
    .join('\n');

  const found = rules.flatMap((rule) =>
    [...code.matchAll(rule.pattern)].map((match) => ({ rule, at: match.index, match: match[0] })),
  );
  found.sort((a, b) => a.at - b.at);

  let first = 0;
  return found.map(({ rule, at, match }) => {
    while (first + 1 < starts.length && starts[first + 1] <= at) first++;
    const last = first + match.split('\n').length;
    const text = lines.slice(first, last).join('\n').trim();
    return { ruleId: rule.id, line: first + 1, match: match.replace(/\s*\n\s*/g, ' '), text };
  });
}

/** Every colour-instead-of-role violation in one file's source. */
export function scanTokenRules(source: string): Finding<TokenRule['id']>[] {
  return scanRules(source, TOKEN_RULES);
}

/** Every line that claims an exception with `marker`, and the reason written after it. */
export function exceptionsIn(source: string, marker: string): { line: number; reason: string }[] {
  return source.split('\n').flatMap((text, index) => {
    const at = text.indexOf(marker);
    if (at < 0) return [];
    const reason = text.slice(at + marker.length).replace(/\*\/.*$|-->.*$/, '').trim();
    return [{ line: index + 1, reason }];
  });
}
