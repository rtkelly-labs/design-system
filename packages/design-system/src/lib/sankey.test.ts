import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { layOutFlows } from './sankey';

const names = ['a', 'b', 'c', 'd', 'e', 'f', 'g'];
const flows = fc.array(fc.record({ from: fc.constantFrom(...names), to: fc.constantFrom(...names), value: fc.integer({ min: 0, max: 1000 }) }), { maxLength: 24 });

describe('layOutFlows', () => {
  it('puts a name to the right of everything that comes into it', () => {
    const { columns } = layOutFlows([{ from: 'a', to: 'c', value: 1 }, { from: 'a', to: 'b', value: 1 }, { from: 'b', to: 'c', value: 1 }], 100, 10);
    expect(columns.map((column) => column.map(({ name }) => name))).toEqual([['a'], ['b'], ['c']]);
  });
  it('leaves out the smallest of a loop, and says how many', () => {
    const { bands, loops } = layOutFlows([{ from: 'a', to: 'b', value: 2 }, { from: 'b', to: 'c', value: 9 }, { from: 'c', to: 'a', value: 5 }, { from: 'c', to: 'c', value: 50 }], 100, 10);
    expect(loops).toBe(2);
    expect(bands.map(({ from, to }) => from.name + to.name)).toEqual(['bc', 'ca']);
  });
  it('adds up two between the same names before it looks for the smallest of a loop', () => {
    const { bands, loops } = layOutFlows([{ from: 'a', to: 'b', value: 6 }, { from: 'b', to: 'a', value: 10 }, { from: 'a', to: 'b', value: 6 }], 100, 10);
    expect(loops).toBe(1);
    expect(bands.map(({ from, to, value }) => [from.name, to.name, value])).toEqual([['a', 'b', 12]]);
  });
  it('does not cross two bands that do not have to', () => {
    const { columns } = layOutFlows([{ from: 'a', to: 'y', value: 5 }, { from: 'b', to: 'x', value: 5 }], 100, 10);
    expect(columns.map((column) => column.map(({ name }) => name))).toEqual([['a', 'b'], ['y', 'x']]);
  });
  it('keeps every name inside and apart, every flow to the right, and every band within its names, whatever they are', async () => {
    await fc.assert(fc.property(flows, (given) => {
      const { columns, bands, loops } = layOutFlows(given, 300, 18);
      for (const column of columns) {
        column.forEach((node, i) => {
          expect(node.y).toBeGreaterThanOrEqual(-0.001);
          expect(node.y + node.height).toBeLessThanOrEqual(300.001);
          if (i > 0) expect(node.y).toBeGreaterThan(column[i - 1]!.y + column[i - 1]!.height);
        });
      }
      for (const { from, to, y0, y1, thick } of bands) {
        expect(to.column).toBeGreaterThan(from.column);
        for (const [node, y] of [[from, y0], [to, y1]] as const) {
          expect(y).toBeGreaterThanOrEqual(node.y - 0.001);
          expect(y + thick).toBeLessThanOrEqual(node.y + node.height + 0.001);
        }
      }
      const asked = given.filter(({ value }) => value > 0);
      if (loops === 0) expect(bands.reduce((sum, { value }) => sum + value, 0)).toBe(asked.reduce((sum, { value }) => sum + value, 0));
      expect(bands.length + loops).toBeLessThanOrEqual(asked.length);
    }));
  });
});
