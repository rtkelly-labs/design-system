import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import {
  CAPS, HARD_CAP, MUTATION, PILLARS, clamp, compare, decay, killRate, lintDebt, mutationFrom, renderComparison, renderReport, round, score, serialise, share, weightedCoverage,
} from './score-math.mjs';

/** Measurements of a package with nothing left to improve. A fresh copy each time, so a test can spoil one. */
const perfect = () => ({
  source: { files: 100, loc: 10_000 },
  coverage: { branches: 98, statements: 98, functions: 98, lines: 98 },
  types: { errors: 0, asAny: 0, explicitAny: 0, asUnknown: 0, nonNull: 0, tsIgnore: 0, tsExpectError: 0, tsNocheck: 0 },
  tests: { componentFiles: 50, untestedFiles: 0, propertyFiles: 15, accessibilityFiles: 50 },
  lint: { errors: 0, prodHooks: 0, storyHooks: 0, a11y: 0, unneededEffects: 0, hookDisablesWithReason: 0, disablesWithoutReason: 0 },
  react: { effects: 0, filesOverFiveEffects: 0, layoutEffects: 0, forwardRef: 0, refAsProp: 50, dangerousHtml: 0 },
  apps: { site: 0, samples: 0 },
  contract: {
    exported: 60, slotProblems: 0, knownGaps: 0, inlineStyle: 0, classCalc: 0, slotReach: 0,
    ref: { passing: 60, total: 60 }, displayName: { passing: 60, total: 60 }, recipe: { passing: 60, total: 60 }, spread: { passing: 60, total: 60 },
  },
  props: { types: 60, overFifteen: 0, overFourBooleans: 0 },
  contrast: { passes: true, weakestApca: 45 },
  tokens: { violations: 0 },
  typeRoles: { listed: 0, pending: 0 },
  sync: { tokens: true, designTokens: true, ansi: true, fonts: true },
  css: { styles: 0, prose: 0 },
  graph: { importGraph: true, clientMismatches: 0, valueCycles: 0, typeCycles: 0 },
  components: { overFiveHundred: 0, longest: 400 },
  complexity: { functions: 500, overTwentyFive: 0 },
  dead: { symbols: 0, dependenciesClean: true },
  bundle: { cases: 5, withinTarget: 5, largeChunks: 0 },
  docs: {
    documented: { passing: 60, total: 60 }, stories: { passing: 60, total: 60 },
    previews: true, references: true, snippets: true, governance: true, visualCoverage: true, skills: true, referenceMaterial: true,
  },
});

/** `perfect()` with the value at each dotted path replaced. */
function spoiled(changes) {
  const measurements = perfect();
  for (const [path, value] of Object.entries(changes)) {
    const keys = path.split('.');
    const last = keys.pop();
    keys.reduce((at, key) => at[key], measurements)[last] = value;
  }
  return measurements;
}

/** Every number and boolean replaced by a random one, keeping the shape. */
const arbitrary = (shape) =>
  typeof shape === 'boolean'
    ? fc.boolean()
    : typeof shape === 'number'
      ? fc.nat({ max: 3000 })
      : fc.record(Object.fromEntries(Object.entries(shape).map(([key, inner]) => [key, arbitrary(inner)])));
const measurements = arbitrary(perfect());
const metricOf = (report, id) => report.pillars.flatMap((p) => p.metrics).find((m) => m.id === id);
const earned = (id, changes) => metricOf(score(spoiled(changes)), id).earned;

describe('the points there are', () => {
  it('adds up to 94 that every run can measure and 100 with mutation testing', () => {
    expect(PILLARS.map((p) => p.metrics.reduce((sum, m) => sum + m.max, 0))).toEqual([19, 18, 18, 16, 13, 10]);
    expect(MUTATION.max).toBe(6);
  });

  it('gives every one of them to a package with nothing wrong', () => {
    const report = score(perfect(), { killed: 85, valid: 100, commit: null });
    expect(report.live).toMatchObject({ score: 100, raw: 100, drag: 0, earned: 94, max: 94 });
    expect(report.full).toMatchObject({ score: 100, max: 100 });
    for (const m of report.pillars.flatMap((p) => p.metrics)) expect([m.id, m.earned]).toEqual([m.id, m.max]);
  });
});

