import { compareText } from './format';
/**
 * A dependency graph, and the circle that draws it.
 *
 * Things, the group each is in, and what uses what. The circle puts every thing on a rim beside the
 * others of its group and bundles the links through the middle, after Holten's hierarchical edge
 * bundling (2006): a link leaves through its own group's point and arrives through the other's, so
 * links between the same two groups run together.
 *
 * Pure data, no React: the same graph always gives the same coordinates, to a hundredth of a unit.
 */

/** One thing on the rim: a file, a module, a package. */
export interface DependencyNode {
  /** Unique across the graph's nodes and groups. */
  id: string;
  /** Shown on the rim. Default: the id. */
  label?: string;
  /** The id of the group it is in. */
  group?: string;
}

/** A set of nodes that sit together on the rim: a namespace, a folder, a team. */
export interface DependencyGroup {
  /** Unique across the graph's nodes and groups. */
  id: string;
  /** Shown as the group's heading. Default: the id. */
  label?: string;
}

/** `from` uses `to`. */
export interface DependencyEdge {
  from: string;
  to: string;
  /** How much is used, such as a count of types. Thickens the line. Default 1. */
  weight?: number;
  /** Nothing has confirmed this link. Drawn dashed. */
  inferred?: boolean;
}

export interface DependencyGraph {
  nodes: readonly DependencyNode[];
  /** The groups in the order they go round. One that is only named by a node comes after these. */
  groups?: readonly DependencyGroup[];
  /** An edge to itself, or to something not in `nodes`, is left out. Two with the same ends are one. */
  edges: readonly DependencyEdge[];
}

/** One label on the rim. A group's heading comes before its nodes. */
export interface DependencyCircleSlot {
  id: string;
  label: string;
  kind: 'node' | 'group';
  /** The group a node is in, or the heading's own id. */
  group?: string;
  /** Degrees clockwise from twelve o'clock. */
  angle: number;
}

export interface DependencyCircleLink {
  from: string;
  to: string;
  weight: number;
  inferred: boolean;
  /** Each end uses the other. */
  mutual: boolean;
  /** SVG path, from the user to the used. */
  path: string;
  /** SVG path of the arrowhead at `to`. */
  arrow: string;
}

export interface DependencyCircleLayout {
  /** Distance from the centre to the rim. The centre is 0, 0. */
  radius: number;
  slots: DependencyCircleSlot[];
  /** One arc of the rim for each group, as an SVG path. */
  arcs: { group: string; path: string }[];
  links: DependencyCircleLink[];
}

const LABEL_PITCH = 26;
const MIN_RADIUS = 110;
/** How far inside the rim a link ends, and where its arrowhead starts. */
const INSET = 7;
const ARROW = 12;

const key = (from: string, to: string) => `${from}\u0000${to}`;
const round = (value: number) => {
  const rounded = Math.round(value * 100) / 100;
  return rounded === 0 ? 0 : rounded;
};

/** How thick to draw a link. One more thing used is worth less than the one before it: 1 is 1 wide, 8 is 2.2, 64 is 3.4. */
export const linkThickness = (weight: number) => round(1 + Math.min(3, Math.log2(Math.max(1, weight)) * 0.4));

/** The point at `angle` degrees clockwise from twelve o'clock. */
export function circlePoint(angle: number, radius: number): { x: number; y: number } {
  const radians = (angle * Math.PI) / 180;
  return { x: round(radius * Math.sin(radians)), y: round(-radius * Math.cos(radians)) };
}

const at = (angle: number, radius: number) => {
  const { x, y } = circlePoint(angle, radius);
  return `${x} ${y}`;
};

/** The links that are drawn: known ends, no loops, one for each pair. */
function drawnEdges({ nodes, edges }: DependencyGraph): Required<DependencyEdge>[] {
  const known = new Set(nodes.map((node) => node.id));
  const byEnds = new Map<string, Required<DependencyEdge>>();
  for (const { from, to, weight = 1, inferred = false } of edges) {
    if (from === to || !known.has(from) || !known.has(to)) continue;
    const seen = byEnds.get(key(from, to));
    // One confirmed sighting confirms the pair.
    byEnds.set(key(from, to), { from, to, weight: (seen?.weight ?? 0) + weight, inferred: inferred && (seen?.inferred ?? true) });
  }
  return [...byEnds.values()];
}

