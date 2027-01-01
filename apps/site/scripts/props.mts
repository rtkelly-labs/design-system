/**
 * The props each component takes, read from its types by TypeScript 7.
 *
 * A prop is listed when this repo declares it, so the ones an element brings with it (`onClick`, `aria-*`) are left
 * out. Of a union, such as a button that may be a link, every form's props are listed.
 */

import { API, SignatureKind, SymbolFlags, TypeFlags, type Checker, type Symbol, type Type } from '@typescript/native/sync';
import type { Node } from '@typescript/native/ast';
import { isArrowFunction, isBindingElement, isCallExpression, isFunctionDeclaration, isFunctionExpression, isIdentifier, isObjectBindingPattern, isVariableDeclaration } from '@typescript/native/ast/is';

export interface PropRow {
  name: string;
  type: string;
  required: boolean;
  defaultValue: string | null;
  description: string;
}

export interface ComponentDoc {
  name: string;
  description: string;
  file: string;
  props: PropRow[];
}

const LITERAL = TypeFlags.StringLiteral | TypeFlags.NumberLiteral | TypeFlags.EnumLiteral;

/** What a prop may be, as a reader wants it: the members of a short union of words, and no `undefined`. */
function typeText(checker: Checker, type: Type): string {
  const members = (type.isUnionType() ? type.getTypes() : [type]).filter((each) => !(each.flags & TypeFlags.Undefined));
  if (members.length > 1 && members.length <= 12 && members.every((each) => each.flags & LITERAL)) {
    return members.map((each) => checker.typeToString(each)).join(' | ');
  }
  return checker.typeToString(members.length === 1 ? members[0]! : type).replace(' | undefined', '');
}

/** The function a component is: itself, or what it hands to `memo` or `forwardRef`. */
function functionOf(node: Node | undefined): { parameters: readonly Node[] } | undefined {
  if (!node) return undefined;
  if (isFunctionDeclaration(node) || isFunctionExpression(node) || isArrowFunction(node)) return node;
  if (isVariableDeclaration(node)) return functionOf(node.initializer);
  if (isCallExpression(node)) return functionOf(node.arguments[0]);
  return undefined;
}

/** The value a default stands for: `DEFAULT_WEIGHT` is `quiet`. One too long for a table keeps its name. */
function valueText(checker: Checker, value: Node): string {
  let text = value.getText();
  if (isIdentifier(value)) {
    const symbol = checker.getSymbolAtLocation(value);
    const named = symbol && (symbol.flags & SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol).valueDeclaration?.resolve();
    const held = named && isVariableDeclaration(named) ? named.initializer?.getText().replace(/ as const$/, '') : undefined;
    if (held && held.length <= 40 && !held.includes('\n')) text = held;
  }
  return text.replace(/^(['"])(.*)\1$/s, '$2');
}

/** `{ size = 'md' }` -> `size: 'md'`. */
function defaultsOf(checker: Checker, node: Node | undefined): Map<string, string> {
  const defaults = new Map<string, string>();
  const pattern = (functionOf(node)?.parameters[0] as { name?: Node } | undefined)?.name;
  if (!pattern || !isObjectBindingPattern(pattern)) return defaults;
  for (const element of pattern.elements) {
    if (!isBindingElement(element) || !element.initializer) continue;
    const name = element.propertyName ?? element.name;
    if (name && isIdentifier(name)) defaults.set(name.text, valueText(checker, element.initializer));
  }
  return defaults;
}

/** What each form of a union says of a prop, in the order the source says it, and once. */
function descriptionOf(checker: Checker, name: string, forms: readonly (readonly Symbol[])[]): string {
  const said = forms.flatMap((form) => form.filter((prop) => prop.name === name));
  said.sort((a, b) => (a.declarations[0]?.index ?? 0) - (b.declarations[0]?.index ?? 0));
  return [...new Set(said.map((prop) => prop.getDocumentationComment(checker).trim()))].filter(Boolean).join('\n\n');
}

function propsOf(checker: Checker, type: Type, defaults: Map<string, string>): PropRow[] {
  const rows = new Map<string, PropRow>();
  const forms = (type.isUnionType() ? type.getTypes() : [type]).map((form) => checker.getPropertiesOfType(form));
  const isAsked = (name: string) =>
    forms.every((form) => form.some((prop) => prop.name === name && !(prop.flags & SymbolFlags.Optional)));
  // What the forms share is read from the union itself, whose type for it is every form's.
  for (const form of [checker.getPropertiesOfType(type), ...forms]) {
    for (const prop of form) {
      if (rows.has(prop.name)) continue;
      if (prop.declarations.length && prop.declarations.every((each) => each.path.includes('/node_modules/'))) continue;
      const defaultValue = defaults.get(prop.name) ?? null;
      rows.set(prop.name, {
        name: prop.name,
        type: typeText(checker, checker.getTypeOfSymbol(prop)),
        required: defaultValue === null && isAsked(prop.name),
        defaultValue,
        description: descriptionOf(checker, prop.name, forms),
      });
    }
  }
  return [...rows.values()];
}

/** Every component that `files` export. */
export function readProps(files: string[], tsconfig: string): ComponentDoc[] {
  const api = new API();
  try {
    const project = api.createSnapshot({ openProjects: [tsconfig] }).getConfiguredProject(tsconfig);
    if (!project) throw new Error(`TypeScript opened no project for ${tsconfig}`);
    const { program, checker } = project;
    const found: ComponentDoc[] = [];
    for (const file of files) {
      const source = program.getSourceFile(file);
      const module = source && checker.getSymbolAtLocation(source);
      if (!module) continue;
      for (const exported of checker.getExportsOfModule(module)) {
        if (!/^[A-Z]/.test(exported.name)) continue;
        const symbol: Symbol = exported.flags & SymbolFlags.Alias ? checker.getAliasedSymbol(exported) : exported;
        if (!(symbol.flags & SymbolFlags.Value)) continue;
        const call = checker.getSignaturesOfType(checker.getTypeOfSymbol(symbol), SignatureKind.Call)[0];
        if (!call) continue;
        const given = call.getParameters()[0];
        found.push({
          name: exported.name,
          file,
          description: symbol.getDocumentationComment(checker).trim(),
          props: given ? propsOf(checker, checker.getTypeOfSymbol(given), defaultsOf(checker, symbol.valueDeclaration?.resolve())) : [],
        });
      }
    }
    return found;
  } finally {
    api.close();
  }
}
