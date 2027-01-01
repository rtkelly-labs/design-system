/**
 * Which role each piece of code takes. Shiki's own css-variables theme decides
 * most of it; the rules here cover the scopes it leaves looking like a string
 * or a number. They name Shiki's custom properties, never a colour, so the page
 * says what a role looks like (`src/apps/code/colours.ts`).
 *
 * Scopes are TextMate's, the ones a VS Code theme uses. Each rule is by kind of
 * token; one that names a language does so because only its grammar uses the scope.
 */

import { createCssVariablesTheme } from 'shiki/core';

const PREFIX = '--shiki-';
const role = (name, scope) => ({ scope, settings: { foreground: `var(${PREFIX}${name})` } });

const RULES = [
  // A tag is the language's own word, in HTML and in JSX.
  role('token-keyword', ['entity.name.tag']),
  // So is a CSS property. Its value keeps the colour of a constant.
  role('token-keyword', ['support.type.property-name.css']),
  // A type is its own colour, and so are the ones a language builds in: C# calls
  // `string` a keyword, Rust calls `u32` storage and TypeScript calls `number` a constant.
  role('token-type', [
    'entity.name.type', 'entity.other.inherited-class', 'support.class', 'support.type.primitive', 'support.type.python',
    'support.type.exception', 'keyword.type', 'storage.type.primitive.rust', 'storage.type.numeric.rust',
    'storage.type.numeric.go', 'storage.type.string.go', 'storage.type.boolean.go', 'storage.type.byte.go', 'storage.type.error.go',
  ]),
  // A namespace only says where the type is, and a lifetime is not one.
  role('foreground', ['entity.name.type.namespace', 'entity.name.type.package', 'entity.name.type.lifetime']),
  // `console`, `log` and `order.Total` are names like any other. The constants are the literals and what is written in capitals.
  role('foreground', ['variable.other.object', 'support.variable']),
  // A unit is part of its number: `0.5rem` is one colour.
  role('token-constant', ['keyword.other.unit']),
  // A shell's bare words and flags are not strings. Quoted ones still are.
  role('foreground', ['string.unquoted.argument.shell', 'constant.other.option']),
];

const base = createCssVariablesTheme({ name: 'roles', variablePrefix: PREFIX, fontStyle: true });

/** The theme. Later rules win a tie, so ours come after Shiki's. */
export const codeRoles = { ...base, tokenColors: [...(base.tokenColors ?? []), ...RULES] };
