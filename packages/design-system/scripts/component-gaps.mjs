/**
 * Which clauses of the component contract each component in a file breaks, for
 * the four that belong to a component and not to its file. `Table.tsx` exports
 * eight components: asked of the file, one that forwards a ref answers for all.
 *
 * Read from the source, for `check-component-contract.mjs`. TypeScript says
 * which declaration a name means, so a prop or a local that shares one is not
 * mistaken for it. Where the source leaves room for doubt, it is a gap: a false
 * one is seen, a hidden one is not.
 *
 * Not seen: a component made by a function from another file.
 */

import path from 'node:path';
import ts from 'typescript';

import { ACRONYM_COMPONENTS, ALIASES } from './slot-contract.mjs';

const isFunction = (node) => ts.isArrowFunction(node) || ts.isFunctionExpression(node) || ts.isFunctionDeclaration(node);
const isClassComponent = (node) => ts.isClassLike(node) && /\bextends\s+(?:\w+\.)?(?:Pure)?Component\b/.test(node.heritageClauses?.[0]?.getText() ?? '');
const isCallTo = (node, name) => ts.isCallExpression(node) && node.expression.getText().replace(/^React\./, '') === name;
const isForwardRef = (node) => isCallTo(node, 'forwardRef');
const isPropsSpread = (node) => ts.isJsxSpreadAttribute(node) && /(?:props|rest)/i.test(node.expression.getText());

/** Every node in these that `test` holds for. */
function all(nodes, test) {
  const found = [];
  const visit = (node) => {
    if (test(node)) found.push(node);
    ts.forEachChild(node, visit);
  };
  nodes.forEach(visit);
  return found;
}

/** An MDX item is read as data by its parent. */
const isComponentName = (name) =>
  /^[A-Z]/.test(name) && (/[a-z]/.test(name) || ACRONYM_COMPONENTS.has(name)) && ALIASES[name]?.kind !== 'data-carrier';

/** A provider draws nothing, unless it renders something besides other providers. */
const PROVIDER = /(?:Provider|Context)$/;
const draws = (nodes) => all(nodes, (n) => ts.isJsxOpeningLikeElement(n) && !PROVIDER.test(n.tagName.getText())).length > 0;

const isClassAttribute = (node) => ts.isJsxAttribute(node) && node.name.getText() === 'className';

/** The caller's class reaches an element untouched and is used nowhere else, so there is nothing for it to merge with. */
function handsClassOn(nodes) {
  const spreads = all(nodes, isPropsSpread);
  const names = all(nodes, (n) => ts.isIdentifier(n) && n.text === 'className' && !ts.isJsxAttribute(n.parent) && !ts.isTypeElement(n.parent));
  const uses = names.filter((n) => !ts.isBindingElement(n.parent));
  const untouched = (n) => {
    const value = ts.isPropertyAccessExpression(n.parent) ? n.parent : n;
    return ts.isJsxExpression(value.parent) && isClassAttribute(value.parent.parent);
  };
  const beside = (spread) => spread.parent.properties.find(isClassAttribute)?.initializer?.expression;
  return (
    spreads.length > 0 &&
    spreads.every((s) => !s.parent.properties.some(isClassAttribute) || /^(?:\w+\.)?className$/.test(beside(s)?.getText() ?? '')) &&
    uses.every(untouched) &&
    (uses.length > 0 || names.length === 0)
  );
}

