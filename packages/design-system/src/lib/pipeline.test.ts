import { describe, expect, expectTypeOf, it } from 'vitest';
import { combineStates, describeFold, foldSteps, itemState, lineAfter, type PipelineStage, type PipelineState, type PipelineStep } from './pipeline';

const steps = (states: string): PipelineStep[] =>
  [...states].map((c, i) => ({ id: String(i), title: String(i), state: ({ d: 'done', r: 'running', b: 'blocked', w: 'waiting' } as const)[c as 'd' | 'r' | 'b' | 'w'] }));
const ids = (list: readonly PipelineStep[]) => list.map((s) => s.id).join('');

describe('combineStates', () => {
  it.each<[PipelineState[], PipelineState]>([
    [['done', 'done'], 'done'],
    [['waiting', 'waiting'], 'waiting'],
    [['done', 'waiting'], 'running'],
    [['done', 'running', 'waiting'], 'running'],
    [['running', 'blocked', 'done'], 'blocked'],
    [['done', 'skipped'], 'done'],
    [['waiting', 'skipped'], 'waiting'],
    [['skipped', 'skipped'], 'skipped'],
  ])('%j is %s', (states, expected) => expect(combineStates(states)).toBe(expected));

  it('gives a fork the worst state on any branch', () => {
    const stage = (id: string, state: PipelineState): PipelineStage => ({ id, title: id, state });
    expect(itemState({ id: 'f', branches: [{ id: 'a', title: 'a', stages: [stage('1', 'done')] }, { id: 'b', title: 'b', stages: [stage('2', 'done'), stage('3', 'blocked')] }] })).toBe('blocked');
  });
});

describe('lineAfter', () => {
  it('is solid past finished work and dotted before the rest', () => {
    expect(lineAfter('done')).toBe('reached');
    expect(lineAfter('running')).toBe('ahead');
    expect(lineAfter('waiting', 'ahead')).toBe('ahead');
  });

  it('runs past a skipped part as it came', () => {
    expect(lineAfter('skipped', 'reached')).toBe('reached');
    expect(lineAfter('skipped', 'ahead')).toBe('ahead');
    expect(lineAfter('skipped', 'broken')).toBe('broken');
  });

  it('stays broken from a block onwards, whatever comes later says', () => {
    expect(lineAfter('blocked')).toBe('broken');
    expect(lineAfter('waiting', 'broken')).toBe('broken');
    expect(lineAfter('done', 'broken')).toBe('broken');
  });
});

describe('foldSteps', () => {
  it('leaves a list alone up to one past the limit, since a fold of one saves nothing', () => {
    expect(foldSteps(steps('dddddd'), 5).folded).toEqual([]);
    expect(ids(foldSteps(steps('ddddddd'), 5).folded)).toBe('56');
  });

  it('never folds a running or blocked step, and keeps the order', () => {
    const { shown, folded } = foldSteps(steps('ddddddbrw'), 3);
    expect(ids(shown)).toBe('067');
    expect(describeFold(folded)).toBe('5 done, 1 waiting');
  });

  it('goes past the limit when more than that need attention', () => {
    expect(ids(foldSteps(steps('bbbbdd'), 2).shown)).toBe('0123');
  });
});

it('goes one level each way: a stage does not fork, and a step has no steps of its own', () => {
  expectTypeOf<PipelineStage>().not.toHaveProperty('branches');
  expectTypeOf<PipelineStep>().not.toHaveProperty('steps');
});
