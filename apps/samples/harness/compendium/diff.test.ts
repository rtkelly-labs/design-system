import assert from 'node:assert/strict';
import { test } from 'node:test';

import { colourCause, compareInventories, significance } from './diff.ts';
import type { ElementRecord } from './inventory.ts';

const VIEW = { width: 1280, height: 800 };
const NONE = { bw: '', bc: '', sh: '', bg: '', fg: '', fw: '', tt: '', fs: '' };
const el = (p: string, r: ElementRecord['r'], s: Partial<ElementRecord['s']> = {}): ElementRecord => ({
  p,
  l: p,
  r,
  s: { ...NONE, ...s },
  f: 0,
});

/** A box; built with a call so a fixture never reads as a CSS attribute selector. */
const at = (x: number, y: number, w: number, h: number): ElementRecord['r'] => [x, y, w, h];

const page: ElementRecord[] = [
  el('main:1', at(0, 0, 1280, 800), { bg: 'rgb(255, 255, 255)' }),
  el('main:1>button[button]:1', at(20, 20, 120, 52), { bw: '2 2 2 2', bc: 'rgb(0, 0, 0)', sh: 'rgb(0, 0, 0) 4px 4px 0px 0px' }),
  el('main:1>div:1', at(20, 100, 400, 300), { bw: '2 2 2 2', bc: 'rgb(0, 0, 0)' }),
];

test('a root compared with itself has no changes', () => {
  const result = compareInventories(page, structuredClone(page), VIEW);
  assert.equal(result.changes.length, 0);
  assert.equal(result.share, 0);
  assert.equal(result.significance, 'noise');
});

test('a shadow removed is a restyle counted on its frame only, not the whole box', () => {
  const candidate = structuredClone(page);
  candidate[1]!.s.sh = '';
  const result = compareInventories(page, candidate, VIEW);
  assert.equal(result.changes.length, 1);
  assert.equal(result.changes[0]!.kind, 'restyled');
  assert.deepEqual(result.changes[0]!.props, [{ prop: 'sh', before: 'rgb(0, 0, 0) 4px 4px 0px 0px', after: 'none' }]);
  // 120×52 frame at 8px cells: well under the box's own 16×7 = 112 cells.
  assert.ok(result.changes[0]!.cells < 112);
});

test('moving without changing is reflow: listed, but it adds nothing to the share', () => {
  const candidate = structuredClone(page);
  candidate[2]!.r = [20, 84, 400, 300];
  const result = compareInventories(page, candidate, VIEW);
  assert.equal(result.counts.moved, 1);
  assert.equal(result.share, 0);
});

test('a container that grows 16px counts the 16px strip, not its whole area', () => {
  const candidate = structuredClone(page);
  candidate[0]!.r = [0, 0, 1280, 816];
  const result = compareInventories(page, candidate, { width: 1280, height: 1000 });
  assert.equal(result.changes[0]!.kind, 'resized');
  assert.equal(result.changes[0]!.cells, (1280 / 8) * 2);
});

test('the order is the same whatever order the elements were captured in', () => {
  const candidate = structuredClone(page);
  candidate[1]!.s.sh = '';
  candidate[2]!.s.bg = 'rgb(250, 200, 0)';
  const a = compareInventories(page, candidate, VIEW);
  const b = compareInventories([...page].reverse(), [...candidate].reverse(), VIEW);
  assert.deepEqual(a, b);
  assert.equal(a.changes[0]!.path, 'main:1>div:1', 'the larger change ranks first');
});

test('similar changes collapse into one group', () => {
  const root = [0, 1, 2, 3].map((i) => el(`li:${i + 1}`, at(0, i * 60, 200, 50), { sh: 'rgb(0, 0, 0) 4px 4px 0px 0px' }));
  const candidate = root.map((e) => ({ ...e, s: { ...e.s, sh: '' } }));
  const result = compareInventories(root, candidate, VIEW);
  assert.equal(result.groups.length, 1);
  assert.equal(result.groups[0]!.count, 4);
});

test('a shadow that paints nothing is no shadow', () => {
  const candidate = structuredClone(page);
  candidate[2]!.s.sh = 'rgba(0, 0, 0, 0) 0px 0px 0px 0px, rgba(0, 0, 0, 0) 0px 0px 0px 0px';
  assert.equal(compareInventories(page, candidate, VIEW).changes.length, 0);
});

test('a container that resized because its content changed is reflow; the content carries the change', () => {
  const root = [el('main:1', at(0, 0, 1280, 800)), el('main:1>button:1', at(20, 20, 120, 52), { bw: '2 2 2 2' })];
  const candidate = [el('main:1', at(0, 0, 1280, 788)), el('main:1>button:1', at(20, 20, 120, 40), { bw: '2 2 2 2' })];
  const result = compareInventories(root, candidate, VIEW);
  assert.equal(result.counts.resized, 1);
  assert.equal(result.counts.moved, 1);
  assert.equal(result.changes[0]!.path, 'main:1>button:1');
});

test('bands are the design system defaults', () => {
  assert.equal(significance(0.019), 'noise');
  assert.equal(significance(0.02), 'notable');
  assert.equal(significance(0.1), 'major');
});

