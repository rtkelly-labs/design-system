/**
 * Which clauses of the component contract each component in a file breaks, for
 * the four that belong to a component and not to its file. `Table.tsx` exports
 * eight components: asked of the file, one that forwards a ref answers for all.
 *
 * Read from the source, for `check-component-contract.mjs`. TypeScript says
 * which declaration a name means, so nothing is known by what it is called: the
 * caller's props are the component's first parameter and what comes from it, and
 * `memo` is what the file imports from React. Where the source leaves room for doubt, it is a gap: a false
 * one is seen, a hidden one is not.
 *
 * Not seen: a component made by a function from another file.
 */

import path from 'node:path';
import ts from 'typescript';

import { ACRONYM_COMPONENTS, ALIASES } from './slot-contract.mjs';

const isFunction = (node) => ts.isArrowFunction(node) || ts.isFunctionExpression(node) || ts.isFunctionDeclaration(node);
const REACT_CLASSES = new Set(['Component', 'PureComponent']);
/** The same value, whatever its type is said to be. */
const isWrapped = (node) => ts.isParenthesizedExpression(node) || ts.isAsExpression(node) || ts.isSatisfiesExpression(node) || ts.isNonNullExpression(node);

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

/** What a function gives back, and not what a function inside it does. */
function returned(fn) {
  if (!fn.body) return [];
  if (!ts.isBlock(fn.body)) return [fn.body];
  const found = [];
  const visit = (node) => {
    if (ts.isReturnStatement(node) && node.expression) found.push(node.expression);
    if (!isFunction(node)) ts.forEachChild(node, visit);
  };
  visit(fn.body);
  return found;
}

