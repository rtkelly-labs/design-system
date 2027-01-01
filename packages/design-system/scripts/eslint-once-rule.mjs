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
const ALWAYS = { h1: 'title', PageTitle: 'title', TickerTape: 'tape' };

const literal = (element, name) => {
  const at = element.openingElement.attributes.find((one) => one.type === 'JSXAttribute' && one.name.name === name);
  const value = at?.value?.type === 'JSXExpressionContainer' ? at.value.expression : at?.value;
  return value?.type === 'Literal' ? value.value : undefined;
};

/** One that is repeated is already too many. */
const weigh = (list) => list.reduce((sum, one) => sum + (one.repeated ? 2 : 1), 0);

/** Of some branches, the most there can be of each kind: each is counted alone, so the order of the branches says nothing. */
function most(...branches) {
  const kinds = new Set(branches.flat().map((one) => one.kind));
  return [...kinds].flatMap((kind) =>
    branches.map((list) => list.filter((one) => one.kind === kind)).reduce((best, list) => (weigh(list) > weigh(best) ? list : best)),
  );
}

/** Every loud element that `node` can put on screen at once, in order. */
function loudIn(node, kindOf, repeated = false) {
  if (!node || typeof node.type !== 'string') return [];
  const within = (one, more = repeated) => loudIn(one, kindOf, more);
  switch (node.type) {
    case 'ConditionalExpression':
      return most(within(node.consequent), within(node.alternate));
    case 'CallExpression': {
      const maps = node.callee.type === 'MemberExpression' && node.callee.property.name === 'map';
      return [...within(node.callee), ...node.arguments.flatMap((one) => within(one, repeated || maps))];
    }
    case 'BlockStatement':
      // Each return is another way for the function to end.
      return most(...node.body.map((one) => within(one)));
    case 'IfStatement':
      return most(within(node.consequent), within(node.alternate));
    case 'JSXElement': {
      const kind = kindOf(node);
      const own = kind ? [{ kind, node, repeated }] : [];
      return [...own, ...node.openingElement.attributes.flatMap((one) => within(one)), ...node.children.flatMap((one) => within(one))];
    }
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
    const kindOf = (element) => {
      const name = element.openingElement.name.type === 'JSXIdentifier' ? element.openingElement.name.name : '';
      if (others.has(name)) return undefined;
      if (Object.hasOwn(ALWAYS, name)) return ALWAYS[name];
      return Object.hasOwn(STRONG, name) && literal(element, 'weight') === 'strong' ? STRONG[name] : undefined;
    };
    return {
      ImportDeclaration(node) {
        if (context.options[0]?.local || node.source.value === '@rtkelly-labs/design-system') return;
        for (const one of node.specifiers) others.add(one.local.name);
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
      for (const { kind, node, repeated } of root.type === 'JSXFragment' ? root.children.flatMap((one) => loudIn(one, kindOf)) : loudIn(root, kindOf)) {
        if (repeated) context.report({ node: node.openingElement, messageId: 'each', data: { kind, why } });
        else if (met.has(kind)) context.report({ node: node.openingElement, messageId: 'second', data: { kind, why } });
        met.add(kind);
      }
    }
  },
};