/** The file, and what TypeScript knows of its names. Nothing outside it is read. */
function parse(source, fileName) {
  const sf = ts.createSourceFile(fileName, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const host = {
    getSourceFile: (name) => (name === fileName ? sf : undefined),
    fileExists: (name) => name === fileName,
    readFile: () => undefined,
    writeFile: () => {},
    getDefaultLibFileName: () => '',
    getCurrentDirectory: () => '',
    getCanonicalFileName: (name) => name,
    useCaseSensitiveFileNames: () => true,
    getNewLine: () => '\n',
  };
  const options = { noLib: true, noResolve: true, types: [], jsx: ts.JsxEmit.Preserve, target: ts.ScriptTarget.Latest };
  return { sf, checker: ts.createProgram([fileName], options, host).getTypeChecker() };
}

/**
 * Component name -> the clauses it breaks, for each component the file exports.
 * A file that exports none is asked as a whole, under `fileName`.
 */
export function componentGaps(source, fileName) {
  const { sf, checker } = parse(source, fileName);
  // A type can share a component's name, so the value comes first.
  const declared = (symbol) => symbol?.valueDeclaration ?? symbol?.declarations?.[0];
  const declarationOf = (node) => declared(checker.getSymbolAtLocation(node));

  /**
   * Whether a call merges classes: `cn` and `recipe`, and what this file makes
   * with them. `class` is a recipe's own key, so a call to something imported
   * that is given one is a recipe from another file.
   */
  function merges(call, seen = new Set()) {
    const givesClass = call.arguments.some((a) => ts.isObjectLiteralExpression(a) && a.properties.some((p) => p.name?.getText() === 'class'));
    const from = (node) => {
      if (!node || seen.has(node)) return false;
      if (ts.isIdentifier(node)) return from(declarationOf(node));
      if (ts.isPropertyAccessExpression(node) || ts.isCallExpression(node)) return from(node.expression);
      if (ts.isConditionalExpression(node)) return from(node.whenTrue) && from(node.whenFalse);
      if (ts.isImportSpecifier(node)) return givesClass || node.parent.parent.parent.moduleSpecifier.text.includes('lib/recipe');
      if (ts.isVariableDeclaration(node)) return from(node.initializer);
      if (!isFunction(node)) return false;
      seen.add(node);
      return all([node], (n) => ts.isCallExpression(n) && merges(n, seen)).length > 0;
    };
    return from(call.expression);
  }

  /** What a component is made of: its declaration, and the function it wraps or is made by. Not what it only mentions. */
  function parts(node, seen = new Set()) {
    if (!node || seen.has(node)) return seen;
    if (ts.isIdentifier(node)) return parts(declarationOf(node), seen);
    if (ts.isVariableDeclaration(node) || isFunction(node) || ts.isClassLike(node)) seen.add(node);
    if (ts.isVariableDeclaration(node)) return parts(node.initializer, seen);
    if (ts.isExportAssignment(node)) return parts(node.expression, seen.add(node));
    if (ts.isAsExpression(node) || ts.isSatisfiesExpression(node) || ts.isParenthesizedExpression(node)) return parts(node.expression, seen);
    if (ts.isCallExpression(node)) return parts(isForwardRef(node) || isCallTo(node, 'memo') ? node.arguments[0] : node.expression, seen);
    return seen;
  }

  const named = new Set(
    all([sf], (n) => ts.isBinaryExpression(n) && ts.isPropertyAccessExpression(n.left) && n.left.name.text === 'displayName').map((n) =>
      declarationOf(n.left.expression),
    ),
  );

  const components = new Map();
  const exported = sf.symbol ? checker.getExportsOfModule(sf.symbol) : [];
  // A default export has no name of its own, so it is only added if it has not been exported by name.
  for (const symbol of [...exported].sort((a, b) => (a.name === 'default') - (b.name === 'default'))) {
    const declaration = declared(symbol.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol);
    const isDefault = symbol.name === 'default';
    if (!declaration || (isDefault && [...components.values()].some((c) => c.declaration === declaration))) continue;
    const own = declaration.name?.text;
    const name = !isDefault ? symbol.name : own && isComponentName(own) ? own : path.basename(fileName, '.tsx');
    const nodes = [...parts(declaration)];
    const isComponent = all(nodes, (n) => isFunction(n) || isForwardRef(n) || isClassComponent(n)).length > 0;
    if (isComponentName(name) && isComponent && (!PROVIDER.test(name) || draws(nodes))) components.set(name, { declaration, nodes });
  }
  if (!components.size) components.set(fileName, { nodes: [sf] });

  return new Map(
    [...components].map(([name, { declaration, nodes }]) => {
      const has = (test) => all(nodes, test).length > 0;
      // A named function already gives React the name; an arrow function needs `displayName`.
      const unnamed = (n) => isForwardRef(n) && !(n.arguments[0] && ts.isFunctionExpression(n.arguments[0]) && n.arguments[0].name);
      const mergesClass = (n) => ts.isCallExpression(n) && merges(n) && /className|props/i.test(n.arguments.map((a) => a.getText()).join());
      const gaps = [];
      if (!has(isForwardRef)) gaps.push('ref');
      if (has(unnamed) && !named.has(declaration)) gaps.push('displayName');
      if (!has(mergesClass) && !handsClassOn(nodes)) gaps.push('recipe');
      if (!has(isPropsSpread)) gaps.push('spread');
      return [name, gaps];
    }),
  );
}
