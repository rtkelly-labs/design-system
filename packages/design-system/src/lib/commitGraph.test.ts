import * as fc from 'fast-check';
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

  /** `size` commits in one line, newest first. */
  const chain = (size: number) => Array.from({ length: size }, (_, at): CommitGraphInput => ({ id: `${at}`, parents: [`${at + 1}`] }));
  /**
   * The quickest of three runs of each history, a run of each in turn. The tests below compare these
   * with each other and not with a number of milliseconds, which a busy machine would go over.
   */
  const quickest = (...histories: CommitGraphInput[][]) => {
    const best = histories.map(() => Infinity);
    for (let run = 0; run < 3; run += 1) {
      histories.forEach((history, index) => {
        const started = performance.now();
        layoutCommitGraph(history);
        best[index] = Math.min(best[index]!, performance.now() - started);
      });
    }
    return best;
  };

  it.each([
    ['newest first', (history: CommitGraphInput[]) => history],
    ['oldest first', (history: CommitGraphInput[]) => [...history].reverse()],
    ['every other commit first', (history: CommitGraphInput[]) => [...history.filter((_, at) => at % 2), ...history.filter((_, at) => at % 2 === 0)]],
  ])('takes time in proportion to the history: %s', (_, arrange) => {
    const layout = layoutCommitGraph(arrange(chain(4000)));
    expect(layout.lanes).toBe(1);
    expect(layout.rows[0]!.commit.id).toBe('0');
    const [short, long] = quickest(arrange(chain(4000)), arrange(chain(40_000)));
    // Ten times the commits is about ten times the work, or up to thirty on a busy machine. Searching the list
    // again for each commit makes it well over a hundred.
    expect(long! / short!).toBeLessThan(50);
  });

  it('is not slowed down by a wide merge once its lanes have closed', () => {
    const roots = Array.from({ length: 400 }, (_, at): CommitGraphInput => ({ id: `root ${at}` }));
    const wide = [{ id: 'merge', parents: roots.map((root) => root.id) }, ...roots];
    expect(layoutCommitGraph(wide).lanes).toBe(400);
    const [merge, rest, both] = quickest(wide, chain(20_000), [...wide, ...chain(20_000)]);
    // One after the other costs what each costs alone. Searching the closed lanes at every row costs several times that.
    expect(both! / (merge! + rest!)).toBeLessThan(2.5);
  });
});

describe('shortCommitId', () => {
  it('shortens a hash and nothing else', () => {
    expect(shortCommitId('44426e75'.repeat(5))).toBe('44426e7');
    expect(shortCommitId('#638')).toBe('#638');
    expect(shortCommitId('release-2026-12')).toBe('release-2026-12');
  });
});

describe('for any history', () => {
  // Each commit's parents are older than it, or are missing from the list. The list is then shuffled.
  const history = fc.array(fc.uniqueArray(fc.integer({ min: 1, max: 6 }), { maxLength: 3 }), { minLength: 1, maxLength: 14 })
    .map((all) => all.map((back, index): CommitGraphInput => ({ id: `c${index}`, parents: back.map((steps) => `c${index + steps}`) })))
    .chain((all) => fc.shuffledSubarray(all, { minLength: 1 }));

  it('gives every commit one row, below all of its children', async () => {
    await fc.assert(fc.property(history, (all) => {
      const order = layoutCommitGraph(all).rows.map((row) => row.commit.id);
      expect([...order].sort()).toEqual(all.map((commit) => commit.id).sort());
      for (const { id, parents = [] } of all) {
        for (const parent of parents.filter((each) => order.includes(each))) expect(order.indexOf(parent)).toBeGreaterThan(order.indexOf(id));
      }
    }));
  });

  it('draws lines that never break, inside the width it reports', async () => {
    await fc.assert(fc.property(history, (all) => {
      const layout = layoutCommitGraph(all);
      expectContinuous(layout);
      const used = layout.rows.flatMap((row) => [row.lane, ...[...row.into, ...row.through, ...row.out].map((line) => line.lane)]);
      expect(Math.max(...used) + 1).toBe(layout.lanes);
    }));
  });

  it('never puts a commit on a line that passes it by', async () => {
    await fc.assert(fc.property(history, (all) => {
      for (const row of layoutCommitGraph(all).rows) expect(row.through.map((line) => line.lane)).not.toContain(row.lane);
    }));
  });
});