describe('the helpers', () => {
  it('clamps, decays, shares and rounds', () => {
    expect([clamp(-1, 0, 5), clamp(3, 0, 5), clamp(9, 0, 5)]).toEqual([0, 3, 5]);
    expect(decay(7, 0.06, 0)).toBe(7);
    expect(decay(4, 0.05, 20)).toBeCloseTo(4 / Math.E);
    expect([share(0, 0), share(1, 4), share(9, 4)]).toEqual([1, 0.25, 1]);
    expect(round(1.005)).toBe(1.01);
    expect(weightedCoverage({ branches: 50, statements: 100, functions: 100, lines: 100 })).toBe(80);
    expect(lintDebt({ prodHooks: 1, hookDisablesWithReason: 2, storyHooks: 4, a11y: 2, disablesWithoutReason: 1 })).toBe(5);
  });
});

describe('each curve', () => {
  const all = (value) => Object.fromEntries(['branches', 'statements', 'functions', 'lines'].map((k) => [`coverage.${k}`, value]));
  it.each([
    ['1a', 'half way from 60% to 98%', all(79), 4],
    ['1a', 'at 60%', all(60), 0],
    ['1b', 'one `as any`', { 'types.asAny': 1 }, 4.5],
    ['1b', 'one of each @ts-*', { 'types.tsIgnore': 1, 'types.tsExpectError': 1, 'types.tsNocheck': 1 }, 3.5],
    ['1b', 'four any and ten as unknown', { 'types.explicitAny': 4, 'types.asUnknown': 10 }, 3.5],
    ['1b', '4 non-null assertions in 1,000 lines', { 'types.nonNull': 40 }, 5],
    ['1b', '9 non-null assertions in 1,000 lines', { 'types.nonNull': 90 }, 4.6],
    ['1b', 'non-null assertions cost at most one point', { 'types.nonNull': 5000 }, 4],
    ['1c', 'half tested', { 'tests.untestedFiles': 25 }, 1.5],
    ['1d', 'a third of the property tests', { 'tests.propertyFiles': 5 }, 2],
    ['2a', 'ten hook warnings', { 'lint.prodHooks': 10 }, 3.84],
    ['2b', 'twenty effects that need not be', { 'lint.unneededEffects': 20 }, 1.47],
    ['2c', '3 effects in 1,000 lines', { 'react.effects': 30 }, 1.5],
    ['2c', 'four files over five', { 'react.filesOverFiveEffects': 4 }, 1.37],
    ['2d', 'half forwardRef', { 'react.forwardRef': 50 }, 1],
    ['2e', 'five layout effects are free', { 'react.layoutEffects': 5 }, 2],
    ['2e', 'ten are not', { 'react.layoutEffects': 10 }, 1.5],
    ['2f', 'a warning in one app', { 'apps.site': 1 }, 0.5],
    ['3a', 'a sixth with a gap', { 'contract.knownGaps': 10 }, 5.83],
    ['3b', 'half with a slot problem', { 'contract.slotProblems': 30 }, 1],
    ['3c', 'one clause of four missing', { 'contract.ref': { passing: 0, total: 60 } }, 1.88],
    ['3d', 'a hundred inline styles', { 'contract.inlineStyle': 100 }, 0.67],
    ['3e', 'six wide types', { 'props.overFifteen': 5, 'props.overFourBooleans': 3 }, 3.88],
    ['4a', 'the weakest pair at Lc 30', { 'contrast.weakestApca': 30 }, 4.5],
    ['4b', 'five colours by value', { 'tokens.violations': 5 }, 0.92],
    ['4c', 'pending counts double', { 'typeRoles.listed': 50, 'typeRoles.pending': 25 }, 1.37],
    ['4d', 'one file out of step', { 'sync.ansi': false }, 0.75],
    ['4e', 'half the declarations', { 'css.styles': 10, 'css.prose': 227.5 }, 2.5],
    ['5a', 'two type cycles', { 'graph.typeCycles': 2 }, 4.68],
    ['5b', 'one long component', { 'components.overFiveHundred': 1, 'components.longest': 2000 }, 1.61],
    ['5c', 'twenty complex functions', { 'complexity.overTwentyFive': 20 }, 0.74],
    ['5d', 'an unused dependency', { 'dead.dependenciesClean': false }, 1],
    ['5e', 'two of five in target', { 'bundle.withinTarget': 2 }, 1.1],
    ['6a', 'half commented', { 'docs.documented': { passing: 30, total: 60 } }, 1],
    ['6b', 'two thirds to standard', { 'docs.stories': { passing: 40, total: 60 } }, 2],
    ['6c', 'no previews', { 'docs.previews': false }, 1.5],
    ['6d', 'skills not valid', { 'docs.skills': false }, 1.67],
  ])('%s: %s', (id, _, changes, points) => {
    expect(earned(id, changes)).toBe(points);
  });

  it('1e: half way from 50% to 85%', () => {
    const at = (killed) => score(perfect(), { killed, valid: 1000, commit: null }).full.mutation.earned;
    expect([at(400), at(500), at(675), at(850), at(1000)]).toEqual([0, 0, 3, 6, 6]);
    expect(killRate({ killed: 0, valid: 0 })).toBe(0);
  });

  it('covers every metric there is', () => {
    const ids = PILLARS.flatMap((p) => p.metrics.map((m) => m.id));
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toHaveLength(29);
  });

  it('never leaves its range, whatever is measured', () => {
    fc.assert(
      fc.property(measurements, fc.nat(100), fc.nat(100), (m, killed, survived) => {
        const report = score(m, { killed, valid: killed + survived, commit: null });
        for (const row of report.pillars.flatMap((p) => p.metrics)) {
          expect(row.earned).toBeGreaterThanOrEqual(0);
          expect(row.earned).toBeLessThanOrEqual(row.max);
        }
        for (const t of [report.live, report.full]) {
          expect(t.score).toBeGreaterThanOrEqual(0);
          expect(t.score).toBeLessThanOrEqual(100);
          expect(t.score).toBeLessThanOrEqual(t.raw);
        }
      }),
    );
  });

  it('never goes up for more of what is wrong', () => {
    const debts = [
      'types.asAny', 'types.nonNull', 'tests.untestedFiles', 'lint.prodHooks', 'lint.a11y', 'lint.unneededEffects', 'react.effects', 'react.forwardRef', 'react.layoutEffects',
      'react.dangerousHtml', 'apps.site', 'contract.knownGaps', 'contract.slotProblems', 'contract.inlineStyle', 'props.overFifteen', 'tokens.violations', 'typeRoles.pending', 'css.prose',
      'graph.typeCycles', 'graph.valueCycles', 'components.longest', 'complexity.overTwentyFive', 'dead.symbols', 'bundle.largeChunks',
    ];
    fc.assert(
      fc.property(fc.constantFrom(...debts), fc.nat(500), fc.nat(500), (debt, some, more) => {
        expect(score(spoiled({ [debt]: some + more })).live.score).toBeLessThanOrEqual(score(spoiled({ [debt]: some })).live.score);
      }),
    );
  });
});

