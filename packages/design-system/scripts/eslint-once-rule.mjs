/**
 * The local rule: what a page has one of is written once (`DESIGN.md` §1 and §6).
 *
 * Emphasis is a budget, and it is spent by the page: one primary action, one card that needs attention, one
 * figure the page is about, one title, one tape. Two of a kind in one element tree is reported at the second.
 *
 * It reads one tree at a time, so a second one behind a component of your own is not seen. Two branches of a
 * condition are never on screen together, so they count once. One written inside a `map` is one for each item.
 */

import { citeIntent } from '../src/lib/intents.ts';

const why = citeIntent('budget');

const STRONG = {
  Button: 'primary action',
  Card: 'card that needs attention',
  FigureFrame: 'figure the page is about',
  DrawingSheet: 'figure the page is about',
  IndexedSection: 'figure the page is about',
  Steps: 'figure the page is about',
};
const ALWAYS = { h1: 'title', PageTitle: 'title', PageHeader: 'title', TickerTape: 'tape' };

const literal = (element, name) => {
  const at = element.openingElement.attributes.find((one) => one.type === 'JSXAttribute' && one.name.name === name);
  const value = at?.value?.type === 'JSXExpressionContainer' ? at.value.expression : at?.value;
  return value?.type === 'Literal' ? value.value : undefined;
};

const isMap = (node) => node?.type === 'CallExpression' && node.callee.type === 'MemberExpression' && node.callee.property.name === 'map';
/** What an element can be inside and still be what the function returns. */
const RETURNED = ['ConditionalExpression', 'LogicalExpression', 'ReturnStatement', 'IfStatement', 'BlockStatement'];

/** True when the element is what a `map` makes, with no element round the `map`. */
function isMapped(element) {
  let at = element.parent;
  while (RETURNED.includes(at?.type)) at = at.parent;
  return /Function/.test(at?.type ?? '') && isMap(at.parent);
}

/** One that is repeated is already too many. */
const weigh = (list) => list.reduce((sum, one) => sum + (one.repeated ? 2 : 1), 0);

/** Of some branches, the most there can be of each kind: each is counted alone, so the order of the branches says nothing. */
function most(...branches) {
  const kinds = new Set(branches.flat().map((one) => one.kind));
  return [...kinds].flatMap((kind) =>
    branches.map((list) => list.filter((one) => one.kind === kind)).reduce((best, list) => (weigh(list) > weigh(best) ? list : best)),
  );
}

/** `a.b` as text, or `undefined` for anything that is not a plain name. */
const pathOf = (node) => (node.type === 'Identifier' ? node.name : node.type === 'MemberExpression' && !node.computed && pathOf(node.object) ? `${pathOf(node.object)}.${node.property.name}` : undefined);

/** For `{tab === 'runs' && …}`, the name and the value it has to have. */
function caseOf(child) {
  let test = child.type === 'JSXExpressionContainer' ? child.expression : child;
  if (test.type !== 'LogicalExpression') return undefined;
  while (test.type === 'LogicalExpression' && test.operator === '&&') test = test.left;
  const name = test.type === 'BinaryExpression' && test.operator === '===' && test.right.type === 'Literal' ? pathOf(test.left) : undefined;
  return name && { name, value: test.right.value };
}

/** What some children can put on screen at once. Those that ask one name for different values are never there together. */
function loudInAll(children, read) {
  const names = new Map();
  const always = [];
  for (const child of children) {
    const when = caseOf(child);
    if (!when) { always.push(...read(child)); continue; }
    const values = names.get(when.name) ?? names.set(when.name, new Map()).get(when.name);
    values.set(when.value, [...(values.get(when.value) ?? []), ...read(child)]);
  }
  return [...always, ...[...names.values()].flatMap((values) => most(...values.values()))];
}

/** Every loud element that `node` can put on screen at once, in order. */
function loudIn(node, kindOf, repeated = false) {
  if (!node || typeof node.type !== 'string') return [];
  const within = (one, more = repeated) => loudIn(one, kindOf, more);
  switch (node.type) {
    case 'ConditionalExpression':
      return most(within(node.consequent), within(node.alternate));
    case 'LogicalExpression':
      // The right of `||` and `??` is there only when the left is not.
      return node.operator === '&&' ? [...within(node.left), ...within(node.right)] : most(within(node.left), within(node.right));
    case 'CallExpression':
      return [...within(node.callee), ...node.arguments.flatMap((one) => within(one, repeated || isMap(node)))];
    case 'BlockStatement':
      // Each return is another way for the function to end.
      return most(...node.body.map((one) => within(one)));
    case 'IfStatement':
      return most(within(node.consequent), within(node.alternate));
    case 'JSXElement': {
      const kind = kindOf(node);
      const own = kind ? [{ kind, node, repeated }] : [];
      return [...own, ...node.openingElement.attributes.flatMap((one) => within(one)), ...loudInAll(node.children, (one) => within(one))];
    }
    case 'JSXFragment':
      return loudInAll(node.children, (one) => within(one));
    default:
      return Object.entries(node).flatMap(([key, value]) =>
        key === 'parent' ? [] : Array.isArray(value) ? value.flatMap((one) => within(one)) : value && typeof value === 'object' ? within(value) : [],
      );
  }
}

export const onceAPage = {
  meta: {
    type: 'problem',
    docs: { description: 'A page has one title, one tape, and at most one strong Button, one strong Card and one strong figure.' },
    messages: {
      second: 'A page has one {{kind}}, and this is another. Draw the one that matters most loud, and leave the rest quiet. Why: {{why}}.',
      each: 'A page has one {{kind}}, and this one is drawn for every item. Choose the item that is loud, or leave them all quiet. Why: {{why}}.',
    },
    schema: [{ type: 'object', properties: { local: { type: 'boolean' } }, additionalProperties: false }],
  },
  create(context) {
    // As in the composition rule: `local` is the package itself, and elsewhere a `Card` may be somebody else's.
    const others = new Set();
    const exported = new Map();
    const kindOf = (element) => {
      const local = element.openingElement.name.type === 'JSXIdentifier' ? element.openingElement.name.name : '';
      if (others.has(local)) return undefined;
      const name = exported.get(local) ?? local;
      if (Object.hasOwn(ALWAYS, name)) return ALWAYS[name];
      return Object.hasOwn(STRONG, name) && literal(element, 'weight') === 'strong' ? STRONG[name] : undefined;
    };
    return {
      ImportDeclaration(node) {
        const ours = context.options[0]?.local || node.source.value === '@rtkelly-labs/design-system';
        for (const one of node.specifiers) {
          if (!ours) others.add(one.local.name);
          else if (one.type === 'ImportSpecifier') exported.set(one.local.name, one.imported.name);
        }
      },
      JSXElement(node) {
        for (let up = node.parent; up; up = up.parent) if (up.type === 'JSXElement' || up.type === 'JSXFragment') return;
        report(node);
      },
      JSXFragment(node) {
        for (let up = node.parent; up; up = up.parent) if (up.type === 'JSXElement' || up.type === 'JSXFragment') return;
        report(node);
      },
    };
    function report(root) {
      const met = new Set();
      const mapped = isMapped(root);
      for (const { kind, node, repeated } of loudIn(root, kindOf, mapped)) {
        if (repeated) context.report({ node: node.openingElement, messageId: 'each', data: { kind, why } });
        else if (met.has(kind)) context.report({ node: node.openingElement, messageId: 'second', data: { kind, why } });
        met.add(kind);
      }
    }
  },
};
