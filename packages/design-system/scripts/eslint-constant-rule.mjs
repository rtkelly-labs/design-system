/**
 * The local rule: a constant is written once.
 *
 * Seven charts each had the width to draw at before they are measured, and nine modules each had a day in
 * milliseconds. Nothing is wrong until one of them changes. What two modules need is in `src/constants`, and this
 * holds both sides of that:
 *
 * - **A constant that another module has too** is reported in both: a number with the same name, or a date, a list, an
 *   object or a long string with any name. Two numbers that only happen to be equal have names that say what each is.
 * - **A long number that has a name in `src/constants`** is reported wherever it is written, in one piece or as a sum.
 * - **In `src/constants`** there is nothing but constants, and each is used by two modules or more. What one module uses
 *   is easier to read in that module.
 *
 * Tests are left out, because a test states what it expects by hand.
 */

import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import tseslint from 'typescript-eslint';

const SOURCE = /(?<!\.(test|spec|d))\.tsx?$/;
/** As long as this, a number is not the same by chance. */
const LONG = 10_000;
const TEXT = 16;
const SUMS = { '*': (a, b) => a * b, '/': (a, b) => a / b, '+': (a, b) => a + b, '-': (a, b) => a - b };

const bare = (node) => (node?.type === 'TSAsExpression' || node?.type === 'TSSatisfiesExpression' ? bare(node.expression) : node);

/** What an expression is worth when it is made of numbers alone, and of names `known` has. */
function numberOf(wrapped, known = new Map()) {
  const node = bare(wrapped);
  if (node?.type === 'Literal') return typeof node.value === 'number' ? node.value : undefined;
  if (node?.type === 'Identifier') return known.get(node.name);
  if (node?.type === 'UnaryExpression' && node.operator === '-') return -numberOf(node.argument, known);
  if (node?.type !== 'BinaryExpression' || !SUMS[node.operator]) return undefined;
  const [left, right] = [numberOf(node.left, known), numberOf(node.right, known)];
  return left === undefined || right === undefined ? undefined : SUMS[node.operator](left, right);
}

/** What is gone when the code runs. An enum is not. */
const TYPES = ['TSTypeAliasDeclaration', 'TSInterfaceDeclaration'];

const isDate = (node) => node.type === 'CallExpression' && node.callee.type === 'MemberExpression' && node.callee.object.name === 'Date' && ['UTC', 'parse'].includes(node.callee.property.name);

/** A constant written out as text, the same for the same one however it is laid out. Undefined where it is not one. */
function textOf(wrapped, known) {
  const node = bare(wrapped);
  if (!node) return undefined;
  const all = (parts, [open, close]) => (parts.includes(undefined) ? undefined : open + parts.join() + close);
  const number = numberOf(node, known);
  if (number !== undefined && !Number.isNaN(number)) return String(number);
  if (node.type === 'Literal') return node.regex || node.bigint ? node.raw : JSON.stringify(node.value);
  if (node.type === 'TemplateLiteral' && node.expressions.length === 0) return JSON.stringify(node.quasis[0].value.cooked);
  if (node.type === 'ArrayExpression') return all(node.elements.map((one) => textOf(one, known)), '[]');
  if (isDate(node)) return all(node.arguments.map((one) => textOf(one, known)), ['date(', ')']);
  if (node.type !== 'ObjectExpression') return undefined;
  return all(node.properties.map((one) => {
    const value = one.type === 'Property' && !one.computed && !one.method ? textOf(one.value, known) : undefined;
    return value && `${one.key.name ?? one.key.value}:${value}`;
  }), '{}');
}

const declarationOf = (statement) => (statement.type === 'ExportNamedDeclaration' ? statement.declaration : statement);

/** The constants at the top of a module. A story is a constant too, and is not one of these. */
function constantsOf(program, file) {
  const known = new Map();
  return program.body.flatMap((statement) => {
    const declaration = declarationOf(statement);
    if (declaration?.type !== 'VariableDeclaration' || declaration.kind !== 'const') return [];
    return declaration.declarations.flatMap((node) => {
      const text = textOf(node.init, known);
      if (text === undefined || node.id.type !== 'Identifier') return [];
      const number = numberOf(node.init, known);
      if (number !== undefined) known.set(node.id.name, number);
      if (statement !== declaration && file.endsWith('.stories.tsx')) return [];
      return [{ name: node.id.name, number, text, node }];
    });
  });
}

/** What makes two constants the same one. Undefined for one that is too small to say. */
const same = ({ name, number, text }) => (number !== undefined ? `${name}=${text}` : text.length >= TEXT ? text : undefined);