describe('the integrity caps', () => {
  const breaks = {
    typecheck: { 'types.errors': 1 },
    eslint: { 'lint.errors': 1 },
    contrast: { 'contrast.passes': false },
    tokens: { 'tokens.violations': 1 },
    'import-graph': { 'graph.importGraph': false },
    'client-boundary': { 'graph.clientMismatches': 1 },
    'value-cycles': { 'graph.valueCycles': 1 },
  };

  it('are the seven', () => expect(CAPS.map((c) => c.id)).toEqual(Object.keys(breaks)));

  it.each(Object.entries(breaks))('%s alone holds a perfect package to 59.9', (id, change) => {
    const report = score(spoiled(change), { killed: 100, valid: 100, commit: null });
    expect(report.live.score).toBe(HARD_CAP);
    expect(report.full.score).toBe(HARD_CAP);
    expect(report.caps.filter((c) => c.broken).map((c) => c.id)).toEqual([id]);
    expect(renderReport(report)).toContain(`**1 integrity cap broken:** ${id}`);
  });

  it('hold any package to 59.9, and do not raise a lower one', () => {
    fc.assert(
      fc.property(measurements, fc.constantFrom(...CAPS), (m, cap) => {
        const { live, caps } = score(m);
        if (caps.find((c) => c.id === cap.id).broken) expect(live.score).toBeLessThanOrEqual(HARD_CAP);
        const uncapped = Math.max(0, live.raw - live.drag);
        if (uncapped < HARD_CAP - 0.02) expect(live.score).toBeCloseTo(uncapped, 1);
      }),
    );
  });
});

