/**
 * Reads JSX as a scene (`tests/composition/vocabulary.ts`), so that the predicate a composition rule
 * was tried with in the browser is the one that lints source. There is no second copy of a rule here.
 *
 * It says less than it knows rather than more. An element it has no part for, or one whose props it
 * cannot read, becomes a part no rule asks about. So a pass means "nothing seen", not "nothing wrong":
 * a StatCard behind a component of your own is invisible.
 */

/** What each component is, and where each of a part's props comes from. */
const COMPONENTS = {
  Stack: ['stack', { gap: 'gap', step: 'controlSize', align: 'align' }],
  Inline: ['inline', { gap: 'gap', step: 'controlSize', align: 'align', justify: 'justify', wrap: ['wrap', { true: 'yes', false: 'no' }] }],
  Toolbar: ['toolbar', { step: 'controlSize' }],
  Card: ['card', { weight: 'weight' }],
  FieldAction: ['field-action', {}],
  EmptyState: ['empty', {}],
  Button: ['button', { size: 'size' }],
  Input: ['input', { size: 'size' }],
  Select: ['select', { size: 'size' }],
  Checkbox: ['checkbox', {}],
  Switch: ['switch', {}],
  RadioGroup: ['radio-group', {}],
  FilterBar: ['filter-bar', {}],
  Tabs: ['tabs', { variant: 'variant' }],
  SegmentedControl: ['segmented-control', {}],
  TimeRangePicker: ['time-range', { size: 'size' }],
  StatCard: ['stat-card', { appearance: 'appearance' }],
  MetadataGrid: ['metadata', {}],
  DataTable: ['table', { appearance: 'appearance' }],
  Badge: ['badge', {}],
  Tag: ['tag', {}],
};
/** What an element is read as when nothing can be said of it: a mark with no words, which no rule asks about. */
const UNKNOWN = 'spinner';
const FIELDS = new Set(['Input', 'Select']);
/** More than this and a button's words are long. `usual` in `harness/registry.tsx` is fourteen, and `long` is over forty. */
const SHORT = 24;
const HOLDS = { stack: ['children'], inline: ['children'], toolbar: ['children', 'actions'], card: ['children'], 'field-action': ['children'], cell: ['children'], empty: ['action'] };

const nameOf = (element) => (element.openingElement.name.type === 'JSXIdentifier' ? element.openingElement.name.name : '');
const attribute = (element, name) => element.openingElement.attributes.find((at) => at.type === 'JSXAttribute' && at.name.name === name);

/** An attribute's value as text; `undefined` when absent and `null` when only a run would tell. */
function valueOf(element, name) {
  const at = attribute(element, name);
  if (!at) return undefined;
  if (at.value === null) return 'true';
  const value = at.value.type === 'JSXExpressionContainer' ? at.value.expression : at.value;
  return value.type === 'Literal' ? String(value.value) : null;
}

/** The words written in an element, as one line. What only a run would tell is left out, so this is the least they can be. */
const wordsIn = (element) => textOf(element).replace(/\s+/g, ' ').trim();
const textOf = (element) => element.children.map((one) => {
  if (one.type === 'JSXText') return one.value;
  if (one.type === 'JSXFragment') return textOf(one);
  if (one.type === 'JSXElement') return isPlain(one) ? textOf(one) : '';
  const value = one.type === 'JSXExpressionContainer' && one.expression.type === 'Literal' ? one.expression.value : undefined;
  return ['string', 'number'].includes(typeof value) ? String(value) : '';
}).join('');

const HIDDEN = /(?:^|\s)(?:sr-only|hidden)(?:\s|$)/;
/** What brings a hidden element back at some width. */
const SHOWN = /:(?:not-sr-only|contents|(?:inline-)?(?:block|flex|grid|table)|inline)(?:\s|$)/;

/** True for an HTML element whose words are drawn at every width, as far as its classes say. */
function isPlain(element) {
  const classes = valueOf(element, 'className');
  return /^[a-z]/.test(nameOf(element)) && classes !== null && !HIDDEN.test(classes ?? '');
}

/** True for an element that is drawn at no width, so it takes no room on a line. */
const isHidden = (element) => { const classes = valueOf(element, 'className') ?? ''; return HIDDEN.test(classes) && !SHOWN.test(classes); };

/** What a condition can come to, one entry for each branch of a chain. */
const branches = (node) => (node?.type === 'ConditionalExpression' ? [...branches(node.consequent), ...branches(node.alternate)] : [node]);

