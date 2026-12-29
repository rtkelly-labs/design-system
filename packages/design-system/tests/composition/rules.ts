/**
 * Composition rules, written so that they can be wrong.
 *
 * Each says what not to do, finds where a scene does it, and knows the smallest repair. That makes a
 * rule something to try and not something to argue about: take scenes that break it, repair only
 * that, and measure again. `pnpm test:compose --rules` does it on seeds the rules were not written
 * from: anything under 60,000 has been looked at. A rule earns its place when the defect is there before and gone after, and nothing new came.
 *
 * These are proposals. The rules people follow are in `DESIGN.md` §6 and §10.
 */

import { PARTS, valueOf, type PartName, type Scene, type SceneNode } from './vocabulary.ts';
import { find, placed } from './walk.ts';

/**
 * What holds a rule once it has earned its place, the cheapest first:
 *
 * - `design`: nobody should have to know it. A component or a primitive can make it true, and then the
 *   rule goes;
 * - `lint`: it can be read in the source, and either its trials came to `holds` or `default`
 *   (`verdicts.json`) or an ADR had already decided it. `scripts/eslint-composition-rule.mjs` runs
 *   this same `breaks` over JSX, so what is linted is what was tried;
 * - `judgement`: true more often than not, so it is written down and not enforced.
 */
type Guard = 'design' | 'lint' | 'judgement';

export interface Rule {
  says: string;
  guard: Guard;
  /** Where it comes from: a rule already written down, which the walk had to find again, or a new one. */
  from: 'ADR 0011' | 'ADR 0012' | 'DESIGN.md §6' | 'DESIGN.md §10' | 'new';
  /** The findings it claims to prevent. */
  prevents: RegExp;
  /** Live props to change while trying it, as `part.prop`. Only for a rule about movement. */
  watches?: readonly string[];
  /** Rules that repair some of the same places, so are left alone while this one is tried. */
  overlaps?: readonly string[];
  /** Where to begin the walks it is tried on, when a walk seldom comes to a place that can break it. */
  begin?: { part: PartName; props: Record<string, string> };
  /** The ids of the nodes to repair. */
  breaks: (scene: Scene) => string[];
  repair: (scene: Scene, id: string) => void;
}

const nodes = (scene: Scene, test: (node: SceneNode, parent: SceneNode | null) => boolean) => placed(scene.root).filter((at) => test(at.node, at.parent)).map((at) => at.node.id);
const held = (node: SceneNode) => Object.values(node.slots).flat();
const under = (node: SceneNode) => placed(node).slice(1).map((at) => at.node);
/** What takes its width from this node, so not what is in something with a width of its own. */
const sizedBy = (node: SceneNode): SceneNode[] => held(node).filter((one) => one.part !== 'cell').flatMap((one) => [one, ...sizedBy(one)]);
const isLine = (node: SceneNode) => node.part === 'inline' || node.part === 'toolbar';
/** A line of controls and marks and nothing else, which is what the row check can measure. */
const isRow = (node: SceneNode) => isLine(node) && held(node).length > 1
  && held(node).every((one) => ['control', 'mark'].includes(PARTS[one.part].kind) || one.part === 'field-action' || one.part === 'cell');
/** A square button names its step another way: `icon` is the square `sm` (`Button.tsx`). */
const SQUARE_STEP: Record<string, string> = { 'icon-xs': 'xs', icon: 'sm', 'icon-touch': 'md', 'icon-lg': 'lg' };
const stepOf = (node: SceneNode) => { const size = valueOf(node, 'size') || 'inherit'; return SQUARE_STEP[size] ?? size; };
const isControl = (node: SceneNode) => PARTS[node.part].kind === 'control';
/** What is on a line, seen through the wrapper that gives a field its width. */
const onLine = (node: SceneNode): SceneNode[] => held(node).flatMap((one) => (one.part === 'cell' ? held(one) : [one]));
const at = (scene: Scene, id: string) => find(scene, id)!.node;
const set = (node: SceneNode, prop: string, value: string) => {
  if (PARTS[node.part].props[prop]![0] === value) delete node.props[prop];
  else node.props[prop] = value;
};

/** The parts that are size containers (`@container`), so are as wide as they are told and never as wide as their words. */
export const TOLD_THEIR_WIDTH: readonly PartName[] = ['stat-card', 'metadata'];

/** What has no label line of its own, and is on the control scale. Marks were tried here and it did not help them. */
const BARE: readonly PartName[] = ['button', 'icon-button'];

/** The parts drawn as a box round other things. */
const framed = (node: SceneNode) => ['card', 'empty', 'metadata'].includes(node.part)
  || (node.part === 'stat-card' && valueOf(node, 'appearance') === 'boxed') || (node.part === 'table' && valueOf(node, 'appearance') === 'grid');

