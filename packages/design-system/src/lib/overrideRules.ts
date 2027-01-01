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
    fix: 'Use the value as it is, or pick another role or size. You may set --ds-role-*, --ds-font-*, --ds-weight-*, --ds-word-*, --ds-focus-color and --ds-focus-offset.',
  },
  {
    id: 'restyledPart',
    intent: 'part',
    label: "A part's colour, edge, type or padding changed through its data-slot",
    fix: "Use the component's own prop, such as variant, size or intent. If none fits, that is a design-system change. Placing or sizing a part is fine.",
  },
];

/** The type settings and every field of a role (ADR 0017), a face for another script (ADR 0024), and where a focus ring sits. */
export const OPEN_VARIABLES = /^--ds-(?:(?:role|font|weight|word)-|focus-(?:color|offset)$)/;

const LOOK_PROPERTY =
  /^(?:all|color|background(?:-.+)?|border(?!-(?:spacing|collapse)$)(?:-.+)?|outline(?:-.+)?|(?:box|text)-shadow|font(?:-.+)?|line-height|letter-spacing|text-(?:transform|decoration(?:-.+)?)|padding(?:-.+)?)$/;

const LOOK_UTILITY =
  /^(?:(?:bg|border(?!-(?:spacing|collapse))|outline|ring|shadow|rounded|font|type|leading|tracking|p[xytrblse]?)(?:-|$)|text-(?!(?:left|right|center|start|end|justify|wrap|nowrap|balance|pretty|ellipsis|clip)$)|(?:uppercase|lowercase|capitalize|normal-case|underline|no-underline|(?:not-)?italic)$)/;

const blank = (text: string) => text.replace(/[^\n]/g, ' ');

