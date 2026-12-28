import { describe, expect, it } from 'vitest';
import { layoutCommitGraph, shortCommitId, type CommitGraphInput, type CommitGraphLayout } from './commitGraph';

/** `'c b a'` with `{ c: 'b', b: 'a' }`, newest first. */
const commits = (ids: string, parents: Record<string, string>): CommitGraphInput[] =>
  ids.split(' ').map((id) => ({ id, parents: parents[id]?.split(' ') }));

/** Each row as `id@lane into|through|out`, with `*` on a line that leads off the end. */
const drawn = (layout: CommitGraphLayout<CommitGraphInput>) =>
  layout.rows.map(({ commit, lane, ...lines }) => {
    const list = (which: 'into' | 'through' | 'out') => lines[which].map((line) => `${line.lane}${line.open ? '*' : ''}`).join(',');
    return `${commit.id}@${lane} ${list('into')}|${list('through')}|${list('out')}`;
  });

/** Lines must be continuous: what leaves one row is what arrives at the next. */
function expectContinuous(layout: CommitGraphLayout<CommitGraphInput>) {
  layout.rows.slice(1).forEach((row, index) => {
    const above = layout.rows[index]!;
    const leaving = new Set([...above.through, ...above.out].map((line) => line.lane));
    const arriving = new Set([...row.into, ...row.through].map((line) => line.lane));
    expect([...arriving].sort(), `into row ${index + 1}`).toEqual([...leaving].sort());
  });
}

