/**
 * Which clauses of the component contract each component in a file breaks, for
 * the four that belong to a component and not to its file. `Table.tsx` exports
 * eight components: asked of the file, one that forwards a ref answers for all.
 *
 * Read from the source, for `check-component-contract.mjs`.
 */

import ts from 'typescript';

import { ACRONYM_COMPONENTS, ALIASES } from './slot-contract.mjs';

const isExported = (node) => node.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword);
const isFunction = (node) => ts.isArrowFunction(node) || ts.isFunctionExpression(node) || ts.isFunctionDeclaration(node);
const isForwardRef = (node) => ts.isCallExpression(node) && /(?:^|\.)forwardRef$/.test(node.expression.getText());
const isPropsSpread = (node) => ts.isJsxSpreadAttribute(node) && /(?:props|rest)/i.test(node.expression.getText());

/** Whether `test` holds for a node or anything in it. */
const some = (node, test) => test(node) || Boolean(ts.forEachChild(node, (child) => some(child, test) || undefined));

/** Providers draw nothing, and an MDX item is read as data by its parent. */
const isComponentName = (name) =>
  /^[A-Z]/.test(name) &&
  (/[a-z]/.test(name) || ACRONYM_COMPONENTS.has(name)) &&
  !/(?:Provider|Context)$/.test(name) &&
  ALIASES[name]?.kind !== 'data-carrier';

/** Props go to a root whose only class is the caller's, so there is nothing for it to merge with. */
function handsClassOn(node) {
  if (!isPropsSpread(node)) return false;
  const own = node.parent.properties.find((p) => ts.isJsxAttribute(p) && p.name.getText() === 'className');
  return !own || own.initializer?.expression?.getText() === 'className';
}

/**
 * Component name -> the clauses it breaks, for each component the file exports.
 * A file that exports none is asked as a whole, under `fileName`.
 */
export function componentGaps(source, fileName) {
  const sf = ts.createSourceFile(fileName, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const declared = new Map();
  const exportedNames = new Set();
  const recipeNames = new Set();
  const named = new Set();

  const declare = (name, node, statement) => {
    declared.set(name, node);
    if (isExported(statement)) exportedNames.add(name);
  };
  for (const st of sf.statements) {
    if (ts.isFunctionDeclaration(st) && st.name) declare(st.name.text, st, st);
    if (ts.isVariableStatement(st)) {
      for (const d of st.declarationList.declarations) if (ts.isIdentifier(d.name)) declare(d.name.text, d, st);
    }
    if (ts.isExportDeclaration(st) && !st.moduleSpecifier && st.exportClause && ts.isNamedExports(st.exportClause)) {
      for (const el of st.exportClause.elements) exportedNames.add((el.propertyName ?? el.name).text);
    }
    if (ts.isImportDeclaration(st) && st.moduleSpecifier.text.includes('lib/recipe')) {
      const bindings = st.importClause?.namedBindings;
      if (bindings && ts.isNamedImports(bindings)) for (const el of bindings.elements) recipeNames.add(el.name.text);
    }
    if (ts.isExpressionStatement(st) && ts.isBinaryExpression(st.expression)) {
      const { left } = st.expression;
      if (ts.isPropertyAccessExpression(left) && left.name.text === 'displayName') named.add(left.expression.getText());
    }
  }

  const components = [...exportedNames].filter(
    (name) => isComponentName(name) && declared.has(name) && some(declared.get(name), (n) => isFunction(n) || isForwardRef(n)),
  );

  /** The component, and what it names in this file: its recipe, or the function it wraps. Not another component. */
  function parts(name) {
    const seen = new Set([name]);
    const follow = (node) => {
      if (ts.isIdentifier(node) && declared.has(node.text) && !seen.has(node.text) && !components.includes(node.text)) {
        const inJsx = ts.isJsxOpeningLikeElement(node.parent) || ts.isJsxClosingElement(node.parent);
        if (!inJsx) {
          seen.add(node.text);
          follow(declared.get(node.text));
        }
      }
      ts.forEachChild(node, follow);
    };
    follow(declared.get(name));
    return [...seen].map((n) => declared.get(n));
  }

  const units = components.length ? components.map((name) => [name, parts(name)]) : [[fileName, [sf]]];
  return new Map(
    units.map(([name, nodes]) => {
      const has = (test) => nodes.some((node) => some(node, test));
      // A named function already gives React the name; an arrow function needs `displayName`.
      const unnamed = (n) => isForwardRef(n) && !(n.arguments[0] && ts.isFunctionExpression(n.arguments[0]) && n.arguments[0].name);
      const gaps = [];
      if (!has(isForwardRef)) gaps.push('ref');
      if (has(unnamed) && !named.has(name)) gaps.push('displayName');
      if (!has((n) => ts.isIdentifier(n) && recipeNames.has(n.text)) && !has(handsClassOn)) gaps.push('recipe');
      if (!has(isPropsSpread)) gaps.push('spread');
      return [name, gaps];
    }),
  );
}