test('a token that changes value is one cause, grouped by the token however many colours show it', () => {
  const button = (bg: string, roles: string[]): ElementRecord => ({
    ...el('main:1>button[button]:1', at(20, 20, 120, 40), { bg }),
    c: 'button',
    t: { bg: roles },
  });
  const chip = (bg: string, roles: string[]): ElementRecord => ({
    ...el('main:1>span[badge]:1', at(200, 20, 60, 20), { bg }),
    c: 'badge',
    t: { bg: roles },
  });
  // #504's shape: sketch's accent.secondary went from green to violet.
  const root = [button('rgb(0, 107, 46)', ['accent-secondary', 'intent-success', 'palette-green']), chip('rgb(0, 107, 46)', ['accent-secondary', 'intent-success', 'palette-green'])];
  const cand = [button('rgb(125, 0, 244)', ['accent-secondary', 'palette-violet']), chip('rgb(125, 0, 244)', ['accent-secondary', 'palette-violet'])];
  const c = compareInventories(root, cand, { width: 400, height: 100 });
  assert.equal(c.groups.length, 1);
  assert.deepEqual([c.groups[0]!.cause, c.groups[0]!.token, c.groups[0]!.count], ['value', 'accent-secondary', 2]);
  assert.deepEqual(c.changes.map((x) => x.slot).sort(), ['badge', 'button']);
});

test('colour causes: a switch, off-token, derived, and nothing when roles were not recorded', () => {
  assert.deepEqual(colourCause(['intent-warning'], ['accent-secondary']), { cause: 'switch', token: 'intent-warning → accent-secondary' });
  assert.deepEqual(colourCause(['accent-primary'], []), { cause: 'off-token' });
  assert.deepEqual(colourCause(['~derived'], ['accent-primary']), { cause: 'derived' });
  assert.equal(colourCause(undefined, ['accent-primary']), undefined);
});

test('a switch is named by a pair from one family when several tokens share the colours', () => {
  const red = ['accent-tertiary', 'delta-removed', 'intent-danger', 'palette-red'];
  const green = ['accent-secondary', 'delta-added', 'intent-success', 'palette-green'];
  assert.deepEqual(colourCause(red, green), { cause: 'switch', token: 'intent-danger → intent-success' });
  assert.deepEqual(colourCause(['accent-primary 16% surface-raised'], ['accent-primary 16% surface-raised']), { cause: 'value', token: 'accent-primary 16% surface-raised' });
});

test('a colour is named by the family that suits its property', () => {
  assert.deepEqual(colourCause(['intent-warning', 'palette-yellow'], ['border-strong', 'text-primary'], 'fg'), { cause: 'switch', token: 'intent-warning → text-primary' });
  assert.deepEqual(colourCause(['border-strong', 'text-primary'], ['border-default'], 'bc'), { cause: 'switch', token: 'border-strong → border-default' });
});

const SMALL = { width: 80, height: 80 };
const one = (e: ElementRecord): ElementRecord[] => [e];

test('a box that shrinks both ways counts its lost corner', () => {
  // 24×24 → 16×16 at the origin loses five 8px cells: two strips and the corner.
  const r = compareInventories([el('main:1', at(0, 0, 24, 24))], [el('main:1', at(0, 0, 16, 16))], SMALL);
  assert.equal(r.changes[0]!.cells, 5);
});

test('a shadow whose offset changes is a restyle, not a token value change', () => {
  const a = { ...el('main:1', at(0, 0, 40, 40), { sh: 'rgb(0, 0, 0) 4px 4px 0px 0px' }), t: { sh: ['shadow-color'] } };
  const b = { ...el('main:1', at(0, 0, 40, 40), { sh: 'rgb(0, 0, 0) 8px 8px 0px 0px' }), t: { sh: ['shadow-color'] } };
  const p = compareInventories(one(a), one(b), SMALL).changes[0]!.props[0]!;
  assert.equal(p.prop, 'sh');
  assert.equal(p.cause, undefined);
});

test('a container resize is its own when only a colour changed inside it', () => {
  const root = [el('main:1', at(0, 0, 80, 80)), el('main:1>p:1', at(0, 0, 40, 16), { fg: 'rgb(0, 0, 0)' })];
  const cand = [el('main:1', at(0, 0, 80, 40)), el('main:1>p:1', at(0, 0, 40, 16), { fg: 'rgb(9, 9, 9)' })];
  const kinds = compareInventories(root, cand, SMALL).changes.map((c) => [c.path, c.kind]);
  assert.deepEqual(kinds.find(([p]) => p === 'main:1'), ['main:1', 'resized']);
});

test('a border drawn in two colours is attributed by the side that changed', () => {
  const a = { ...el('main:1', at(0, 0, 40, 40), { bw: '1 1 2 1', bc: 'rgb(1, 1, 1) | rgb(1, 1, 1) | rgb(2, 2, 2) | rgb(1, 1, 1)' }), t: {}, ts: [['border-default'], ['border-default'], ['tabs-accent'], ['border-default']] };
  const b = { ...el('main:1', at(0, 0, 40, 40), { bw: '1 1 2 1', bc: 'rgb(1, 1, 1) | rgb(1, 1, 1) | rgb(3, 3, 3) | rgb(1, 1, 1)' }), t: {}, ts: [['border-default'], ['border-default'], ['tabs-accent'], ['border-default']] };
  const p = compareInventories(one(a), one(b), SMALL).changes[0]!.props[0]!;
  assert.deepEqual([p.prop, p.cause, p.token], ['bc', 'value', 'tabs-accent']);
});
