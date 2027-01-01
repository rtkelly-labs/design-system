/**
 * What a class changes in how something looks, by kind. `restyledComponent` compares the kinds in a `className` an app
 * writes with the kinds the component sets on that element itself, which are in `api/looks.txt`.
 *
 * Where a thing goes and how large it is are not looks, and neither is a corner: the system has one shape for those.
 */

export type Look = 'ground' | 'ink' | 'border' | 'outline' | 'shadow' | 'type' | 'padding-x' | 'padding-y';

const SIZE = /^text-(?:\d?xs|sm|base|lg|\d?xl|body|label|note|data|stat|code|heading-\d|control(?:-\w+)?|\[(?:length:|calc|clamp|min\(|max\()?[\d.(]?.*(?:px|r?em|ch)\)*\]|\((?:length:|--ds-type).*)(?:\/.+)?$/;
const PLACED = /^text-(?:left|right|center|start|end|justify|wrap|nowrap|balance|pretty|ellipsis|clip)$/;

const KINDS: readonly (readonly [RegExp, readonly Look[]])[] = [
  [/^p-/, ['padding-x', 'padding-y']],
  [/^p[xlrse]-/, ['padding-x']],
  [/^p[ytb]-/, ['padding-y']],
  [/^bg-/, ['ground']],
  [/^border(?!-(?:spacing|collapse|separate))(?:-|$)/, ['border']],
  [/^outline(?:-|$)/, ['outline']],
  [/^(?:shadow|ring)(?:-|$)/, ['shadow']],
  [/^(?:type|font|leading|tracking|decoration|underline-offset)-|^(?:uppercase|lowercase|capitalize|normal-case|underline|no-underline|line-through|italic|not-italic)$/, ['type']],
];

const PROPERTIES: readonly (readonly [RegExp, readonly Look[]])[] = [
  [/^padding(?:-(?:block|top|bottom).*)$/, ['padding-y']],
  [/^padding(?:-(?:inline|left|right).*)$/, ['padding-x']],
  [/^padding$/, ['padding-x', 'padding-y']],
  [/^background/, ['ground']],
  [/^color$/, ['ink']],
  [/^border(?!-(?:spacing|collapse|radius))/, ['border']],
  [/^outline/, ['outline']],
  [/^box-shadow$/, ['shadow']],
  [/^(?:font|line-height|letter-spacing|text-(?:transform|decoration))/, ['type']],
];

/** A variant that selects something in or beside the element: `[&_svg]`, `before`, `*`, `prose-code`. */
const ELSEWHERE = /^(?:\*{1,2}|prose-[\w-]+|before|after|placeholder|file|marker|selection|backdrop|first-letter|first-line|\[.*&[^\s_>+~]*[\s_>+~].*\])$/;

/** Split at each `:` that is not in brackets: `lg:[&:hover]:bg-x`. */
function variantsOf(name: string): string[] {
  const parts = [''];
  let depth = 0;
  for (const char of name) {
    if (char === '[' || char === '(') depth++;
    if (char === ']' || char === ')') depth--;
    if (char === ':' && depth === 0) parts.push('');
    else parts[parts.length - 1] += char;
  }
  return parts;
}

/** The kinds of look one class changes on the element it is on. */
export function looksOf(name: string): readonly Look[] {
  const variants = variantsOf(name);
  const utility = variants.pop()!.replace(/^!|!$/g, '');
  // What `:has(>svg)` holds is a question about this element, and selects nothing.
  if (variants.some((variant) => ELSEWHERE.test(variant.replace(/:(?:has|not|is|where)\((?:[^()]|\([^()]*\))*\)/g, '')))) return [];
  const property = /^\[([a-z-]+):/.exec(utility)?.[1];
  if (property) return PROPERTIES.find(([pattern]) => pattern.test(property))?.[1] ?? [];
  if (utility.startsWith('text-')) return PLACED.test(utility) ? [] : SIZE.test(utility) ? ['type'] : ['ink'];
  return KINDS.find(([pattern]) => pattern.test(utility))?.[1] ?? [];
}