const isClassAttribute = (node) => ts.isJsxAttribute(node) && node.name.getText() === 'className';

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
  const declarationOf = (node) =>
    declared(ts.isShorthandPropertyAssignment(node.parent) ? checker.getShorthandAssignmentValueSymbol(node.parent) : checker.getSymbolAtLocation(node));

  /** The name React exports this under, whatever the file calls it. */
  function reactName(node) {
    const module = (declaration) => {
      const statement = declaration && ts.findAncestor(declaration, ts.isImportDeclaration);
      return statement?.moduleSpecifier.text;
    };
    if (ts.isIdentifier(node)) {
      const declaration = declarationOf(node);
      return declaration && ts.isImportSpecifier(declaration) && module(declaration) === 'react' ? (declaration.propertyName ?? declaration.name).text : undefined;
    }
    if (!ts.isPropertyAccessExpression(node) || !ts.isIdentifier(node.expression)) return undefined;
    const declaration = declarationOf(node.expression);
    const isWhole = declaration && (ts.isNamespaceImport(declaration) || ts.isImportClause(declaration));
    return isWhole && module(declaration) === 'react' ? node.name.text : undefined;
  }
  const isForwardRef = (node) => ts.isCallExpression(node) && reactName(node.expression) === 'forwardRef';
  const isMemo = (node) => ts.isCallExpression(node) && reactName(node.expression) === 'memo';
  function isClassComponent(node) {
    const base = node && ts.isClassLike(node) && node.heritageClauses?.find((h) => h.token === ts.SyntaxKind.ExtendsKeyword)?.types[0].expression;
    return Boolean(base) && (REACT_CLASSES.has(reactName(base)) || (ts.isIdentifier(base) && isClassComponent(declarationOf(base))));
  }

  /**
   * Whether a call merges the class that `brings` finds in its arguments: `cn`
   * and `recipe`, and what this file makes with them. A helper has to merge the
   * argument it is given the class in. `class` is a recipe's own key, so a call
   * to something imported that is given one is a recipe from another file.
   */
  function merges(call, brings, seen = new Set()) {
    const giving = call.arguments.filter((a) => all([a], brings).length > 0);
    if (!giving.length || seen.has(call)) return false;
    seen.add(call);
    const givesClass = call.arguments.some((a) => ts.isObjectLiteralExpression(a) && a.properties.some((p) => p.name?.getText() === 'class'));
    const visited = new Set();
    const from = (node, helper) => {
      if (!node || visited.has(node)) return false;
      if (ts.isIdentifier(node)) return from(declarationOf(node), helper);
      if (isWrapped(node)) return from(node.expression, helper);
      if (ts.isPropertyAccessExpression(node) || ts.isCallExpression(node)) return from(node.expression, false);
      if (ts.isConditionalExpression(node)) return from(node.whenTrue, helper) && from(node.whenFalse, helper);
      if (ts.isImportSpecifier(node)) return givesClass || /(?:^|\/)lib\/recipe$/.test(node.parent.parent.parent.moduleSpecifier.text);
      if (ts.isVariableDeclaration(node)) return from(node.initializer, helper);
      if (ts.isBindingElement(node)) return ts.isVariableDeclaration(node.parent.parent) && from(node.parent.parent.initializer, false);
      if (!isFunction(node)) return false;
      visited.add(node);
      // `styles().root(…)`: the function makes the recipe, and is not given the class.
      if (!helper) return returned(node).some((made) => from(made, false));
      const parameters = giving.map((a) => node.parameters[call.arguments.indexOf(a)]);
      const isGiven = (n) => ts.isIdentifier(n) && parameters.includes(ts.findAncestor(declarationOf(n), ts.isParameter));
      return all([node.body], (n) => ts.isCallExpression(n) && merges(n, isGiven, seen)).length > 0;
    };
    return from(call.expression, true);
  }

  /**
   * What a component is made of: its declaration, and the function it wraps or
   * is made by. Not what it only mentions. `owners` are the functions and
   * classes React calls with the caller's props, and `wraps` the `memo` and
   * `forwardRef` calls around them.
   */
  function parts(node, found = { nodes: new Set(), owners: new Set(), wraps: new Set() }, called = false) {
    if (!node || found.nodes.has(node)) return found;
    if (ts.isIdentifier(node)) return parts(declarationOf(node), found, called);
    if (isWrapped(node)) return parts(node.expression, found, called);
    if (ts.isVariableDeclaration(node)) return parts(node.initializer, { ...found, nodes: found.nodes.add(node) }, called);
    if (ts.isExportAssignment(node)) return parts(node.expression, { ...found, nodes: found.nodes.add(node) }, called);
    if (isForwardRef(node) || isMemo(node)) {
      found.wraps.add(node);
      return parts(node.arguments[0], found);
    }
    if (ts.isCallExpression(node)) return parts(node.expression, found, true);
    if (!isFunction(node) && !ts.isClassLike(node)) return found;
    found.nodes.add(node);
    if (!called) found.owners.add(node);
    else for (const made of returned(node)) parts(made, found);
    return found;
  }

  /** The caller's props and class, followed from the component's own parameter. */
  function callers(owners) {
    /** Whether a pattern or a name is given all the caller's props. */
    const given = (holder) => (ts.isParameter(holder) ? [...owners].some((o) => o.parameters?.[0] === holder) : ts.isVariableDeclaration(holder) && isProps(holder.initializer));
    /** All the props, or what is left once the component has taken its own. */
    function isProps(node) {
      if (!node) return false;
      if (isWrapped(node)) return isProps(node.expression);
      if (ts.isIdentifier(node)) {
        const declaration = declarationOf(node);
        if (!declaration) return false;
        return ts.isBindingElement(declaration) ? Boolean(declaration.dotDotDotToken) && given(declaration.parent.parent) : given(declaration);
      }
      if (ts.isPropertyAccessExpression(node)) return node.expression.kind === ts.SyntaxKind.ThisKeyword && node.name.text === 'props' && owners.has(ts.findAncestor(node, ts.isClassLike));
      if (ts.isConditionalExpression(node)) return isProps(node.whenTrue) && isProps(node.whenFalse);
      if (ts.isObjectLiteralExpression(node)) return node.properties.some((p) => ts.isSpreadAssignment(p) && isProps(p.expression));
      return ts.isCallExpression(node) && isMergeProps(node.expression) && node.arguments.some(isProps);
    }
    const takesClass = (element) => !element.dotDotDotToken && (element.propertyName ?? element.name).text === 'className' && given(element.parent.parent);
    function isClass(node) {
      if (!node) return false;
      if (ts.isPropertyAccessExpression(node)) return node.name.text === 'className' && isProps(node.expression);
      if (!ts.isIdentifier(node)) return false;
      const declaration = declarationOf(node);
      if (!declaration || declaration.name === node) return false;
      return ts.isBindingElement(declaration) ? takesClass(declaration) : ts.isVariableDeclaration(declaration) && isClass(declaration.initializer);
    }
    return { isProps, isClass, takesClass: (node) => ts.isBindingElement(node) && takesClass(node) };
  }

  /** Base UI's, which is how a component adds its own handlers to the caller's. */
  function isMergeProps(node) {
    const declaration = ts.isIdentifier(node) && declarationOf(node);
    return Boolean(declaration) && ts.isImportSpecifier(declaration) && declaration.parent.parent.parent.moduleSpecifier.text === '@base-ui/react/merge-props';
  }

  /** The caller's class reaches an element untouched and is used nowhere else, so there is nothing for it to merge with. */
  function handsClassOn(nodes, { isProps, isClass, takesClass }) {
    const spreads = all(nodes, (n) => ts.isJsxSpreadAttribute(n) && isProps(n.expression));
    const uses = all(nodes, (n) => isClass(n) && !(ts.isVariableDeclaration(n.parent) && n.parent.initializer === n));
    const beside = (spread) => spread.parent.properties.find(isClassAttribute);
    return (
      spreads.every((s) => !beside(s) || isClass(beside(s).initializer?.expression)) &&
      uses.every((n) => ts.isJsxExpression(n.parent) && isClassAttribute(n.parent.parent)) &&
      (uses.length > 0 || (spreads.length > 0 && all(nodes, takesClass).length === 0))
    );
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
    const made = parts(declaration);
    const nodes = [...made.nodes];
    const isComponent = all(nodes, (n) => isFunction(n) || isForwardRef(n) || isClassComponent(n)).length > 0;
    if (isComponentName(name) && isComponent && (!PROVIDER.test(name) || draws(nodes))) components.set(name, { ...made, declaration, nodes });
  }
  if (!components.size) components.set(fileName, { nodes: [sf], owners: new Set(all([sf], isFunction)), wraps: new Set(all([sf], (n) => isForwardRef(n) || isMemo(n))) });

  return new Map(
    [...components].map(([name, { declaration, nodes, owners, wraps }]) => {
      const { isProps, isClass, takesClass } = callers(owners);
      const has = (test) => all(nodes, test).length > 0;
      // `ref` is a prop like any other, so the component names it. `forwardRef` is the way React 19 replaced.
      const takesRef = (fn) => {
        const props = fn.parameters?.[0]?.name;
        return Boolean(props) && ts.isObjectBindingPattern(props) && props.elements.some((e) => !e.dotDotDotToken && (e.propertyName ?? e.name).getText() === 'ref');
      };
      // React reads a function's own name. One written inside a call has none, unless it is given one.
      const unnamed = (n) => n.arguments[0] && isFunction(n.arguments[0]) && !n.arguments[0].name;
      // `props` given whole brings the class with it. `props.id` does not.
      const bringsClass = (n) => isClass(n) || (isProps(n) && !ts.isPropertyAccessExpression(n.parent));
      const mergesClass = (n) => ts.isCallExpression(n) && merges(n, bringsClass);
      const gaps = [];
      if (![...owners].some(takesRef) || [...wraps].some(isForwardRef)) gaps.push('ref');
      if ([...wraps].some(unnamed) && !named.has(declaration)) gaps.push('displayName');
      if (!has(mergesClass) && !handsClassOn(nodes, { isProps, isClass, takesClass })) gaps.push('recipe');
      if (!has((n) => ts.isJsxSpreadAttribute(n) && isProps(n.expression))) gaps.push('spread');
      return [name, gaps];
    }),
  );
}
