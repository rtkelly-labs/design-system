/**
 * The rules that say what a consumer may change, and what belongs to the system (ADR 0025).
 *
 * A consumer places a part, and asks for another look by prop. These find the two ways round that:
 *
 *   - `setVariable`: a `--ds-*` variable given another value. The ones a consumer may set are in `OPEN_VARIABLES`.
 *   - `restyledPart`: a part selected by its `data-slot` and given another look. Selecting one to place it, size
 *     it or find it is what a public slot name is for (ADR 0020), and passes.
 *
 * Unlike type and colour these need a declaration's selector, so a stylesheet is read as blocks and not by line.
 */

import type { Intent } from './intents.ts';
import { scanRules, type Finding } from './tokenRules.ts';

export type OverrideRuleId = 'setVariable' | 'restyledPart';

export interface OverrideRule {
  id: OverrideRuleId;
  label: string;
  /** What in `DESIGN.md` it enforces. */
  intent: Intent;
  fix: string;
}

export const OVERRIDE_RULES: readonly OverrideRule[] = [
  {
    id: 'setVariable',
    intent: 'part',
    label: 'A variable of the system given another value',
    fix: 'Use the value as it is, or pick another role or size. You may set --ds-role-*, --ds-font-*, --ds-weight-*, --ds-word-*, --ds-heading-hyphens, --ds-focus-color and --ds-focus-offset.',
  },
  {
    id: 'restyledPart',
    intent: 'part',
    label: "A part's colour, edge, type or padding changed through its data-slot",
    fix: "Use the component's own prop, such as variant, size or intent. If none fits, that is a design-system change. Placing or sizing a part is fine.",
  },
];

/** The type settings, hyphens among them, and every field of a role (ADR 0017), a face for another script (ADR 0024), and where a focus ring sits. */
export const OPEN_VARIABLES = /^--ds-(?:(?:role|font|weight|word)-|heading-hyphens$|focus-(?:color|offset)$)/;

const LOOK_PROPERTY =
  /^(?:color|background(?:-.+)?|border(?!-(?:spacing|collapse)$)(?:-.+)?|outline(?:-.+)?|(?:box|text)-shadow|font(?:-.+)?|line-height|letter-spacing|text-(?:transform|decoration(?:-.+)?)|padding(?:-.+)?)$/;

const LOOK_UTILITY =
  /^(?:(?:bg|border(?!-(?:spacing|collapse))|outline|ring|shadow|rounded|font|type|leading|tracking|p[xytrblse]?)(?:-|$)|text-(?!(?:left|right|center|start|end|justify|wrap|nowrap|balance|pretty|ellipsis|clip)$)|(?:uppercase|lowercase|capitalize|normal-case|underline|no-underline|italic)$)/;

const blank = (text: string) => text.replace(/[^\n]/g, ' ');