/** Every element an expression comes to, with `choose` taking one branch of each condition. A `map` is what it returns. */
function elementsIn(node, choose) {
  const within = (one) => elementsIn(one, choose);
  switch (node?.type) {
    case 'JSXElement': return [node];
    case 'JSXFragment': return node.children.flatMap(within);
    case 'JSXExpressionContainer': return within(node.expression);
    case 'LogicalExpression': return within(node.right);
    case 'ConditionalExpression': return within(choose(branches(node)));
    case 'CallExpression': return node.arguments.flatMap(within);
    case 'ArrowFunctionExpression': return within(node.body);
    case 'BlockStatement': return node.body.filter((one) => one.type === 'ReturnStatement').flatMap((one) => within(one.argument));
    default: return [];
  }
}

/**
 * The scenes one element can come to, and which element each node came from. A name in `others` is
 * some other component's. Two branches of a condition are never on screen together, so they are never
 * in one scene: the first scene takes the first branch everywhere, the second the second, and so on.
 */
export function scenesOf(root, others = new Set()) {
  const scenes = [];
  let most = 1;
  for (let turn = 0; turn < most; turn++) {
    scenes.push(sceneOf(root, others, (options) => {
      most = Math.max(most, options.length);
      return options[Math.min(turn, options.length - 1)];
    }));
  }
  return scenes;
}

function sceneOf(root, others, choose) {
  const from = new Map();
  let made = 0;
  const read = (element) => {
    const id = `j${++made}`;
    from.set(id, element);
    const name = nameOf(element);
    const leaf = (part) => ({ id, part, props: {}, slots: {} });
    const holding = (part, props) => ({
      id, part, props,
      slots: Object.fromEntries((HOLDS[part] ?? []).map((slot) => [slot, (slot === 'children' ? element.children : [attribute(element, slot)?.value]).flatMap((one) => elementsIn(one, choose)).map(read)])),
    });
    if (!Object.hasOwn(COMPONENTS, name) || others.has(name)) {
      // Any other element decides the width of what is in it, as far as can be told from here.
      if (!/^[a-z]/.test(name) || !element.children.length || isHidden(element)) return leaf(UNKNOWN);
      const cell = holding('cell', {});
      if (!wordsIn(element) || !cell.slots.children.length) return cell;
      // Its words are a part of their own, or an icon beside them would be all that is seen.
      const words = `j${++made}`;
      from.set(words, element);
      cell.slots.children.push({ id: words, part: 'cell', props: {}, slots: {} });
      return cell;
    }
    const [part, reads] = COMPONENTS[name];
    // A spread can bring any prop, so nothing can be said of the ones that are not written.
    if (element.openingElement.attributes.some((at) => at.type === 'JSXSpreadAttribute')) return part in HOLDS ? holding('cell', {}) : leaf(UNKNOWN);
    const props = {};
    for (const [prop, source] of Object.entries(reads)) {
      const [attributeName, words] = Array.isArray(source) ? source : [source, null];
      const value = valueOf(element, attributeName);
      if (value === null) return part in HOLDS ? holding('cell', {}) : leaf(UNKNOWN);
      if (value !== undefined) props[prop] = words ? words[value] : value;
    }
    if (name === 'Button' && wordsIn(element).length > SHORT) props.words = 'long';
    if (FIELDS.has(name)) props.label = attribute(element, 'label') ? valueOf(element, 'labelPlacement') ?? 'above' : 'none';
    const classes = valueOf(element, 'className') ?? '';
    // Its edge is taken off, which is how a part gives up being a box inside another.
    if (/(?:^|\s)border-0(?:\s|$)/.test(classes)) return part in HOLDS ? holding('cell', {}) : leaf(UNKNOWN);
    // A width of its own, given by class.
    const sized = /(?:^|\s)(?:[a-z]+:)?(?:w-(?!full)|basis-|flex-1|grow)/.test(classes);
    const node = part in HOLDS ? holding(part, props) : { id, part, props, slots: {} };
    return sized && !FIELDS.has(name) ? { id: `${id}-cell`, part: 'cell', props: {}, slots: { children: [node] } } : node;
  };
  // Under a column of one, because a scene starts as a page and some rules ask what a node is in.
  return { scene: { pane: 'full', root: { id: 'page', part: 'stack', props: {}, slots: { children: [read(root)] } } }, from };
}