const takesTheLine = (node: SceneNode) => (node.part === 'input' || node.part === 'select' ? valueOf(node, 'label') !== 'beside' : node.part === 'checkbox' || node.part === 'switch');
/** Controls that are a line, or several, by themselves. */
const STRIPS: readonly PartName[] = ['tabs', 'filter-bar', 'radio-group'];
const isStrip = (node: SceneNode) => STRIPS.includes(node.part);

/** A step's gap on the web Medium, in pixels (ADR 0012). */
const GAP_PX: Record<string, number> = { none: 0, xs: 4, sm: 8, md: 12, lg: 16 };
/** The gap a stack comes to: its own, or that of the nearest step declared at or above it. */
function gapOf(scene: Scene, id: string): number {
  const own = valueOf(at(scene, id), 'gap');
  if (own !== 'inherit') return GAP_PX[own]!;
  for (let up = find(scene, id); up; up = up.parent ? find(scene, up.parent.id) : undefined) {
    const step = valueOf(up.node, 'step');
    if (step && step !== 'inherit') return GAP_PX[step]!;
  }
  return GAP_PX.md!;
}

/** Parts whose words, and so whose width, change while they are on screen. */
const CHANGES_WIDTH = { freshness: 'state', 'status-mark': 'state', 'delta-value': 'size', 'filter-bar': 'filters' } as const;
const changesWidth = (node: SceneNode) => node.part in CHANGES_WIDTH;