const STRING = /"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|`[^`\n]*`|\burl\([^"')]*\)/;
/** A line comment, and a regular expression where a value can start. */
const SCRIPT = /\/\/.*|(?<=(?:[=(,:[!&|?{};]|\breturn)\s*)\/(?![*/])(?:\\.|\[(?:\\.|[^\]\\\n])*\]|[^/\\[\n])+\//;
const blockComments = (...kept: RegExp[]) => new RegExp(`(${kept.map((one) => one.source).join('|')})|/\\*[\\s\\S]*?\\*/`, 'gi');
const IN_CSS = blockComments(STRING);
const IN_CODE = blockComments(STRING, SCRIPT);

/** The source with its block comments blanked. What looks like the start of one in a string or a `url()` is not: `content: "/*"`. */
function withoutComments(source: string, block: RegExp, html = false): string {
  const text = source.replace(block, (all, kept?: string) => kept ?? blank(all));
  return html ? text.replace(/<!--[\s\S]*?-->/g, blank) : text;
}

/** The text with each `:has(…)` and `:not(…)` taken out: they ask about a part, and select something else. */
function withoutConditions(selector: string): string {
  let out = selector;
  for (let at = out.search(/:(?:has|not)\(/); at >= 0; at = out.search(/:(?:has|not)\(/)) {
    let depth = 0;
    let end = out.indexOf('(', at);
    for (; end < out.length; end++) {
      if (out[end] === '(') depth++;
      else if (out[end] === ')' && --depth === 0) break;
    }
    out = out.slice(0, at) + out.slice(end + 1);
  }
  return out;
}

/** Split where `separator` matches outside brackets and parentheses. */
function splitOutside(text: string, separator: RegExp): string[] {
  const parts = [''];
  let depth = 0;
  for (const char of text) {
    if (char === '[' || char === '(') depth++;
    if (char === ']' || char === ')') depth--;
    if (depth === 0 && separator.test(char)) parts.push('');
    else parts[parts.length - 1] += char;
  }
  return parts;
}

/** Whether what a selector selects is a part of the system, and not something in or round one. */
function selectsPart(selector: string, slots: ReadonlySet<string>): boolean {
  const subject = splitOutside(withoutConditions(selector), /[\s>+~]/).filter(Boolean).at(-1) ?? '';
  return [...subject.matchAll(/\[\s*data-slot\s*(\^?)=\s*['"]?([\w-]+)['"]?\s*\]/g)].some(([, prefix, name]) =>
    prefix ? [...slots].some((slot) => slot.startsWith(name)) : slots.has(name),
  );
}

const tidy = (text: string) => text.replace(/\s+/g, ' ').trim();

function scanStylesheet(source: string, slots: ReadonlySet<string>): { ruleId: OverrideRuleId; at: number; match: string }[] {
  const found: { ruleId: OverrideRuleId; at: number; match: string }[] = [];
  const css = withoutComments(source, IN_CSS);
  const open: string[] = [];
  let from = 0;

  const declaration = (end: number) => {
    const text = css.slice(from, end);
    const named = /^\s*(--[\w-]+|[a-z-]+)\s*:/i.exec(text);
    if (!named) return;
    const property = named[1].startsWith('--') ? named[1] : named[1].toLowerCase();
    const at = from + text.search(/\S/);
    if (property.startsWith('--ds-')) {
      if (!OPEN_VARIABLES.test(property)) found.push({ ruleId: 'setVariable', at, match: tidy(text) });
      return;
    }
    if (!LOOK_PROPERTY.test(property)) return;
    // `&` is the selector outside it. Without one, a nested rule selects something inside. Each is a list.
    const selectors = open
      .filter((own) => !own.startsWith('@'))
      .reduce<string[]>(
        (outer, own) =>
          outer.flatMap((around) =>
            splitOutside(own, /,/).map((one) => (one.includes('&') ? one.replaceAll('&', around) : `${around} ${one}`)),
          ),
        [''],
      );
    if (selectors.some((selector) => selectsPart(selector, slots))) {
      found.push({ ruleId: 'restyledPart', at, match: `${selectors.map(tidy).join(', ')} { ${property} }` });
    }
  };

  for (let i = 0; i < css.length; i++) {
    const char = css[i];
    if (char === '"' || char === "'") {
      for (i++; i < css.length && css[i] !== char && css[i] !== '\n'; i++) if (css[i] === '\\') i++;
    } else if (char === '(') {
      // `url(data:…;base64,…)` holds a semicolon that ends nothing.
      if (/url$/i.test(css.slice(i - 3, i))) while (i < css.length && css[i] !== ')') i++;
    } else if (char === '{') {
      open.push(tidy(css.slice(from, i)));
      from = i + 1;
    } else if (char === ';' || char === '}') {
      declaration(i);
      if (char === '}') open.pop();
      from = i + 1;
    }
  }
  return found;
}

/** A class with its variants, whose brackets can hold brackets: `[&>[data-slot=x]]:hover:bg-y`. */
const CLASS = /(?:[^\s"'`[\]]|\[(?:[^\s[\]]|\[[^\s[\]]*\])*\])+/g;

function scanMarkup(source: string, slots: ReadonlySet<string>): { ruleId: OverrideRuleId; at: number; match: string }[] {
  const found: { ruleId: OverrideRuleId; at: number; match: string }[] = [];
  // `[--ds-x:…]`, `'--ds-x': …` and `setProperty('--ds-x', …)`, and not one arm of a condition, a `case` or a type.
  for (const match of source.matchAll(/(?<!(?:\?|\bcase)\s*['"`]?)(--ds-[\w-]+)(?=['"`]?\]?\s*:(?!\s*(?:string|number)\b))|(?<=\bsetProperty\(\s*['"`])(--ds-[\w-]+)/g)) {
    if (!OPEN_VARIABLES.test(match[0])) found.push({ ruleId: 'setVariable', at: match.index, match: match[0] });
  }
  for (const match of source.matchAll(CLASS)) {
    if (!match[0].includes('data-slot')) continue;
    const variants = splitOutside(match[0], /:/);
    const utility = variants.pop()!.replace(/^!|!$/g, '');
    // `[padding:0]` is the property itself.
    const written = /^\[([a-z-]+):/i.exec(utility)?.[1].toLowerCase();
    if (!(written ? LOOK_PROPERTY : LOOK_UTILITY).test(written ?? utility)) continue;
    const reaches = variants.some(
      (variant) =>
        variant.startsWith('[') && variant.includes('&') &&
        splitOutside(variant.slice(1, -1).replaceAll('_', ' '), /,/).some((selector) => selectsPart(selector, slots)),
    );
    if (reaches) found.push({ ruleId: 'restyledPart', at: match.index, match: match[0] });
  }
  return found;
}

/**
 * Every override in one file's source. `slots` is the system's own slot names, so a consumer's `data-slot` is its own.
 */
export function scanOverrideRules(file: string, source: string, slots: ReadonlySet<string>): Finding<OverrideRuleId>[] {
  const lines = source.split('\n');
  let found: ReturnType<typeof scanMarkup>;
  if (file.endsWith('.css')) found = scanStylesheet(source, slots);
  else {
    // A comment that names a variable sets nothing. What `scanRules` reads is what is not one.
    const code = scanRules(withoutComments(source, IN_CODE, /\.(?:html|mdx)$/.test(file)), [{ id: 'line', pattern: /^.*$/gm }]).map((line) => line.match).join('\n');
    const styles: { css: string; offset: number }[] = [];
    const markup = code.replace(/(<style\b[^>]*>)([\s\S]*?)(<\/style>)/gi, (all, start: string, css: string, _end: string, at: number) => {
      styles.push({ css, offset: at + start.length });
      return start + blank(css) + all.slice(start.length + css.length);
    });
    found = scanMarkup(markup, slots);
    for (const { css, offset } of styles) {
      found.push(...scanStylesheet(css, slots).map((one) => ({ ...one, at: one.at + offset })));
    }
  }
  return found
    .sort((a, b) => a.at - b.at)
    .map(({ ruleId, at, match }) => {
      const line = source.slice(0, at).split('\n').length;
      return { ruleId, line, match, text: lines[line - 1].trim() };
    });
}