describe('layoutCommitGraph', () => {
  it('keeps a straight line of commits in one lane', () => {
    const layout = layoutCommitGraph(commits('c b a', { c: 'b', b: 'a' }));
    expect(drawn(layout)).toEqual(['c@0 ||0', 'b@0 0||0', 'a@0 0||']);
    expect(layout.lanes).toBe(1);
  });

  it('opens a lane for a merged branch and closes it where the branch began', () => {
    const layout = layoutCommitGraph(commits('m f b a', { m: 'b f', f: 'a', b: 'a' }));
    expect(drawn(layout)).toEqual(['m@0 ||0,1', 'f@1 1|0|1', 'b@0 0|1|0', 'a@0 0,1||']);
    expect(layout.lanes).toBe(2);
  });

  it('draws one line to a parent that two merges share', () => {
    // Both n and m merge f, so n's line to f is joined by m's rather than drawn beside it.
    const layout = layoutCommitGraph(commits('n m f a', { n: 'm f', m: 'a f', f: 'a' }));
    expect(drawn(layout)).toEqual(['n@0 ||0,1', 'm@0 0|1|0,1', 'f@1 1|0|1', 'a@0 0,1||']);
  });

  it('gives a lane to the next branch once the one before is done with it', () => {
    const layout = layoutCommitGraph(commits('n g m f a', { n: 'm g', g: 'm', m: 'a f', f: 'a' }));
    expect(layout.lanes).toBe(2);
    expectContinuous(layout);
  });

  it('keeps the trunk in lane 0 when a branch has the newest commit', () => {
    const history = commits('p2 p1 t2 t1', { p2: 'p1', p1: 't1', t2: 't1' });
    expect(layoutCommitGraph(history).rows.map((row) => row.lane)).toEqual([0, 0, 1, 0]);
    const layout = layoutCommitGraph(history, { trunk: 't2' });
    // The held lane is not a line: nothing is drawn in it above the trunk's newest commit.
    expect(drawn(layout)).toEqual(['p2@1 ||1', 'p1@1 1||1', 't2@0 |1|0', 't1@0 0,1||']);
    expect(drawn(layoutCommitGraph(history, { trunk: 'gone' }))).toEqual(drawn(layoutCommitGraph(history)));
  });

  it('draws a line into the held lane when a branch merges the trunk', () => {
    const layout = layoutCommitGraph(commits('p2 t2 p1 t1', { p2: 'p1 t2', t2: 't1', p1: 't1' }), { trunk: 't2' });
    expect(drawn(layout)).toEqual(['p2@1 ||1,0', 't2@0 0|1|0', 'p1@1 1|0|1', 't1@0 0,1||']);
  });

  it('runs a line off the end for a parent that is not in the list', () => {
    const layout = layoutCommitGraph(commits('c b', { c: 'b', b: 'a' }));
    expect(drawn(layout)).toEqual(['c@0 ||0', 'b@0 0||0*']);
  });

  it('puts children before parents and otherwise keeps the order given', () => {
    const ids = (list: CommitGraphInput[]) => layoutCommitGraph(list).rows.map((row) => row.commit.id).join(' ');
    expect(ids(commits('a b c', { c: 'b', b: 'a' }))).toBe('c b a');
    expect(ids(commits('x a c b', { c: 'b', b: 'a' }))).toBe('x c b a');
    expect(ids(commits('y x', {}))).toBe('y x');
  });

  it('survives what a history should never hold: repeats, itself as a parent, and a cycle', () => {
    expect(drawn(layoutCommitGraph(commits('b b a', { b: 'a a' })))).toEqual(['b@0 ||0', 'a@0 0||']);
    expect(drawn(layoutCommitGraph(commits('a', { a: 'a' })))).toEqual(['a@0 ||']);
    const cycle = layoutCommitGraph(commits('a b', { a: 'b', b: 'a' }));
    expect(cycle.rows).toHaveLength(2);
    expectContinuous(cycle);
    expect(layoutCommitGraph([])).toEqual({ rows: [], lanes: 0 });
  });

  it('never breaks a line or puts a parent above its child, for any history', () => {
    let seed = 7;
    const random = (below: number) => (seed = (seed * 48271) % 2147483647) % below;
    for (let round = 0; round < 200; round += 1) {
      const size = 1 + random(30);
      const history = Array.from({ length: size }, (_, at): CommitGraphInput => ({
        id: `c${at}`,
        parents: Array.from({ length: random(4) }, () => `c${at + 1 + random(6)}`),
      }));
      const layout = layoutCommitGraph(history.sort(() => random(3) - 1), random(2) ? { trunk: `c${random(size)}` } : {});
      expect(layout.rows).toHaveLength(size);
      expectContinuous(layout);
      const rowOf = new Map(layout.rows.map((row, index) => [row.commit.id, index]));
      layout.rows.forEach((row, index) => {
        for (const parent of row.commit.parents ?? []) expect(rowOf.get(parent) ?? Infinity).toBeGreaterThan(index);
        expect(row.through.some((line) => line.lane === row.lane), 'a line runs through a commit').toBe(false);
      });
    }
  });

  /** Large enough that searching the list, or every lane there has been, again for each commit goes over the limit. */
  const long = Array.from({ length: 100_000 }, (_, at): CommitGraphInput => ({ id: `${at}`, parents: [`${at + 1}`] }));
  const timed = (history: CommitGraphInput[]) => {
    const started = performance.now();
    const layout = layoutCommitGraph(history);
    return { layout, took: performance.now() - started };
  };

  it.each([
    ['newest first', long],
    ['oldest first', [...long].reverse()],
    ['every other commit first', [...long.filter((_, at) => at % 2), ...long.filter((_, at) => at % 2 === 0)]],
  ])('lays out a long history quickly: %s', (_, history) => {
    const { layout, took } = timed(history);
    expect(layout.lanes).toBe(1);
    expect(layout.rows[0]!.commit.id).toBe('0');
    expect(took).toBeLessThan(2000);
  });

  it('is not slowed down by a wide merge once its lanes have closed', () => {
    const roots = Array.from({ length: 1500 }, (_, at): CommitGraphInput => ({ id: `root ${at}` }));
    const { layout, took } = timed([{ id: 'merge', parents: roots.map((root) => root.id) }, ...roots, ...long]);
    expect(layout.lanes).toBe(1500);
    expect(took).toBeLessThan(2000);
  });
});

describe('shortCommitId', () => {
  it('shortens a hash and nothing else', () => {
    expect(shortCommitId('44426e75'.repeat(5))).toBe('44426e7');
    expect(shortCommitId('#638')).toBe('#638');
    expect(shortCommitId('release-2026-12')).toBe('release-2026-12');
  });
});
