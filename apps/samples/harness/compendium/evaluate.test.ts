import { test } from 'node:test';
import assert from 'node:assert/strict';
import { allowedIn, judgeAttribution, scoreCase, type EvalCase, type ViewScore } from './evaluate.ts';

const sketchOnly: EvalCase = {
  id: 't',
  title: 't',
  base: 'a',
  head: 'b',
  changes: { level: 'sketch' },
  mustChange: true,
  why: '',
};

const view = (sample: string, level: string, element: number, yiq: number, deltaE: number): ViewScore => ({
  view: `${sample} · ${level}`,
  sample,
  level,
  allowed: allowedIn(sketchOnly, sample, level),
  element,
  yiq,
  yiq01: yiq,
  deltaE,
  de2000: deltaE,
  outside: 0,
  pixels: true,
});

test('a flag where change is allowed is caught; outside it, a false alarm', () => {
  const r = scoreCase(sketchOnly, [view('kanban', 'sketch', 0.03, 0, 0.04), view('kanban', 'midnight', 0, 0.001, 0)]);
  assert.equal(r.detectors.element.verdict, 'caught');
  assert.equal(r.detectors.deltaE.verdict, 'caught');
  assert.equal(r.detectors.yiq.verdict, 'false alarm');
  assert.equal(r.detectors.yiq.falseAlarms, 1);
});

test('silence where the PR certainly changed something is a miss', () => {
  const r = scoreCase(sketchOnly, [view('kanban', 'sketch', 0, 0, 0)]);
  assert.equal(r.detectors.element.verdict, 'missed');
});

test('a null case expects zero everywhere and is quiet when it gets it', () => {
  const none: EvalCase = { ...sketchOnly, changes: null, mustChange: false };
  assert.equal(allowedIn(none, 'kanban', 'sketch'), false);
  assert.equal(scoreCase(none, [view('kanban', 'sketch', 0, 0, 0)]).detectors.deltaE.verdict, 'quiet');
  // Nothing measured is not a measured zero.
  assert.equal(scoreCase(none, []).detectors.deltaE.verdict, 'not compared');
});

test('disagreements are listed: visible with no element, element with nothing visible', () => {
  const r = scoreCase(sketchOnly, [view('a', 'sketch', 0, 0, 0.01), view('b', 'sketch', 0.02, 0, 0)]);
  assert.deepEqual(r.blindSpots, ['a · sketch']);
  assert.deepEqual(r.invisible, ['b · sketch']);
});

test('samples narrow where change is allowed', () => {
  const c: EvalCase = { ...sketchOnly, changes: { samples: ['settings'] } };
  assert.equal(allowedIn(c, 'settings', 'midnight'), true);
  assert.equal(allowedIn(c, 'kanban', 'sketch'), false);
});

test('a sample that pins its own Levels may change under either page Level', () => {
  assert.equal(allowedIn(sketchOnly, 'card-levels', 'midnight'), true);
  assert.equal(allowedIn(sketchOnly, 'kanban', 'midnight'), false);
});

test('unseen counts visible change a detector reads as zero', () => {
  const r = scoreCase(sketchOnly, [view('kanban', 'sketch', 0.01, 0, 0.02)]);
  assert.equal(r.detectors.yiq.unseen, 1);
  assert.equal(r.detectors.element.unseen, 0);
});

test('attribution is right when colour changes are the named tokens changing value', () => {
  const c: EvalCase = { ...sketchOnly, attribution: { tokens: ['accent-secondary'] } };
  const causes = (values: [string, number][], switches: [string, number][] = [], offToken = 0) => ({ sample: 'kanban', causes: { values, switches, components: [], offToken, derived: 0 } });
  assert.equal(judgeAttribution(c, [causes([['accent-secondary', 3]])])!.verdict, 'right');
  assert.match(judgeAttribution(c, [causes([['accent-primary', 1]])])!.why, /did not change: accent-primary/);
  assert.equal(judgeAttribution(c, [causes([['accent-secondary 16% fixed-white', 2], ['accent-secondary/25', 1]])])!.verdict, 'right');
  assert.match(judgeAttribution(c, [causes([['accent-secondary', 1]], [['a → b', 1]])])!.why, /switch/);
  const expecting: EvalCase = { ...c, attribution: { tokens: ['accent-secondary'], switches: { samples: ['kanban'], why: 'test' } } };
  const judged = judgeAttribution(expecting, [causes([['accent-secondary', 1]], [['a → b', 1]])])!;
  assert.deepEqual([judged.verdict, judged.expected], ['right', [['a → b', 1]]]);
  assert.equal(judgeAttribution({ ...sketchOnly }, []), undefined);
});

test('a view without pixels is not compared by the pixel detectors, and not counted quiet', () => {
  const r = scoreCase(sketchOnly, [{ ...view('kanban', 'sketch', 0.02, 0, 0), pixels: false }]);
  assert.deepEqual(r.notCompared, ['kanban · sketch']);
  assert.equal(r.detectors.deltaE.verdict, 'not compared');
  assert.equal(r.detectors.element.verdict, 'caught');
});