/** The graph's nodes by group, in the order they go round. Nodes in no group come last, under `undefined`. */
function byGroup({ nodes, groups = [] }: DependencyGraph) {
  const order = new Map<string | undefined, { label: string; nodes: DependencyNode[] }>();
  for (const group of groups) order.set(group.id, { label: group.label ?? group.id, nodes: [] });
  const loose: DependencyNode[] = [];
  for (const node of nodes) {
    if (node.group === undefined) {
      loose.push(node);
      continue;
    }
    const group = order.get(node.group) ?? { label: node.group, nodes: [] };
    group.nodes.push(node);
    order.set(node.group, group);
  }
  if (loose.length) order.set(undefined, { label: '', nodes: loose });
  return [...order].filter(([, group]) => group.nodes.length > 0);
}

/** Places a dependency graph on a circle: labels, group arcs and bundled links. */
export function layoutDependencyCircle(graph: DependencyGraph): DependencyCircleLayout {
  const slots: DependencyCircleSlot[] = [];
  for (const [id, group] of byGroup(graph)) {
    if (id !== undefined) slots.push({ id, label: group.label, kind: 'group', group: id, angle: 0 });
    for (const node of group.nodes) slots.push({ id: node.id, label: node.label ?? node.id, kind: 'node', group: id, angle: 0 });
  }
  if (!slots.length) return { radius: MIN_RADIUS, slots, arcs: [], links: [] };

  const step = 360 / slots.length;
  slots.forEach((slot, index) => { slot.angle = round(index * step); });
  const radius = round(Math.max(MIN_RADIUS, (slots.length * LABEL_PITCH) / (2 * Math.PI)));

  const placed = new Map(slots.filter((slot) => slot.kind === 'node').map((slot) => [slot.id, slot]));
  const spans = new Map<string, { from: number; to: number }>();
  for (const { group, angle } of placed.values()) {
    if (group === undefined) continue;
    const span = spans.get(group);
    if (span) span.to = angle;
    else spans.set(group, { from: angle, to: angle });
  }

  const arcs = [...spans].map(([group, span]) => {
    const start = span.from - step * 0.4;
    const end = span.to + step * 0.4;
    return { group, path: `M${at(start, radius)}A${radius} ${radius} 0 ${end - start > 180 ? 1 : 0} 1 ${at(end, radius)}` };
  });

  const gate = ({ group, angle }: DependencyCircleSlot) => {
    const span = group === undefined ? undefined : spans.get(group);
    return at(span ? (span.from + span.to) / 2 : angle, radius * 0.42);
  };

  const edges = drawnEdges(graph);
  const drawn = new Set(edges.map((edge) => key(edge.from, edge.to)));
  const links = edges.map((edge): DependencyCircleLink => {
    const from = placed.get(edge.from)!;
    const to = placed.get(edge.to)!;
    const start = at(from.angle, radius - INSET);
    const end = at(to.angle, radius - INSET);
    const inside = from.group !== undefined && from.group === to.group;
    // Inside a group: a shallow bow, deeper the further apart. Between groups: through both gates.
    const bend = inside
      ? `Q${at((from.angle + to.angle) / 2, radius * Math.max(0.35, 0.86 - (Math.abs(from.angle - to.angle) / 360) * 1.6))}`
      : `C${gate(from)} ${gate(to)}`;
    // The arrowhead is a triangle on the rim that points outwards, at the thing that is used.
    const half = (Math.atan2(4.5, radius - INSET - ARROW) * 180) / Math.PI;
    return {
      ...edge,
      mutual: drawn.has(key(edge.to, edge.from)),
      path: `M${start}${bend} ${end}`,
      arrow: `M${end}L${at(to.angle - half, radius - INSET - ARROW)}L${at(to.angle + half, radius - INSET - ARROW)}Z`,
    };
  });

  return { radius, slots, arcs, links };
}

/** What is at the other end of a node's links in one direction. */
export interface DependencyNeighbour {
  id: string;
  label: string;
  weight: number;
  inferred: boolean;
  /** Each uses the other, so it is a neighbour on both sides. */
  mutual: boolean;
}