/** Undefined for a file that is half written, which is reported where it is. */
function parse(file) {
  try { return tseslint.parser.parseForESLint(readFileSync(file, 'utf8'), { ecmaFeatures: { jsx: file.endsWith('x') }, sourceType: 'module' }).ast; } catch { return undefined; }
}

/** A name in a module, whichever way the module is written: `time#DAY`. `*` is all of them. */
const nameIn = (file, name) => `${path.basename(file).replace(/\.[jt]sx?$/, '')}#${name}`;

const indexes = new Map();
/** What every module under `root` declares, and how many use each name in its `constants`. Read once. */
function indexOf(root, ignores) {
  if (indexes.has(root)) return indexes.get(root);
  const home = path.join(root, 'constants');
  const index = { home, places: new Map(), users: new Map(), named: new Map() };
  for (const entry of readdirSync(root, { recursive: true })) {
    if (!SOURCE.test(entry) || ignores.some((folder) => entry.startsWith(folder))) continue;
    const file = path.join(root, entry);
    const program = parse(file);
    if (!program) continue;
    for (const constant of constantsOf(program, file)) {
      const key = same(constant);
      if (key) index.places.set(key, [...(index.places.get(key) ?? []), { name: constant.name, file }]);
      if (path.dirname(file) === home && constant.number >= LONG) index.named.set(constant.number, { name: constant.name, file });
    }
    for (const { source, specifiers = [] } of program.body) {
      const from = source?.value.startsWith('.') ? path.resolve(path.dirname(file), source.value) : source?.value.replace(/^@\//, `${root}/`);
      if (from && path.dirname(from) === home) specifiers.forEach(({ type, imported, local }) => { const name = nameIn(from, type === 'ImportNamespaceSpecifier' ? '*' : (imported ?? local).name); index.users.set(name, (index.users.get(name) ?? new Set()).add(file)); });
    }
  }
  indexes.set(root, index);
  return index;
}

export const oneConstant = {
  meta: {
    type: 'suggestion',
    docs: { description: 'Write a constant once: what two modules need is in `src/constants`.' },
    messages: {
      twice: 'This is also `{{name}}` in {{other}}. Put it in src/constants, or import it from the one it belongs to. If the two are only equal by chance, give each a name that says what it is.',
      named: 'This is `{{name}}` from {{other}}.',
      only: 'Only constants are in this folder: `export const NAME = …`, written out, with nothing to run.',
      lonely: '`{{name}}` is used by {{count}} other module(s). Keep it where it is used until a second one needs it.',
    },
    schema: [{ type: 'object', properties: { root: { type: 'string' }, ignores: { type: 'array', items: { type: 'string' } } }, required: ['root'], additionalProperties: false }],
  },
  create(context) {
    const { root, ignores = [] } = context.options[0];
    const file = context.filename;
    if (!SOURCE.test(file) || ignores.some((folder) => path.relative(root, file).startsWith(folder))) return {};
    const { home, places, users, named } = indexOf(root, ignores);
    const shown = (at) => path.relative(path.dirname(root), at);
    const atHome = path.dirname(file) === home;
    /** A sum is reported whole where all of it has a name, and by its parts where only they have. */
    const inNamed = ({ parent }) => numberOf(parent) !== undefined && (named.has(numberOf(parent)) || inNamed(parent));
    const long = (node) => {
      const found = atHome || inNamed(node) ? undefined : named.get(numberOf(node));
      if (found) context.report({ node, messageId: 'named', data: { name: found.name, other: shown(found.file) } });
    };
    return {
      Program(program) {
        const constants = constantsOf(program, file);
        for (const constant of constants) {
          const other = (places.get(same(constant)) ?? []).find((place) => place.file !== file);
          // Elsewhere, a long number is reported as the one that has the name.
          if (other && (atHome || !named.has(constant.number))) context.report({ node: constant.node.id, messageId: 'twice', data: { name: other.name, other: shown(other.file) } });
        }
        if (!atHome) return;
        for (const statement of program.body) {
          const declaration = declarationOf(statement);
          if (statement.type === 'ImportDeclaration' ? statement.importKind === 'type' || path.dirname(path.resolve(home, statement.source.value)) === home : TYPES.includes(declaration?.type)) continue;
          if (statement === declaration || !declaration?.declarations?.every((node) => constants.some((constant) => constant.node === node))) context.report({ node: statement, messageId: 'only' });
        }
        for (const { name, node } of constants) {
          const count = new Set([name, '*'].flatMap((one) => [...(users.get(nameIn(file, one)) ?? [])])).size;
          if (count < 2) context.report({ node: node.id, messageId: 'lonely', data: { name, count: String(count) } });
        }
      },
      Literal: long,
      BinaryExpression: long,
    };
  },
};