const STRING = /"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|`[^`\n]*`|\burl\([^"')]*\)/;
/** A line comment, and a regular expression where a value can start. */
const SCRIPT = /\/\/.*|(?<=(?:[=(,:[!&|?{};]|\breturn)\s*)\/(?![*/])(?:\\.|\[(?:\\.|[^\]\\\n])*\]|[^/\\[\n])+\//;
const blockComments = (...kept: RegExp[]) => new RegExp(`(${kept.map((one) => one.source).join('|')})|/\\*[\\s\\S]*?\\*/`, 'gi');
const IN_CSS = blockComments(STRING);
const IN_CODE = blockComments(STRING, SCRIPT);

/** The source with its block comments blanked. What looks like the start of one in a string or a `url()` is not: `content: "/*"`. */
function withoutComments(source: string, block: RegExp, html = false): string {
  const text = source.replace(block, (all, kept: string | undefined, at: number) =>
    // A page has no line comments, and neither has an address: `https://`.
    kept && (html || !kept.startsWith('//') || source[at - 1] === ':') ? kept : blank(all),
  );
  return html ? text.replace(/<!--[\s\S]*?-->/g, blank) : text;
}

/** The selector with each of these functions replaced by `*`, which keeps its place, and what was in them. */
function takeOut(selector: string, functions: RegExp): { rest: string; taken: string[] } {
  const taken: string[] = [];
  let rest = selector;
  for (let at = rest.search(functions); at >= 0; at = rest.search(functions)) {
    const start = rest.indexOf('(', at);
    let end = start;
    for (let depth = 0; end < rest.length; end++) {
      if (rest[end] === '(') depth++;
      else if (rest[end] === ')' && --depth === 0) break;
    }
    taken.push(rest.slice(start + 1, end));
    rest = `${rest.slice(0, at)}*${rest.slice(end + 1)}`;
  }
  return { rest, taken };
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
  // `:has(…)` and `:not(…)` ask about a part, and select something else. `:is(…)` and `:where(…)` select what is in them.
  const asked = takeOut(selector, /:(?:has|not)\(/).rest;
  const subject = splitOutside(asked, /[\s>+~]/).filter(Boolean).at(-1) ?? '';
  const { rest, taken } = takeOut(subject, /:(?:is|where)\(/);
  return (
    [...rest.matchAll(/\[\s*data-slot\s*(\^?)=\s*['"]?([\w-]+)['"]?\s*\]/g)].some(([, prefix, name]) =>
      prefix ? [...slots].some((slot) => slot.startsWith(name)) : slots.has(name),
    ) || taken.some((list) => splitOutside(list, /,/).some((one) => selectsPart(one, slots)))
  );
}

/**
 * What a list of selectors selects when it is inside another. `&` is the one outside, and without it a nested rule
 * selects something inside. Of each list one that selects a part and one that does not are kept, since the rest
 * come to the same and lists in lists multiply.
 */
function nest(outer: readonly string[], list: string, slots: ReadonlySet<string>): string[] {
  const all = outer.flatMap((around) =>
    splitOutside(list, /,/).map((one) => tidy(one.includes('&') ? one.replaceAll('&', around) : `${around} ${one}`)),
  );
  return [all.find((one) => selectsPart(one, slots)), all.find((one) => !selectsPart(one, slots))].filter((one) => one !== undefined);
}

/** A class: whether it changes a look, and what it is given to once its variants are read from the left. */
function readClass(name: string, outer: readonly string[], slots: ReadonlySet<string>): { look: boolean; part: string | undefined } {
  const variants = splitOutside(name, /:/);
  const utility = variants.pop()!.replace(/^!|!$/g, '');
  // `[padding:0]` is the property itself.
  const written = /^\[([a-z-]+):/i.exec(utility)?.[1].toLowerCase();
  const reached = variants.reduce<readonly string[]>((around, variant) => {
    if (variant === '*') return nest(around, '& > *', slots);
    if (variant === '**') return nest(around, '& *', slots);
    // `has-data-[…]` and `group-data-[…]` ask about another element, and move nothing.
    const slot = /^data-\[(slot\^?=.+)\]$/.exec(variant);
    if (slot) return nest(around, `&[data-${slot[1]}]`, slots);
    return variant.startsWith('[') && variant.includes('&') ? nest(around, variant.slice(1, -1).replaceAll('_', ' '), slots) : around;
  }, outer);
  return {
    look: (written ? LOOK_PROPERTY : LOOK_UTILITY).test(written ?? utility),
    part: reached.find((one) => selectsPart(one, slots)),
  };
}

const tidy = (text: string) => text.replace(/\s+/g, ' ').trim();

function scanStylesheet(source: string, slots: ReadonlySet<string>): { ruleId: OverrideRuleId; at: number; match: string }[] {
  const found: { ruleId: OverrideRuleId; at: number; match: string }[] = [];
  const css = withoutComments(source, IN_CSS);
  const open: string[] = [];
  let from = 0;

  const declaration = (end: number) => {
    const text = css.slice(from, end);
    const at = from + text.search(/\S/);
    const around = () => open.filter((own) => !own.startsWith('@')).reduce<string[]>((outer, own) => nest(outer, own, slots), ['']);
    if (/^\s*@apply\s/.test(text)) {
      for (const { 0: name } of text.replace('@apply', '').matchAll(CLASS)) {
        const variable = /\[(--ds-[\w-]+):/.exec(name)?.[1];
        if (variable && !OPEN_VARIABLES.test(variable)) found.push({ ruleId: 'setVariable', at, match: name });
        const { look, part } = readClass(name, around(), slots);
        if (look && part) found.push({ ruleId: 'restyledPart', at, match: `${part} { @apply ${name} }` });
      }
      return;
    }
    const named = /^\s*(--[\w-]+|[a-z-]+)\s*:/i.exec(text);
    if (!named) return;
    const property = named[1].startsWith('--') ? named[1] : named[1].toLowerCase();
    if (property.startsWith('--ds-')) {
      if (!OPEN_VARIABLES.test(property)) found.push({ ruleId: 'setVariable', at, match: tidy(text) });
      return;
    }
    if (!LOOK_PROPERTY.test(property)) return;
    const part = around().find((selector) => selectsPart(selector, slots));
    if (part) found.push({ ruleId: 'restyledPart', at, match: `${part} { ${property} }` });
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

/** What a type's braces follow: its name, `&`, `|`, `<`, `as`, and the `:` of a variable, a parameter or what a function returns. */
const BEFORE_TYPE = new RegExp(
  [
    /\binterface\s[^{}]*$/,
    /\btype\s+\w[^={}]*=[^={}]*$/,
    /(?:^|[^&])&$|(?:^|[^|])\|$|<$/,
    /\b(?:as|satisfies)$/,
    /\)\s*:$/,
    /(?:\b(?:const|let|var)|\()\s*(?:\w+|[{[][^(){}]*[}\]])\??\s*:$/,
  ]
    .map((one) => one.source)
    .join('|'),
);

/** Whether the braces round this hold the members of a type, as far as what is before them says. */
function inType(source: string, at: number): boolean {
  let depth = 0;
  for (let i = at - 1; i >= 0; i--) {
    if (source[i] === '}') depth++;
    else if (source[i] === '{' && --depth < 0) {
      const before = source.slice(Math.max(0, i - 200), i).trimEnd();
      // `open ? own(size) : {` is a value, whatever it chooses between.
      const flat = before.replace(/\([^()]*\)|\{[^{}]*\}|\[[^[\]]*\]/g, '');
      if (/\?(?![.?:])[^:?]*:$/.test(flat)) return false;
      if (BEFORE_TYPE.test(before)) return true;
      // `style: {` is a member of whatever is round it.
      if (!/[\w'"]\??\s*:$/.test(before)) return false;
      depth = 0;
    }
  }
  return false;
}

/** A name and what shows it is being set: a key, and `[--ds-x:…]` or a declaration. */
const KEY = /(?<!(?:\?|\bcase)\s*)(['"`])(--ds-[\w-]+)\1(?:\s+as\s+[^\]\n]+(?=\]))?\s*\]?\s*:/g;
const DECLARED =
  /(?:[[{;]\s*|\bstyle\s*=\s*\{?\s*["'`]\s*|\bcssText\s*\+?=\s*["'`]\s*|\bsetAttribute\(\s*["']style["']\s*,\s*["'`]\s*)(--ds-[\w-]+)\s*:|^[ \t]*(--ds-[\w-]+)[ \t]*:.*;[ \t]*$|\bsetProperty\(\s*['"`](--ds-[\w-]+)/gm;

function scanMarkup(source: string, slots: ReadonlySet<string>): { ruleId: OverrideRuleId; at: number; match: string }[] {
  const found: { ruleId: OverrideRuleId; at: number; match: string }[] = [];
  const set = (match: RegExpExecArray, name: string) => {
    if (!OPEN_VARIABLES.test(name)) found.push({ ruleId: 'setVariable', at: match.index + match[0].indexOf(name), match: name });
  };
  for (const match of source.matchAll(KEY)) if (!inType(source, match.index)) set(match, match[2]);
  for (const match of source.matchAll(DECLARED)) set(match, match[1] ?? match[2] ?? match[3]);
  for (const match of source.matchAll(CLASS)) {
    if (!/data-(?:slot|\[slot)/.test(match[0])) continue;
    const { look, part } = readClass(match[0], [''], slots);
    if (look && part) found.push({ ruleId: 'restyledPart', at: match.index, match: match[0] });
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