export interface DependencyNeighbourhood {
  node: { id: string; label: string; group?: string };
  /** What the node uses, the most used first. */
  uses: DependencyNeighbour[];
  /** What uses the node, the most first. */
  usedBy: DependencyNeighbour[];
}

/** One node and what is a single link away from it, or `undefined` when the graph has no such node. */
export function dependencyNeighbours(graph: DependencyGraph, id: string, locale?: string): DependencyNeighbourhood | undefined {
  const byLabel = compareText(locale);
  const nodes = new Map(graph.nodes.map((node) => [node.id, node]));
  const node = nodes.get(id);
  if (!node) return undefined;
  const edges = drawnEdges(graph);
  const side = (near: 'from' | 'to', far: 'from' | 'to') => {
    const across = new Set(edges.filter((edge) => edge[far] === id).map((edge) => edge[near]));
    return edges
      .filter((edge) => edge[near] === id)
      .map((edge): DependencyNeighbour => ({ id: edge[far], label: nodes.get(edge[far])!.label ?? edge[far], weight: edge.weight, inferred: edge.inferred, mutual: across.has(edge[far]) }))
      .sort((a, b) => b.weight - a.weight || byLabel(a.label, b.label));
  };
  const group = node.group === undefined ? undefined : (graph.groups?.find((entry) => entry.id === node.group)?.label ?? node.group);
  return { node: { id, label: node.label ?? id, ...(group === undefined ? {} : { group }) }, uses: side('from', 'to'), usedBy: side('to', 'from') };
}

/** `down`: a layer may use any layer under it. `next`: only the one right under it. */
export type DependencyLayerRule = 'down' | 'next';

export interface DependencyLayer {
  id: string;
  label: string;
  /** How many nodes are in it. */
  count: number;
  /** How many links go down across the line under this layer. */
  crossing: number;
}

/** The links from one layer to another that the rule does not allow. */
export interface DependencyLayerBreak {
  from: DependencyLayer;
  to: DependencyLayer;
  links: { from: DependencyNode; to: DependencyNode; inferred: boolean }[];
}

export interface DependencyLayersResult {
  layers: DependencyLayer[];
  breaks: DependencyLayerBreak[];
  /** Nodes that are in none of the layers. Nothing is known about their links. */
  outside: number;
}

/** Checks a graph against layers, the top one first. Links inside a layer are always allowed. */
export function dependencyLayers(graph: DependencyGraph, order?: readonly string[], rule: DependencyLayerRule = 'down'): DependencyLayersResult {
  const groups = new Map(byGroup(graph).flatMap(([id, group]) => (id === undefined ? [] : [[id, group] as const])));
  // A group with nothing in it is still a layer: leaving it out would put the ones on each side of it next to each other.
  const layers = (order ?? [...new Set([...(graph.groups ?? []).map((group) => group.id), ...groups.keys()])]).map((id): DependencyLayer => {
    const label = groups.get(id)?.label ?? graph.groups?.find((group) => group.id === id)?.label ?? id;
    return { id, label, count: groups.get(id)?.nodes.length ?? 0, crossing: 0 };
  });
  const level = new Map(layers.map((layer, index) => [layer.id, index]));
  const nodes = new Map(graph.nodes.map((node) => [node.id, node]));
  const levelOf = (node: DependencyNode) => (node.group === undefined ? undefined : level.get(node.group));
  const breaks = new Map<string, DependencyLayerBreak>();
  for (const edge of drawnEdges(graph)) {
    const from = nodes.get(edge.from)!;
    const to = nodes.get(edge.to)!;
    const above = levelOf(from);
    const below = levelOf(to);
    if (above === undefined || below === undefined || above === below) continue;
    for (let line = above; line < below; line += 1) layers[line]!.crossing += 1;
    if (rule === 'next' ? below === above + 1 : below > above) continue;
    const found = breaks.get(key(from.group!, to.group!)) ?? { from: layers[above]!, to: layers[below]!, links: [] };
    found.links.push({ from, to, inferred: edge.inferred });
    breaks.set(key(from.group!, to.group!), found);
  }
  return { layers, breaks: [...breaks.values()], outside: graph.nodes.filter((node) => levelOf(node) === undefined).length };
}
