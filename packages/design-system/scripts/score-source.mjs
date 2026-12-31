/**
 * What `score.mjs` counts in the source, as functions of text so they can be tested. Nothing here has a budget: these
 * are the measurements no other check makes.
 */

import ts from 'typescript';

/** Source a consumer's code can end up running: not a test, a story, a preview, or something only they use. */
export const isProduction = (file) =>
  /\.tsx?$/.test(file) && !/\.(?:test|test-d|stories|preview|d)\.tsx?$/.test(file) && !/^src\/(?:stories|conformance|slots|test|testing)\//.test(file);

export const linesOf = (text) => text.split('\n').length - (text.endsWith('\n') ? 1 : 0);

const parse = (file, text) => ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);

function visitAll(node, see) {
  see(node);
  ts.forEachChild(node, (child) => visitAll(child, see));
}

const BRANCHES = new Set([
  ts.SyntaxKind.IfStatement, ts.SyntaxKind.ConditionalExpression, ts.SyntaxKind.ForStatement, ts.SyntaxKind.ForInStatement,
  ts.SyntaxKind.ForOfStatement, ts.SyntaxKind.WhileStatement, ts.SyntaxKind.DoStatement, ts.SyntaxKind.CaseClause, ts.SyntaxKind.CatchClause,
]);
const SHORT_CIRCUITS = new Set([ts.SyntaxKind.AmpersandAmpersandToken, ts.SyntaxKind.BarBarToken, ts.SyntaxKind.QuestionQuestionToken]);

/** One, and one more for each way through. A function inside is its own function, not its parent's branches. */
export function complexity(fn) {
  let paths = 1;
  const visit = (node) => {
    if (ts.isFunctionLike(node) && node !== fn) return;
    if (BRANCHES.has(node.kind)) paths += 1;
    if (ts.isBinaryExpression(node) && SHORT_CIRCUITS.has(node.operatorToken.kind)) paths += 1;
    ts.forEachChild(node, visit);
  };
  visit(fn);
  return paths;
}

/** The members a props type writes itself. What it extends or intersects by name is somebody else's. */
function ownMembers(node) {
  if (ts.isInterfaceDeclaration(node)) return node.members;
  const literals = (type) => {
    if (ts.isTypeLiteralNode(type)) return [...type.members];
    if (ts.isIntersectionTypeNode(type)) return type.types.flatMap(literals);
    if (ts.isParenthesizedTypeNode(type)) return literals(type.type);
    return [];
  };
  return literals(node.type);
}

const called = (node, name) =>
  ts.isCallExpression(node) &&
  ((ts.isIdentifier(node.expression) && node.expression.text === name) || (ts.isPropertyAccessExpression(node.expression) && node.expression.name.text === name));

/** A function component that takes `ref` out of its props, as React 19 allows. */
function takesRef(node) {
  if (!ts.isFunctionLike(node)) return false;
  const name = node.name ?? (ts.isVariableDeclaration(node.parent) ? node.parent.name : undefined);
  if (!name || !ts.isIdentifier(name) || !/^[A-Z]/.test(name.text)) return false;
  const props = node.parameters[0]?.name;
  return Boolean(props && ts.isObjectBindingPattern(props) && props.elements.some((e) => (e.propertyName ?? e.name).getText() === 'ref'));
}

/** Comments that switch a lint rule off, split by whether they say why after `--`. */
export function lintDisables(text) {
  const found = { hooksWithReason: 0, withoutReason: 0 };
  for (const [, rest] of text.matchAll(/(?:\/\/|\/\*)\s*eslint-disable(?:-next-line|-line)?\b([^\n]*)/g)) {
    const [rules, reason = ''] = rest.replace(/\*\/.*$/, '').split(/\s--\s?/);
    if (!reason.trim()) found.withoutReason += 1;
    else if (rules.includes('react-hooks/')) found.hooksWithReason += 1;
  }
  return found;
}

const directives = (text, name) => [...text.matchAll(new RegExp(`(?://|/\\*)\\s*@${name}\\b`, 'g'))].length;

