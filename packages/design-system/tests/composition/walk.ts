/**
 * A deterministic random walk over scenes, and the shrinker that takes one back to its cause.
 *
 * Every step is **one edit**, drawn from a seeded generator, so the same seed is the same walk on
 * every machine. That is what makes a finding attributable: if it is there after an edit and was not
 * there before it, the edit is what brought it.
 */

import { PANES, PARTS, namesOf, type PartName, type Scene, type SceneNode } from './vocabulary.ts';

export type Random = () => number;

/** mulberry32. */
export function seeded(seed: number): Random {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const pick = <T>(random: Random, from: readonly T[]): T => from[Math.floor(random() * from.length)]!;

export interface Placed {
  node: SceneNode;
  parent: SceneNode | null;
  slot: string;
  index: number;
  depth: number;
}

export function placed(root: SceneNode): Placed[] {
  const out: Placed[] = [];
  const visit = (node: SceneNode, parent: SceneNode | null, slot: string, index: number, depth: number) => {
    out.push({ node, parent, slot, index, depth });
    for (const [name, children] of Object.entries(node.slots)) children.forEach((child, at) => visit(child, node, name, at, depth + 1));
  };
  visit(root, null, '', 0, 0);
  return out;
}

export const copy = (scene: Scene): Scene => structuredClone(scene);
export const find = (scene: Scene, id: string): Placed | undefined => placed(scene.root).find((at) => at.node.id === id);

const MAX_NODES = 16;
const MAX_DEPTH = 5;

/** A part with a few props moved off their defaults. */
function draw(random: Random, part: PartName, id: string): SceneNode {
  const spec = PARTS[part];
  const props: Record<string, string> = {};
  for (const [prop, values] of Object.entries(spec.props)) {
    const value = random() < 0.3 ? pick(random, values) : values[0];
    if (value !== values[0]) props[prop] = value;
  }
  const slots = Object.fromEntries(Object.keys(spec.slots ?? {}).map((slot) => [slot, [] as SceneNode[]]));
  return { id, part, props, slots };
}

/** What an edit did, in words a reader of a report can follow. */
export interface Step {
  edit: string;
  scene: Scene;
}

/** Half of what is added goes where the last thing went, or no line would ever hold more than two things. */
const STAY = 0.5;

interface Where { host?: string }

function edit(random: Random, before: Scene, nextId: () => string, where: Where): Step | null {
  const scene = copy(before);
  const all = placed(scene.root);
  const roll = random();
  // Add. Most of a walk, until the scene is full.
  if (roll < (all.length < MAX_NODES ? 0.55 : 0)) {
    const hosts = all.filter((at) => at.depth < MAX_DEPTH && Object.keys(at.node.slots).length > 0);
    const stay = random() < STAY ? hosts.find((at) => at.node.id === where.host) : undefined;
    const host = (stay ?? pick(random, hosts)).node;
    where.host = host.id;
    const slot = pick(random, Object.keys(host.slots));
    const kinds = PARTS[host.part].slots![slot]!;
    // The kind first and then the part, so that a kind with many parts is not drawn more often.
    const part = pick(random, namesOf([pick(random, kinds)]));
    const into = host.slots[slot]!;
    into.splice(Math.floor(random() * (into.length + 1)), 0, draw(random, part, nextId()));
    return { edit: `add ${part} to ${host.part}`, scene };
  }
  if (roll < 0.62) {
    // Wrap one thing in a container that may hold it.
    const at = pick(random, all);
    if (!at.parent || at.depth >= MAX_DEPTH) return null;
    const kind = PARTS[at.node.part].kind;
    const wrappers = namesOf(['container']).filter((name) => PARTS[name].slots!.children?.includes(kind));
    if (!PARTS[at.parent.part].slots![at.slot]!.includes('container')) return null;
    const wrapper = draw(random, pick(random, wrappers), nextId());
    wrapper.slots.children!.push(at.node);
    at.parent.slots[at.slot]![at.index] = wrapper;
    return { edit: `wrap ${at.node.part} in ${wrapper.part}`, scene };
  }
  if (roll < 0.7) {
    const at = pick(random, all);
    if (!at.parent) return null;
    at.parent.slots[at.slot]!.splice(at.index, 1);
    return { edit: `remove ${at.node.part} from ${at.parent.part}`, scene };
  }
  if (roll < 0.93) {
    const { node } = pick(random, all);
    const props = Object.entries(PARTS[node.part].props);
    if (props.length === 0) return null;
    const [prop, values] = pick(random, props);
    const value = pick(random, values);
    if (value === values[0]) delete node.props[prop];
    else node.props[prop] = value;
    return { edit: `set ${node.part} ${prop} to ${value}`, scene };
  }
  scene.pane = pick(random, PANES);
  return { edit: `make the pane ${scene.pane}`, scene };
}

/**
 * The scenes a seed visits, in order. It starts from an empty column, which is what a page is, or from
 * one that holds `begin`, for a rule about something a walk seldom comes to by itself.
 */
export function walk(seed: number, steps: number, begin?: Pick<SceneNode, 'part' | 'props'>): Step[] {
  const random = seeded(seed);
  let made = 0;
  const nextId = () => `n${++made}`;
  let scene: Scene = { pane: 'full', root: { id: nextId(), part: 'stack', props: {}, slots: { children: [] } } };
  const out: Step[] = [];
  const where: Where = {};
  if (begin) {
    const first = draw(random, begin.part, nextId());
    Object.assign(first.props, begin.props);
    scene.root.slots.children!.push(first);
    where.host = first.id;
  }
  while (out.length < steps) {
    const step = edit(random, scene, nextId, where);
    if (!step) continue;
    out.push(step);
    scene = step.scene;
  }
  return out;
}

/** Every scene one simplification away, the biggest simplifications first. */
function simpler(scene: Scene): Scene[] {
  const out: Scene[] = [];
  const change = (apply: (next: Scene) => void) => {
    const next = copy(scene);
    apply(next);
    out.push(next);
  };
  if (scene.pane !== 'full') change((next) => { next.pane = 'full'; });
  const all = placed(scene.root);
  for (const { node, parent } of all) {
    if (!parent) continue;
    // Make this node the whole scene.
    if (PARTS[node.part].kind === 'container') change((next) => { next.root = find(next, node.id)!.node; });
  }
  for (const { node, parent, slot, index } of all) {
    if (!parent) continue;
    change((next) => { find(next, parent.id)!.node.slots[slot]!.splice(index, 1); });
    const held = Object.values(node.slots).flat();
    const accepts = PARTS[parent.part].slots![slot]!;
    if (held.length > 0 && held.every((child) => accepts.includes(PARTS[child.part].kind))) {
      change((next) => {
        const at = find(next, node.id)!;
        at.parent!.slots[slot]!.splice(index, 1, ...Object.values(at.node.slots).flat());
      });
    }
  }
  // Swap it for something plainer. What is still itself in a shrunk scene has to be.
  for (const { node, parent, slot } of all) {
    if (!parent) continue;
    const accepts = PARTS[parent.part].slots![slot]!;
    const plain: PartName[] = PARTS[node.part].kind === 'container' ? ['stack'] : ['text', 'button'];
    const to = plain.find((part) => accepts.includes(PARTS[part].kind));
    if (!to || plain.indexOf(node.part) !== -1 && plain.indexOf(node.part) <= plain.indexOf(to)) continue;
    change((next) => {
      const at = find(next, node.id)!.node;
      const held = Object.values(at.slots).flat();
      Object.assign(at, { part: to, props: {}, slots: to === 'stack' ? { children: held } : {} });
    });
  }
  for (const { node } of all) for (const prop of Object.keys(node.props)) change((next) => { delete find(next, node.id)!.node.props[prop]; });
  return out;
}

/** The smallest scene, by these simplifications, that still has the finding. */
export async function shrink(scene: Scene, holds: (candidate: Scene) => Promise<boolean>): Promise<Scene> {
  let best = scene;
  for (;;) {
    let next: Scene | null = null;
    for (const candidate of simpler(best)) if (await holds(candidate)) { next = candidate; break; }
    if (!next) return best;
    best = next;
  }
}

/** A scene as one line: `stack > [button(words=long), card > [text]]`. Two scenes that read the same are the same. */
export function describe(node: SceneNode): string {
  const props = Object.entries(node.props).sort(([a], [b]) => a.localeCompare(b)).map(([prop, value]) => `${prop}=${value}`);
  const slots = Object.entries(node.slots).filter(([, held]) => held.length > 0)
    .map(([slot, held]) => `${slot === 'children' ? '' : `${slot}: `}[${held.map(describe).join(', ')}]`);
  return `${node.part}${props.length ? `(${props.join(' ')})` : ''}${slots.length ? ` > ${slots.join(' ')}` : ''}`;
}
