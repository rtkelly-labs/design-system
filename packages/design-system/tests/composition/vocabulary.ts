/**
 * What a generated scene is made of: the parts, where each may go, and what may vary about it.
 *
 * Data only, so the walk can be read, replayed and shrunk without React. `harness/registry.tsx`
 * draws each part, and a part named here that it cannot draw is a type error there.
 *
 * The first value of every prop is its default, and it is what the shrinker returns a prop to. So a
 * prop still set in a shrunk scene is one the finding needs.
 *
 * It is permissive on purpose. A combination a rule should forbid has to be reachable, or no walk can
 * show that the rule is needed. What is left out is only what the types already refuse.
 */

export type Kind = 'control' | 'mark' | 'block' | 'container';

/** How much a part has to say. `token` is one word that cannot break: an ARN, a path, a hash. */
const WORDS = ['usual', 'short', 'long', 'token'] as const;
export type Words = (typeof WORDS)[number];

export interface PartSpec {
  kind: Kind;
  /** Named places for children, and what may go in each. */
  slots?: Readonly<Record<string, readonly Kind[]>>;
  props: Readonly<Record<string, readonly [string, ...string[]]>>;
  /**
   * Props that change while a reader is looking: a button starts to wait, a field fails.
   *
   * `same` says as much as before, so it moves nothing. `grows` brings content that was not there,
   * such as a message or rows, so it may push down what follows it. Neither may move its own line.
   */
  live?: Readonly<Record<string, 'same' | 'grows'>>;
}

const STEPS = ['inherit', 'xs', 'sm', 'md', 'lg'] as const;
const OWN_SIZE = ['inherit', 'xs', 'sm', 'lg'] as const;
const GAPS = ['inherit', 'none', 'xs', 'sm', 'lg'] as const;
const ANY = ['control', 'mark', 'block', 'container'] as const;
/** A kind named twice is drawn twice as often: a line mostly holds controls, but nothing stops it holding a card. */
const LINE = ['control', 'control', 'control', 'mark', 'mark', 'block', 'container'] as const;