describe('the weakest pillar', () => {
  it('drags nothing at 60% or more', () => {
    // 2b and 2d gone: 12 of 18 left.
    const report = score(spoiled({ 'lint.unneededEffects': 1000, 'react.refAsProp': 0, 'react.forwardRef': 1 }));
    expect(report.live).toMatchObject({ weakest: { pillar: 'react', percent: 66.67 }, drag: 0, score: 93.62, raw: 93.62 });
  });

  it('takes a quarter of what it is short of 60%', () => {
    // 2a and 2b gone: 7 of 18 left.
    const { live } = score(spoiled({ 'lint.prodHooks': 1000, 'lint.unneededEffects': 1000 }));
    expect(live.weakest).toEqual({ pillar: 'react', percent: 38.89 });
    expect(live.drag).toBe(5.28);
    expect(live.score).toBe(round((100 * 83) / 94 - 0.25 * (60 - (100 * 7) / 18)));
  });

  it('is exactly the difference between the two totals when no cap is broken', () => {
    fc.assert(
      fc.property(measurements, (m) => {
        const { live, caps } = score({ ...m, contrast: { ...m.contrast, passes: true } });
        expect(live.drag).toBeCloseTo(0.25 * Math.max(0, 60 - live.weakest.percent), 1);
        if (!caps.some((c) => c.broken)) expect(live.score).toBeCloseTo(Math.max(0, live.raw - live.drag), 1);
      }),
    );
  });
});

describe('live and full', () => {
  it('scales 94 points to 100, and says why there is no full score', () => {
    const report = score(perfect(), 'the mutation report covers 2 of 9 modules');
    expect(report.full).toBeNull();
    expect(report.live.max).toBe(94);
    expect(renderReport(report)).toContain('not scored, the mutation report covers 2 of 9 modules');
  });

  it('counts mutants only in full, and names the commit they were measured at', () => {
    const [without, withNone] = [score(perfect()), score(perfect(), { killed: 0, valid: 10, commit: 'abcdef0123456789' })];
    expect(withNone.live).toEqual(without.live);
    expect(withNone.full).toMatchObject({ earned: 94, max: 100, score: 94 });
    expect(renderReport(withNone)).toContain('measured at abcdef012345.');
    expect(renderReport(score(perfect(), { killed: 1, valid: 1 }))).toContain('a commit the report does not name');
  });

  const report = (files) => ({ files: Object.fromEntries(Object.entries(files).map(([file, statuses]) => [file, { mutants: statuses.map((status) => ({ status })) }])) });
  it('reads Stryker: timeouts are killed, and what never ran does not count', () => {
    const logic = report({ 'a.ts': ['Killed', 'Timeout', 'Survived', 'NoCoverage', 'CompileError', 'Ignored'] });
    expect(mutationFrom([logic], ['a.ts'], 'sha')).toEqual({ killed: 2, valid: 4, commit: 'sha' });
  });
  it('takes a file from the first report that has it', () => {
    const [first, second] = [report({ 'a.ts': ['Killed'] }), report({ 'a.ts': ['Survived'], 'b.tsx': ['Killed'] })];
    expect(mutationFrom([first, second], ['a.ts', 'b.tsx'])).toEqual({ killed: 2, valid: 2, commit: null });
  });
  it('refuses a report that is partial, empty or missing', () => {
    expect(mutationFrom([], ['a.ts'])).toBe('no mutation report');
    expect(mutationFrom([report({ 'a.ts': ['Killed'] })], ['a.ts', 'b.ts'])).toBe('the mutation report covers 1 of 2 modules');
    expect(mutationFrom([report({ 'a.ts': ['Ignored'] })], ['a.ts'])).toBe('the mutation report has no mutants that count');
  });
});

