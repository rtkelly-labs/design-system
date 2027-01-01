/**
 * The rules that say what a consumer may change, and what belongs to the system (ADR 0025).
 *
 * A consumer places a part, and asks for another look by prop. These find the ways round that:
 *
 *   - `setVariable`: a `--ds-*` variable given another value. The ones a consumer may set are in `OPEN_VARIABLES`.
 *   - `restyledPart`: a part selected by its `data-slot` and given another look. Selecting one to place it, size
 *     it or find it is what a public slot name is for (ADR 0020), and passes.
 *
 *   - `restyledComponent`: a component whose `className` writes over a look it sets itself. What each one sets is in
 *     `api/looks.txt`, so a class for a look the component leaves alone passes: a colour on an icon, or padding on a
 *     `TabsPanel`.
 *
 * Unlike type and colour these need a declaration's selector, so a stylesheet is read as blocks and not by line.
 */

import type { Intent } from './intents.ts';
import { looksOf } from './looks.ts';
import { scanRules, type Finding } from './tokenRules.ts';

export type OverrideRuleId = 'setVariable' | 'restyledPart' | 'restyledComponent';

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
  {
    id: 'restyledComponent',
    intent: 'part',
    label: 'A className that writes over a look the component sets itself',
    fix: "Leave the class out if it repeats what is there. Otherwise use the component's own prop, such as variant, size, intent or weight. If none fits, that is a design-system change. Placing or sizing a component is fine.",
  },
];

/** What the package knows about its own parts: every slot name, and the looks each component sets on its root. */
export interface SystemParts {
  slots: ReadonlySet<string>;
  looks: ReadonlyMap<string, ReadonlySet<string>>;
}

/** The type settings and every field of a role (ADR 0017), a face for another script (ADR 0024), and where a focus ring sits. */
export const OPEN_VARIABLES = /^--ds-(?:(?:role|font|weight|word)-|focus-(?:color|offset)$)/;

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

/** What an import takes from the system, by the name this file gives it: `{ Button as Go }`. */
function importedComponents(source: string): Map<string, string> {
  const names = new Map<string, string>();
  for (const [, list] of source.matchAll(/\bimport\s+(?:\w+\s*,\s*)?\{([^}]*)\}\s*from\s*['"]@(?:umbound|rtkelly-labs|rtkelly13)\//g)) {
    for (const [, name, local] of list.matchAll(/\b(?!type\b)([A-Z]\w*)(?:\s+as\s+(\w+))?/g)) names.set(local ?? name, name);
  }
  return names;
}

/** The end of a string that starts here. A quote with no partner on its line is an apostrophe. */
function endOfString(source: string, at: number): number {
  const quote = source[at];
  for (let i = at + 1; i < source.length; i++) {
    if (source[i] === '\\') i++;
    else if (source[i] === quote) return i;
    else if (source[i] === '\n' && quote !== '`') return at;
  }
  return at;
}

/** Where the brackets that open here close. */
function endOfBraces(source: string, at: number): number {
  let depth = 0;
  for (let i = at; i < source.length; i++) {
    if (/["'`]/.test(source[i])) i = endOfString(source, i);
    else if (source[i] === '{') depth++;
    else if (source[i] === '}' && --depth === 0) return i;
  }
  return source.length;
}

/** The value of an element's own `className`, from after its name. One inside another prop is another element's. */
function classNameAt(source: string, from: number): { at: number; text: string } | undefined {
  for (let i = from; i < source.length && source[i] !== '>'; i++) {
    const named = /^className\s*=\s*(?=["'{])/.exec(source.slice(i, i + 24));
    if (named && /\s/.test(source[i - 1])) {
      const at = i + named[0].length;
      return { at, text: source.slice(at, (source[at] === '{' ? endOfBraces : endOfString)(source, at) + 1) };
    }
    if (source[i] === '{') i = endOfBraces(source, i);
    else if (source[i] === '"' || source[i] === "'") i = endOfString(source, i);
  }
  return undefined;
}

/** The classes written in a `className`: in its strings, and not in one it compares with. */
function* classesIn(value: string): Generator<{ at: number; name: string }> {
  for (const { index, 0: text } of value.matchAll(/"[^"\n]*"|'[^'\n]*'|`[^`]*`/g)) {
    if (/[=!]=\s*$/.test(value.slice(0, index))) continue;
    // Of what a template works out, only the strings in it are classes.
    const written = text.slice(1, -1).replace(/\$\{[^}]*\}/g, (one) => one.replace(/("[^"]*"|'[^']*')|\S/g, (_, string?: string) => string ?? ' '));
    for (const match of written.matchAll(CLASS)) yield { at: index + 1 + match.index, name: match[0] };
  }
}

function scanComponents(source: string, looks: SystemParts['looks']): { ruleId: OverrideRuleId; at: number; match: string }[] {
  const names = importedComponents(source);
  const found: { ruleId: OverrideRuleId; at: number; match: string }[] = [];
  if (!names.size) return found;
  for (const tag of source.matchAll(/<([A-Z]\w*)(?:<[^<>]*>)?(?=[\s/>])/g)) {
    const component = names.get(tag[1]);
    const own = component && looks.get(component);
    const className = own && classNameAt(source, tag.index + tag[0].length);
    if (!className) continue;
    for (const { at, name } of classesIn(className.text)) {
      if (looksOf(name).some((look) => own.has(look))) {
        found.push({ ruleId: 'restyledComponent', at: className.at + at, match: `<${component}> ${name}` });
      }
    }
  }
  return found;
}

/** Every override in one file's source. What the system does not know is the consumer's own: a slot, or a component. */
export function scanOverrideRules(file: string, source: string, { slots, looks }: SystemParts): Finding<OverrideRuleId>[] {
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
    found = [...scanMarkup(markup, slots), ...scanComponents(markup, looks)];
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