const parts = {
  // Containers.
  stack: { kind: 'container', slots: { children: ANY }, props: { gap: GAPS, step: STEPS, align: ['stretch', 'start'] } },
  inline: {
    kind: 'container',
    slots: { children: LINE },
    props: { gap: GAPS, step: STEPS, align: ['center', 'baseline', 'field', 'start'], wrap: ['yes', 'no'], justify: ['start', 'between'] },
  },
  toolbar: { kind: 'container', slots: { children: LINE, actions: ['control', 'mark'] }, props: { step: STEPS } },
  card: {
    kind: 'container',
    slots: { children: ANY },
    props: { weight: ['quiet', 'strong'], accent: ['none', 'info', 'danger'], title: ['none', ...WORDS] },
    live: { weight: 'same', accent: 'same' },
  },
  fieldset: { kind: 'container', slots: { children: ['control', 'container'] }, props: { error: ['no', 'yes'] }, live: { error: 'grows' } },
  // A `div` with a width, which is what the stories put round a field on a line.
  cell: { kind: 'container', slots: { children: ['control'] }, props: { width: ['14rem', '10rem'] } },
  'field-action': { kind: 'container', slots: { children: ['control', 'mark'] }, props: {} },
  // There is no Grid primitive. The first three are the utilities the site and the samples write by
  // hand. `fit` asks the container for room instead of the window.
  grid: { kind: 'container', slots: { children: ['block', 'container', 'control'] }, props: { columns: ['2', '3', 'sm:2', 'fit'] } },

  // Controls.
  button: {
    kind: 'control',
    props: { words: WORDS, variant: ['quiet', 'primary', 'bare'], size: OWN_SIZE, pending: ['no', 'yes'] },
    live: { pending: 'same' },
  },
  'icon-button': { kind: 'control', props: { size: ['inherit', 'icon-xs', 'icon', 'icon-lg'] } },
  input: {
    kind: 'control',
    props: { label: ['above', 'beside', 'none'], words: WORDS, size: OWN_SIZE, message: ['none', 'helper', 'error'] },
    live: { message: 'grows' },
  },
  select: {
    kind: 'control',
    props: { label: ['above', 'beside', 'none'], words: WORDS, size: OWN_SIZE, value: ['short', 'long'], message: ['none', 'error'] },
    live: { value: 'same', message: 'grows' },
  },
  checkbox: { kind: 'control', props: { words: WORDS, checked: ['no', 'yes'] }, live: { checked: 'same' } },
  switch: { kind: 'control', props: { words: WORDS, checked: ['no', 'yes'] }, live: { checked: 'same' } },
  'segmented-control': { kind: 'control', props: { label: ['hidden', 'shown'], value: ['a', 'b'] }, live: { value: 'same' } },
  'radio-group': { kind: 'control', props: { words: WORDS, value: ['a', 'b'] }, live: { value: 'same' } },
  'time-range': { kind: 'control', props: {} },
  'filter-bar': { kind: 'control', props: { filters: ['two', 'none', 'many'] }, live: { filters: 'grows' } },
  pagination: { kind: 'control', props: { page: ['1', '7', '12'] }, live: { page: 'same' } },
  tabs: { kind: 'control', props: { variant: ['merged', 'underline', 'segmented'], value: ['a', 'b'] }, live: { value: 'same' } },

  // Marks.
  badge: { kind: 'mark', props: { words: WORDS } },
  tag: { kind: 'mark', props: { words: WORDS } },
  'id-chip': { kind: 'mark', props: { label: ['none', 'shown'] } },
  'status-mark': { kind: 'mark', props: { state: ['pass', 'fail', 'warn'] }, live: { state: 'same' } },
  'delta-value': { kind: 'mark', props: { size: ['small', 'major'] }, live: { size: 'same' } },
  freshness: { kind: 'mark', props: { state: ['fresh', 'stale'] }, live: { state: 'same' } },
  avatar: { kind: 'mark', props: { size: ['md', 'sm', 'lg'] } },
  spinner: { kind: 'mark', props: {} },
  text: { kind: 'mark', props: { words: WORDS } },
  heading: { kind: 'mark', props: { words: WORDS } },

  // Blocks.
  'stat-card': {
    kind: 'block',
    props: { words: WORDS, appearance: ['boxed', 'quiet'], value: ['1,118', '1,994', '1,284,003'] },
    live: { value: 'same' },
  },
  metadata: { kind: 'block', props: { words: WORDS } },
  table: { kind: 'block', props: { words: WORDS, appearance: ['grid', 'quiet'], rows: ['3', '0'] }, live: { rows: 'grows' } },
  'item-list': { kind: 'block', props: { words: WORDS, state: ['none', 'danger'], actions: ['one', 'two', 'none'] }, live: { state: 'grows' } },
  note: { kind: 'block', props: { words: WORDS } },
  empty: { kind: 'block', slots: { action: ['control'] }, props: { words: WORDS } },
  progress: { kind: 'block', props: { value: ['9', '48', '100'] }, live: { value: 'same' } },
  sparkline: { kind: 'block', props: {} },
  'heat-grid': { kind: 'block', props: {} },
  'box-plot': { kind: 'block', props: {} },
  'rank-chart': { kind: 'block', props: {} },
  'dumbbell-chart': { kind: 'block', props: {} },
  'waterfall-chart': { kind: 'block', props: {} },
  'funnel-chart': { kind: 'block', props: {} },
  'sankey-chart': { kind: 'block', props: {} },
  treemap: { kind: 'block', props: {} },
  'slope-chart': { kind: 'block', props: {} },
  'calendar-grid': { kind: 'block', props: {} },
  resource: { kind: 'block', props: { state: ['ready', 'loading', 'failed', 'stale'] }, live: { state: 'grows' } },
  'page-state': { kind: 'block', props: { words: WORDS, intent: ['none', 'danger', 'success'] }, live: { intent: 'grows' } },
  prose: { kind: 'block', props: { words: WORDS } },
} as const satisfies Record<string, PartSpec>;

export type PartName = keyof typeof parts;
export const PARTS: Readonly<Record<PartName, PartSpec>> = parts;
export const PART_NAMES = Object.keys(parts) as PartName[];
export const namesOf = (kinds: readonly Kind[]) => PART_NAMES.filter((name) => kinds.includes(PARTS[name].kind));

export interface SceneNode {
  /** Stable for the life of a walk, so a finding on one step can be compared with the last. */
  id: string;
  part: PartName;
  /** Only what differs from the default. */
  props: Record<string, string>;
  slots: Record<string, SceneNode[]>;
}

/** `full` is the page's own width. The other two are a panel and a sidebar, in CSS pixels. */
export const PANES = ['full', '416', '240'] as const satisfies readonly Pane[];
export type Pane = 'full' | `${number}`;

export interface Scene {
  pane: Pane;
  root: SceneNode;
}

/** A value, or the part's default. */
export const valueOf = (node: SceneNode, prop: string): string => node.props[prop] ?? PARTS[node.part].props[prop]?.[0] ?? '';
