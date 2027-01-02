/** Where the names and the bands of a flow go. Pure, so it is tested on flows nobody drew. */

export interface Flow {
  from: string;
  to: string;
  value: number;
}

export interface FlowNode {
  name: string;
  /** From the left, one further than the furthest of what comes into it. */
  column: number;
  /** What comes in or what goes out, the larger of the two. */
  value: number;
  y: number;
  height: number;
  /** Bands into it and out of it, the largest first. */
  into: FlowBand[];
  out: FlowBand[];
}

export interface FlowBand {
  from: FlowNode;
  to: FlowNode;
  value: number;
  /** Its top at each end, and how thick it is. */
  y0: number;
  y1: number;
  thick: number;
}

export interface FlowLayout {
  columns: FlowNode[][];
  /** The largest first. */
  bands: FlowBand[];
  /** How many were left out because they go back to an earlier step. */
  loops: number;
}

const sum = (bands: readonly FlowBand[]) => bands.reduce((total, { value }) => total + value, 0);
const middle = (node: FlowNode) => node.y + node.height / 2;

/** Moves the names of a column apart, in the order they are in, and back inside. They fit, because the scale is made to. */
function settle(column: FlowNode[], height: number, gap: number) {
  column.sort((a, b) => middle(a) - middle(b));
  let top = 0;
  for (const node of column) {
    node.y = Math.max(node.y, top);
    top = node.y + node.height + gap;
  }
  let bottom = height;
  for (const node of [...column].reverse()) {
    node.y = Math.min(node.y, bottom - node.height);
    bottom = node.y - gap;
  }
}

/**
 * Names in columns, so that every flow goes to the right, each as high as what goes through it. A name is moved towards
 * what it is joined to, a few times over, which is what keeps the bands from crossing where they do not have to.
 */
export function layOutFlows(flows: readonly Flow[], height: number, apart: number): FlowLayout {
  const nodes = new Map<string, FlowNode>();
  const nodeOf = (name: string) => {
    const known = nodes.get(name) ?? { name, column: 0, value: 0, y: 0, height: 0, into: [], out: [] };
    nodes.set(name, known);
    return known;
  };
  // In the order they are given, which is the order they start from.
  // Two between the same names are one flow.
  const between = new Map<string, Flow>();
  for (const { from, to, value } of flows) {
    if (!(value > 0) || !Number.isFinite(value)) continue;
    if (from !== to) [nodeOf(from), nodeOf(to)];
    const key = JSON.stringify([from, to]);
    between.set(key, { from, to, value: value + (between.get(key)?.value ?? 0) });
  }

  const leads = (from: FlowNode, to: FlowNode, seen = new Set<FlowNode>()): boolean => {
    if (from === to) return true;
    if (seen.has(from)) return false;
    seen.add(from);
    return from.out.some((band) => leads(band.to, to, seen));
  };
  const bands: FlowBand[] = [];
  let loops = 0;
  // The largest first, so that the one left out of a loop is the smallest.
  for (const flow of [...between.values()].sort((a, b) => b.value - a.value)) {
    const [from, to] = [nodeOf(flow.from), nodeOf(flow.to)];
    if (leads(to, from)) loops += 1;
    else {
      const band = { from, to, value: flow.value, y0: 0, y1: 0, thick: 0 };
      bands.push(band);
      from.out.push(band);
      to.into.push(band);
    }
  }

  const placed = new Map<FlowNode, number>();
  const columnOf = (node: FlowNode): number => {
    const known = placed.get(node) ?? node.into.reduce((furthest, band) => Math.max(furthest, columnOf(band.from) + 1), 0);
    placed.set(node, known);
    return known;
  };
  const columns: FlowNode[][] = [];
  // One that is only in a loop is joined to nothing.
  for (const node of nodes.values()) {
    if (node.into.length + node.out.length === 0) continue;
    node.value = Math.max(sum(node.into), sum(node.out));
    node.column = columnOf(node);
    (columns[node.column] ??= []).push(node);
  }
  if (columns.length === 0) return { columns, bands, loops };

  // A column of many names keeps at least half of its height for them.
  const most = Math.max(...columns.map((column) => column.length));
  const gap = Math.min(apart, most > 1 ? height / 2 / (most - 1) : apart);
  const scale = Math.min(...columns.map((column) => (height - gap * (column.length - 1)) / column.reduce((total, { value }) => total + value, 0)));
  for (const column of columns) {
    let y = 0;
    for (const node of column) {
      node.height = node.value * scale;
      node.y = y;
      y += node.height + gap;
    }
  }
  const towards = (node: FlowNode, joined: readonly FlowBand[], end: 'from' | 'to') => {
    if (joined.length > 0) node.y = joined.reduce((total, band) => total + middle(band[end]) * band.value, 0) / sum(joined) - node.height / 2;
  };
  for (let pass = 0; pass < 8; pass += 1) {
    for (const column of columns) {
      for (const node of column) towards(node, node.into, 'from');
      settle(column, height, gap);
    }
    for (const column of [...columns].reverse()) {
      for (const node of column) towards(node, node.out, 'to');
      settle(column, height, gap);
    }
  }
  for (const node of columns.flat()) {
    for (const [joined, end, at] of [[node.out, 'to', 'y0'], [node.into, 'from', 'y1']] as const) {
      let y = node.y;
      for (const band of [...joined].sort((a, b) => middle(a[end]) - middle(b[end]))) {
        band.thick = band.value * scale;
        band[at] = y;
        y += band.thick;
      }
      joined.sort((a, b) => b.value - a.value);
    }
  }
  return { columns, bands: bands.sort((a, b) => b.value - a.value), loops };
}