/** Everything counted in one production file. */
export function measureFile(file, text) {
  const m = {
    loc: linesOf(text),
    asAny: 0, explicitAny: 0, asUnknown: 0, nonNull: 0,
    tsIgnore: directives(text, 'ts-ignore'), tsExpectError: directives(text, 'ts-expect-error'), tsNocheck: directives(text, 'ts-nocheck'),
    effects: 0, layoutEffects: 0, forwardRef: 0, refAsProp: 0, dangerousHtml: 0,
    propsTypes: 0, overFifteen: 0, overFourBooleans: 0,
    functions: 0, overTwentyFive: 0,
    ...lintDisables(text),
  };
  visitAll(parse(file, text), (node) => {
    const cast = ts.isAsExpression(node) || ts.isTypeAssertionExpression(node) ? node.type.kind : null;
    if (cast === ts.SyntaxKind.AnyKeyword) m.asAny += 1;
    if (cast === ts.SyntaxKind.UnknownKeyword) m.asUnknown += 1;
    if (node.kind === ts.SyntaxKind.AnyKeyword && !((ts.isAsExpression(node.parent) || ts.isTypeAssertionExpression(node.parent)) && node.parent.type === node)) m.explicitAny += 1;
    if (ts.isNonNullExpression(node)) m.nonNull += 1;
    if (called(node, 'useEffect')) m.effects += 1;
    if (called(node, 'useLayoutEffect')) m.layoutEffects += 1;
    if (called(node, 'forwardRef')) m.forwardRef += 1;
    if (takesRef(node)) m.refAsProp += 1;
    if (ts.isJsxAttribute(node) && node.name.getText() === 'dangerouslySetInnerHTML') m.dangerousHtml += 1;
    if ((ts.isInterfaceDeclaration(node) || ts.isTypeAliasDeclaration(node)) && node.name.text.endsWith('Props')) {
      const members = ownMembers(node).filter((member) => ts.isPropertySignature(member) || ts.isMethodSignature(member));
      m.propsTypes += 1;
      if (members.length > 15) m.overFifteen += 1;
      if (members.filter((member) => member.type?.kind === ts.SyntaxKind.BooleanKeyword).length > 4) m.overFourBooleans += 1;
    }
    if (ts.isFunctionLike(node) && node.body) {
      m.functions += 1;
      if (complexity(node) > 25) m.overTwentyFive += 1;
    }
  });
  return m;
}

/** The relative modules a file imports, split by whether the import is still there at run time. */
export function importsOf(file, text) {
  const found = [];
  for (const statement of parse(file, text).statements) {
    if (!(ts.isImportDeclaration(statement) || ts.isExportDeclaration(statement)) || !statement.moduleSpecifier) continue;
    const specifier = statement.moduleSpecifier.text;
    if (!specifier.startsWith('.')) continue;
    const clause = ts.isImportDeclaration(statement) ? statement.importClause : statement;
    const names = ts.isImportDeclaration(statement) ? clause?.namedBindings : clause.exportClause;
    const onlyTypes =
      Boolean(clause?.isTypeOnly) ||
      Boolean(names && (ts.isNamedImports(names) || ts.isNamedExports(names)) && !clause.name && names.elements.length && names.elements.every((e) => e.isTypeOnly));
    found.push({ specifier, value: !onlyTypes });
  }
  return found;
}

/** Groups of modules that reach each other: `graph` is a Map from a module to those it imports. Tarjan's algorithm. */
export function cycles(graph) {
  const index = new Map();
  const low = new Map();
  const stack = [];
  const groups = [];
  const connect = (node) => {
    index.set(node, index.size);
    low.set(node, index.get(node));
    stack.push(node);
    for (const next of graph.get(node) ?? []) {
      if (!index.has(next)) {
        connect(next);
        low.set(node, Math.min(low.get(node), low.get(next)));
      } else if (stack.includes(next)) low.set(node, Math.min(low.get(node), index.get(next)));
    }
    if (low.get(node) !== index.get(node)) return;
    const group = stack.splice(stack.indexOf(node));
    if (group.length > 1 || graph.get(node)?.includes(node)) groups.push(group.sort());
  };
  for (const node of graph.keys()) if (!index.has(node)) connect(node);
  return groups.sort((a, b) => a[0].localeCompare(b[0]));
}

/**
 * Import cycles in `files`, a Map from path to text. A type cycle is one that would not be there if the types were
 * taken away, so a group that already has a value cycle in it is not counted again.
 */
export function importCycles(files) {
  const resolve = (from, specifier) => {
    const base = new URL(specifier, `file:///${from}`).pathname.slice(1).replace(/\.jsx?$/, '');
    return [base, `${base}.ts`, `${base}.tsx`, `${base}/index.ts`, `${base}/index.tsx`].find((path) => files.has(path));
  };
  const all = new Map();
  const values = new Map();
  for (const [file, text] of files) {
    const found = importsOf(file, text).map((i) => ({ ...i, to: resolve(file, i.specifier) })).filter((i) => i.to);
    all.set(file, found.map((i) => i.to));
    values.set(file, found.filter((i) => i.value).map((i) => i.to));
  }
  const value = cycles(values);
  const inValue = new Set(value.flat());
  return { value, type: cycles(all).filter((group) => !group.some((file) => inValue.has(file))) };
}

/** How many entries an object literal called `name` has. Throws when the file no longer has one. */
export function entriesOf(file, text, name) {
  let entries = null;
  visitAll(parse(file, text), (node) => {
    if (ts.isVariableDeclaration(node) && node.name.getText() === name && node.initializer && ts.isObjectLiteralExpression(node.initializer)) {
      entries = node.initializer.properties.length;
    }
  });
  if (entries === null) throw new Error(`${file} no longer declares ${name}`);
  return entries;
}