describe('the same measurements', () => {
  const reversed = (value) =>
    value && typeof value === 'object' && !Array.isArray(value)
      ? Object.fromEntries(Object.entries(value).reverse().map(([key, inner]) => [key, reversed(inner)]))
      : value;

  it('give the same bytes, in whatever order they were collected', () => {
    fc.assert(fc.property(measurements, (m) => void expect(serialise(score(reversed(m)))).toBe(serialise(score(m)))));
  });
  it('are in the report, so it can be scored again', () => {
    fc.assert(fc.property(measurements, (m) => void expect(serialise(score(JSON.parse(serialise(score(m))).measurements))).toBe(serialise(score(m)))));
  });
  it('are refused when one is missing, negative or not a number', () => {
    expect(() => score(spoiled({ 'types.errors': undefined }))).toThrow('types.errors was not measured');
    expect(() => score(spoiled({ 'source.loc': Number.NaN }))).toThrow('source.loc is NaN');
    expect(() => score(spoiled({ 'dead.symbols': -1 }))).toThrow('dead.symbols is -1');
    const { css: _, ...withoutCss } = perfect();
    expect(() => score(withoutCss)).toThrow('css was not measured');
  });
  it('are refused when any key at all is left out, and not only when it is undefined', () => {
    for (const path of ['types.errors', 'docs.previews', 'graph.valueCycles', 'contract.ref.total']) {
      const measurements = perfect();
      const keys = path.split('.');
      const last = keys.pop();
      delete keys.reduce((at, key) => at[key], measurements)[last];
      expect(() => score(measurements)).toThrow(`${path} was not measured`);
    }
  });
});

describe('a comparison', () => {
  it('says nothing moved when nothing did', () => {
    fc.assert(
      fc.property(measurements, (m) => {
        const delta = compare(score(m), score(m));
        expect(delta).toMatchObject({ comparable: true, live: { delta: 0 }, metrics: [], capsBroken: [], capsMended: [] });
        expect(renderComparison(delta)).toContain('No metric changed.');
      }),
    );
  });

  it('names the pillar, the metric and the cap that moved', () => {
    const delta = compare(score(perfect()), score(spoiled({ 'lint.errors': 1, 'docs.snippets': false })));
    expect(delta.live).toEqual({ before: 100, after: 59.9, delta: -40.1 });
    expect(delta.metrics).toEqual([
      { id: '6c', label: 'Previews, references and snippets', before: 3, after: 2.5, delta: -0.5, detailBefore: 'previews pass, references pass, snippets pass', detailAfter: 'previews pass, references pass, snippets FAIL' },
    ]);
    expect(delta.pillars.filter((p) => p.delta !== 0)).toEqual([{ id: 'docs', name: 'Docs, previews and governance', max: 10, before: 10, after: 9.5, delta: -0.5 }]);
    expect(delta.capsBroken).toEqual(['eslint']);
    expect(renderComparison(delta)).toContain('100.00 → 59.90 (−40.10)');
    expect(renderComparison(delta)).toContain('**Newly broken caps:** eslint.');
    expect(compare(score(spoiled({ 'lint.errors': 1 })), score(perfect())).capsMended).toEqual(['eslint']);
  });

  it('shows a change too small to move the points', () => {
    const delta = compare(score(spoiled({ 'complexity.functions': 500 })), score(spoiled({ 'complexity.functions': 501 })));
    expect(delta.metrics).toMatchObject([{ id: '5c', delta: 0 }]);
  });

  it('compares full scores only when both have one, and says when the formula changed', () => {
    const full = score(perfect(), { killed: 1, valid: 1 });
    expect(compare(score(perfect()), full).full).toBeNull();
    expect(compare(full, full).full).toEqual({ before: 100, after: 100, delta: 0 });
    const survived = compare(full, score(perfect(), { killed: 1, valid: 2 }));
    expect(survived.metrics).toMatchObject([{ id: '1e', before: 6, after: 0 }]);
    expect(survived.live.delta).toBe(0);
    expect(renderComparison(compare({ ...full, formula: 0 }, full))).toContain('The formula changed');
  });
});
