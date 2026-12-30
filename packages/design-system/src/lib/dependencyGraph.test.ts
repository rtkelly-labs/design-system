import { describe, expect, it } from 'vitest';
import { generatorFiles } from '../stories/dependencyFixtures';
import { circlePoint, layoutDependencyCircle, type DependencyGraph } from './dependencyGraph';

const graph: DependencyGraph = {
  groups: [{ id: 'g1', label: 'First' }, { id: 'empty' }],
  nodes: [{ id: 'loose' }, { id: 'b', group: 'g2' }, { id: 'a', group: 'g1', label: 'A' }, { id: 'c', group: 'g1' }],
  edges: [
    { from: 'a', to: 'b', weight: 2, inferred: true },
    { from: 'b', to: 'a' },
    { from: 'a', to: 'c', inferred: true },
  ],
};
const link = (layout: ReturnType<typeof layoutDependencyCircle>, from: string, to: string) => layout.links.find((l) => l.from === from && l.to === to)!;

describe('layoutDependencyCircle', () => {
  it('puts each heading before its nodes: declared groups, then named ones, then loose nodes', () => {
    const { slots, arcs } = layoutDependencyCircle(graph);
    expect(slots.map((slot) => `${slot.kind} ${slot.label}`)).toEqual(['group First', 'node A', 'node c', 'group g2', 'node b', 'node loose']);
    expect(slots.map((slot) => slot.angle)).toEqual([0, 60, 120, 180, 240, 300]);
    // A group with nothing in it has no heading and no arc, and loose nodes are in no arc.
    expect(arcs.map((arc) => arc.group)).toEqual(['g1', 'g2']);
  });

  it('marks links that go both ways, on both', () => {
    const layout = layoutDependencyCircle(graph);
    expect(link(layout, 'a', 'b').mutual).toBe(true);
    expect(link(layout, 'b', 'a').mutual).toBe(true);
    expect(link(layout, 'a', 'c').mutual).toBe(false);
  });

  it('joins links with the same ends: weights add up, and one confirmed sighting confirms it', () => {
    const layout = layoutDependencyCircle({ ...graph, edges: [...graph.edges, { from: 'a', to: 'b' }, { from: 'a', to: 'c', inferred: true }] });
    expect(link(layout, 'a', 'b')).toMatchObject({ weight: 3, inferred: false });
    expect(link(layout, 'a', 'c')).toMatchObject({ weight: 2, inferred: true });
  });

  it('leaves out loops and links to things it was not given', () => {
    const { links } = layoutDependencyCircle({ nodes: [{ id: 'a' }], edges: [{ from: 'a', to: 'a' }, { from: 'a', to: 'gone' }, { from: 'gone', to: 'a' }] });
    expect(links).toEqual([]);
  });

  it('starts each link at the user and ends it at the used, inside the rim', () => {
    const { links, slots, radius } = layoutDependencyCircle(graph);
    for (const { from, to, path, arrow } of links) {
      const end = (id: string) => { const { x, y } = circlePoint(slots.find((slot) => slot.kind === 'node' && slot.id === id)!.angle, radius - 7); return `${x} ${y}`; };
      expect(path.startsWith(`M${end(from)}`)).toBe(true);
      expect(path.endsWith(` ${end(to)}`)).toBe(true);
      expect(arrow.startsWith(`M${end(to)}L`)).toBe(true);
    }
  });

  it('grows the rim so that labels keep their distance', () => {
    const { slots, radius } = layoutDependencyCircle(generatorFiles);
    expect((2 * Math.PI * radius) / slots.length).toBeGreaterThanOrEqual(25.9);
    expect(layoutDependencyCircle({ nodes: [{ id: 'a' }], edges: [] }).radius).toBe(110);
  });

  it('has nothing to place in an empty graph', () => {
    expect(layoutDependencyCircle({ nodes: [], edges: [] })).toMatchObject({ slots: [], arcs: [], links: [] });
  });

  it('draws the real codebase whole, with its two pairs that use each other', () => {
    const { slots, links } = layoutDependencyCircle(generatorFiles);
    expect(slots.filter((slot) => slot.kind === 'node')).toHaveLength(35);
    expect(links).toHaveLength(120);
    expect(links.filter((l) => l.mutual && l.from < l.to).map((l) => `${l.from} ${l.to}`)).toEqual(['BatchReadComponent CodeEmitter', 'CompoundBuffers LeafColumns']);
  });
});