export const RULES = {
  'width-is-given': {
    guard: 'lint',
    says: 'A StatCard or a MetadataGrid goes where its container gives it a width: a stretched Stack, a grid cell, a Card in one of those. Never on an Inline or a Toolbar, or in a start-aligned Stack, however deep.',
    from: 'new',
    prevents: /^collapse/,
    overlaps: ['blocks-are-not-on-a-line'],
    breaks: (scene) => nodes(scene, (node) => (isLine(node) || (node.part === 'stack' && valueOf(node, 'align') === 'start')) && sizedBy(node).some((one) => TOLD_THEIR_WIDTH.includes(one.part))),
    repair: (scene, id) => {
      const node = at(scene, id);
      if (node.part === 'stack') set(node, 'align', 'stretch');
      else Object.assign(node, { part: 'stack', props: { gap: 'sm' }, slots: { children: held(node) } });
    },
  },
  'blocks-are-not-on-a-line': {
    guard: 'judgement',
    says: 'A line holds controls and marks. Blocks and Cards side by side are a grid, whose cells give them a width.',
    from: 'new',
    prevents: /^(collapse|squeeze|overlap|shift-(beside|self) (resource|table|card|stat-card)\.)/,
    overlaps: ['width-is-given'],
    watches: ['resource.state', 'table.rows', 'card.weight', 'stat-card.value'],
    breaks: (scene) => nodes(scene, (node) => isLine(node) && held(node).some((one) => PARTS[one.part].kind === 'block' || one.part === 'card')),
    repair: (scene, id) => {
      const line = at(scene, id);
      const items = held(line);
      const isBlock = (one: SceneNode) => PARTS[one.part].kind === 'block' || one.part === 'card';
      const [blocks, rest] = [items.filter(isBlock), items.filter((one) => !isBlock(one))];
      const grid: SceneNode = { id: `${id}-grid`, part: 'grid', props: { columns: 'fit' }, slots: { children: blocks } };
      const line2: SceneNode = { id: `${id}-line`, part: 'inline', props: {}, slots: { children: rest } };
      Object.assign(line, { part: 'stack', props: { gap: 'sm' }, slots: { children: rest.length ? [line2, grid] : [grid] } });
    },
  },
  'one-step-a-line': {
    guard: 'lint',
    says: 'Controls on one line take the line\'s step. None sets a size of its own.',
    from: 'ADR 0012',
    prevents: /^row (inline|toolbar) (height|type|centre)$/,
    breaks: (scene) => nodes(scene, (node) => {
      const sizes = onLine(node).filter(isControl).map(stepOf);
      return isRow(node) && sizes.length > 1 && new Set(sizes).size > 1;
    }),
    repair: (scene, id) => { for (const one of onLine(at(scene, id))) delete one.props.size; },
  },
  'no-label-above-on-a-line': {
    guard: 'lint',
    says: 'On a centred line a field\'s label goes beside it. A label above belongs to a row that aligns on `field`.',
    from: 'ADR 0012',
    prevents: /^row (inline|toolbar) (centre|height)$/,
    begin: { part: 'inline', props: {} },
    breaks: (scene) => nodes(scene, (node) => isRow(node) && (node.part === 'toolbar' || valueOf(node, 'align') === 'center')
      && onLine(node).filter(isControl).length > 1 && held(node).some((one) => one.part === 'cell' && held(one).some((field) => valueOf(field, 'label') === 'above'))),
    // With its label beside it a field is as wide as it needs to be, so the wrapper goes too.
    repair: (scene, id) => {
      const line = at(scene, id);
      line.slots.children = line.slots.children!.flatMap((one) => {
        if (one.part !== 'cell' || !held(one).some((field) => valueOf(field, 'label') === 'above')) return [one];
        for (const field of held(one)) if (valueOf(field, 'label') === 'above') set(field, 'label', 'beside');
        return held(one);
      });
    },
  },
  'nothing-bare-on-a-field-row': {
    guard: 'lint',
    says: 'On a `field` row, a button goes in a FieldAction, which has the empty label line it needs. A mark does not: it is not centred there.',
    from: 'ADR 0012',
    prevents: /^row (inline|toolbar) (centre|height)$/,
    begin: { part: 'inline', props: { align: 'field' } },
    breaks: (scene) => nodes(scene, (node) => isRow(node) && valueOf(node, 'align') === 'field'
      && onLine(node).some((one) => valueOf(one, 'label') === 'above') && held(node).some((one) => BARE.includes(one.part))),
    repair: (scene, id) => {
      const row = at(scene, id);
      row.slots.children = row.slots.children!.map((one) => (BARE.includes(one.part) ? { id: `${one.id}-action`, part: 'field-action', props: {}, slots: { children: [one] } } : one));
    },
  },
  'a-field-on-a-line-has-a-width': {
    guard: 'lint',
    says: 'On a line, an Input, Select, Checkbox or Switch goes in something with a width. It fills what it is in, so without one it is the whole line.',
    from: 'new',
    prevents: /^alone/,
    breaks: (scene) => nodes(scene, (node) => isLine(node) && held(node).length > 1 && node.slots.children!.some(takesTheLine)),
    repair: (scene, id) => {
      const line = at(scene, id);
      line.slots.children = line.slots.children!.map((one) => (takesTheLine(one) ? { id: `${one.id}-cell`, part: 'cell', props: {}, slots: { children: [one] } } : one));
    },
  },
  'a-strip-has-its-own-line': {
    guard: 'judgement',
    says: 'Tabs, a FilterBar and a RadioGroup have a line of their own, over what they act on. An action that belongs with tabs goes in the actions of the `TabsList`.',
    from: 'new',
    prevents: /^(row (inline|toolbar) (height|centre|label)|alone (filter-bar|radio-group))$/,
    breaks: (scene) => nodes(scene, (node) => isRow(node) && held(node).some(isStrip)),
    repair: (scene, id) => {
      const line = at(scene, id);
      const strips = held(line).filter(isStrip);
      const rest = { ...line, id: `${line.id}-rest`, slots: Object.fromEntries(Object.entries(line.slots).map(([slot, items]) => [slot, items.filter((one) => !isStrip(one))])) };
      Object.assign(line, { part: 'stack', props: { gap: 'sm' }, slots: { children: held(rest).length ? [...strips, rest] : strips } });
    },
  },
  'one-frame': {
    guard: 'lint',
    says: 'A framed block does not go inside a framed block. The inner one is quiet, or the outer one is not a Card.',
    from: 'DESIGN.md §10',
    prevents: /^nesting/,
    breaks: (scene) => nodes(scene, (node) => framed(node) && node.part !== 'table' && under(node).some(framed)),
    repair: (scene, id) => {
      for (const one of under(at(scene, id))) if (one.part === 'stat-card' || one.part === 'table') set(one, 'appearance', 'quiet');
      const { node, parent } = find(scene, id)!;
      if (node.part === 'card' && parent && under(node).some(framed)) Object.assign(node, { part: 'stack', props: { gap: 'sm' }, slots: { children: held(node) } });
    },
  },
  'a-group-is-tighter': {
    guard: 'design',
    says: 'A Stack inside a Stack has a smaller gap than the Stack it is in. The default gives both the same, so it has to be said.',
    from: 'DESIGN.md §10',
    prevents: /^rhythm/,
    breaks: (scene) => nodes(scene, (node, parent) => node.part === 'stack' && parent?.part === 'stack' && held(node).length > 1 && held(parent).length > 1 && gapOf(scene, node.id) >= gapOf(scene, parent.id)),
    // The gaps have to fall all the way in, so the whole chain of stacks is spaced from the inside out.
    repair: (scene, id) => {
      let top = find(scene, id)!;
      while (top.parent?.part === 'stack') top = find(scene, top.parent.id)!;
      const space = (node: SceneNode): number => {
        const within = Math.max(-1, ...held(node).filter((one) => one.part === 'stack').map(space));
        if (held(node).length < 2) return within;
        set(node, 'gap', ['xs', 'sm', 'inherit', 'lg'][Math.min(within + 1, 3)]!);
        // `inherit` is 12px only where no step is declared, so say what it has to be.
        if (within + 1 === 2) node.props.step = 'md';
        return within + 1;
      };
      space(top.node);
    },
  },
  'what-changes-goes-last': {
    guard: 'judgement',
    says: 'On a line, a part whose words change goes last in the leading cluster. Nothing before the end of the line, and nothing in a trailing cluster, changes width.',
    from: 'new',
    prevents: /^shift-(beside|self) (freshness|status-mark|delta-value|filter-bar)\./,
    watches: Object.entries(CHANGES_WIDTH).map(([part, prop]) => `${part}.${prop}`),
    breaks: (scene) => nodes(scene, (node) => {
      if (!isLine(node)) return false;
      const lead = node.slots.children!;
      return (node.slots.actions ?? []).some(changesWidth) || (valueOf(node, 'justify') === 'between' && lead.length > 1 && lead.some(changesWidth))
        || lead.some((one, index) => changesWidth(one) && lead.slice(index + 1).some((next) => !changesWidth(next)));
    }),
    repair: (scene, id) => {
      const node = at(scene, id);
      delete node.props.justify;
      const lead = [...node.slots.children!, ...(node.slots.actions ?? []).filter(changesWidth)];
      node.slots.children = [...lead.filter((one) => !changesWidth(one)), ...lead.filter(changesWidth)];
      if (node.slots.actions) node.slots.actions = node.slots.actions.filter((one) => !changesWidth(one));
    },
  },
  'columns-wait-for-the-window': {
    guard: 'judgement',
    says: 'A grid has one column until `sm`.',
    from: 'new',
    prevents: /^(overflow|squeeze|overlap|truncation)/,
    overlaps: ['columns-fit-the-container'],
    breaks: (scene) => nodes(scene, (node) => node.part === 'grid' && ['2', '3'].includes(valueOf(node, 'columns'))),
    repair: (scene, id) => { set(at(scene, id), 'columns', 'sm:2'); },
  },
  'columns-fit-the-container': {
    guard: 'design',
    says: 'A grid has as many columns as its container has room for, 18rem each. It asks the container and not the window.',
    from: 'new',
    prevents: /^(overflow|squeeze|overlap|truncation)/,
    breaks: (scene) => nodes(scene, (node) => node.part === 'grid' && valueOf(node, 'columns') !== 'fit'),
    repair: (scene, id) => { set(at(scene, id), 'columns', 'fit'); },
  },
  'a-line-may-wrap': {
    guard: 'judgement',
    says: 'An Inline that holds words may wrap. `wrap={false}` is for marks and icon buttons.',
    from: 'new',
    prevents: /^(overflow|squeeze|overlap|truncation)/,
    breaks: (scene) => nodes(scene, (node) => node.part === 'inline' && valueOf(node, 'wrap') === 'no' && held(node).length > 1),
    repair: (scene, id) => { set(at(scene, id), 'wrap', 'yes'); },
  },
  'a-button-is-short': {
    guard: 'judgement',
    says: 'A button says it in about twenty characters. Its height is fixed, so a second line is drawn over its edge.',
    from: 'new',
    prevents: /^overflow button/,
    breaks: (scene) => nodes(scene, (node) => node.part === 'button' && ['long', 'token'].includes(valueOf(node, 'words'))),
    repair: (scene, id) => { set(at(scene, id), 'words', 'usual'); },
  },
} satisfies Record<string, Rule>;

export type RuleId = keyof typeof RULES;
export const RULE_IDS = Object.keys(RULES) as RuleId[];

/** `columns-fit-the-container` asks for more than `columns-wait-for-the-window`, so only one of them is kept. */
export const KEPT = RULE_IDS.filter((id) => id !== 'columns-wait-for-the-window');

/**
 * The scene with every rule kept, or every rule but the one being tried. A repair can break another
 * rule, so it goes round until none is broken.
 */
export function settle(scene: Scene, but?: RuleId): Scene {
  const next = structuredClone(scene);
  const overlaps: readonly string[] = but ? (RULES[but] as Rule).overlaps ?? [] : [];
  const keep = KEPT.filter((id) => id !== but && !overlaps.includes(id));
  for (let round = 0; round < 8; round++) {
    let broken = 0;
    for (const id of keep) for (const site of RULES[id].breaks(next)) if (find(next, site)) { broken += 1; RULES[id].repair(next, site); }
    if (broken === 0) break;
  }
  return next;
}
