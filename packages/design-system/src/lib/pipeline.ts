import type { ReactNode } from 'react';

/** Where one part of a pipeline has got to. `blocked` is stopped and needs someone; `waiting` has not been reached; `skipped` was left out on purpose, and the line runs past it. */
export type PipelineState = 'done' | 'running' | 'blocked' | 'waiting' | 'skipped';

/**
 * One line of work inside a stage. It has no steps of its own: that is the limit on depth. For more,
 * put what you like in `content`, another `Pipeline` included.
 */
export interface PipelineStep {
  /** Stable identity, used for React keys. */
  id: string;
  title: ReactNode;
  state: PipelineState;
  /** A short figure or note at the end of the line, such as a duration. */
  detail?: ReactNode;
  /** Anything that explains it. A stage draws it under its title; a step opens to show it, and is open already when blocked. */
  content?: ReactNode;
}

/** One stop on the line, or on one branch of a fork: a step that can have steps. */
export interface PipelineStage extends PipelineStep {
  /** The work inside the stage, one level deep. */
  steps?: readonly PipelineStep[];
}

/** One way through a fork. Its stages cannot fork again. */
export interface PipelineBranch {
  /** Stable identity, used for React keys. */
  id: string;
  title: ReactNode;
  stages: readonly PipelineStage[];
}

/** A place where the line splits, runs side by side, and joins again. */
export interface PipelineFork {
  /** Stable identity, used for React keys. */
  id: string;
  branches: readonly PipelineBranch[];
}

export type PipelineItem = PipelineStage | PipelineFork;

/** The most branches drawn beside each other. More are listed one under another, and none is dropped. */
export const PIPELINE_MAX_LANES = 3;

/** The most stops drawn from left to right. A longer pipeline stays top to bottom, where its words have room. */
export const PIPELINE_MAX_ACROSS = 7;

/** How a length of the line is drawn: travelled, stopped short, or not reached yet. */
export type PipelineLine = 'reached' | 'broken' | 'ahead';

export const isPipelineFork = (item: PipelineItem): item is PipelineFork => 'branches' in item;

/** One state for many parts: the worst news wins, and a mix of finished and unstarted is under way. A skipped part has no say unless every part was. */
export function combineStates(all: readonly PipelineState[]): PipelineState {
  const states = all.filter((state) => state !== 'skipped');
  if (all.length > 0 && states.length === 0) return 'skipped';
  if (states.includes('blocked')) return 'blocked';
  if (states.includes('running')) return 'running';
  if (states.every((state) => state === 'done')) return 'done';
  return states.includes('done') ? 'running' : 'waiting';
}

export const branchState = (branch: PipelineBranch): PipelineState => combineStates(branch.stages.map((stage) => stage.state));

export const itemState = (item: PipelineItem): PipelineState =>
  isPipelineFork(item) ? combineStates(item.branches.map(branchState)) : item.state;

/** How many stops' room a stage needs along the line: two when its steps are drawn in it. */
export const stageStops = (stage: PipelineStage, withSteps = true): number => (withSteps && stage.steps?.length ? 2 : 1);

/** The same for any part. A fork is as long as its longest branch. */
export const itemStops = (item: PipelineItem, withSteps = true): number =>
  isPipelineFork(item)
    ? Math.max(1, ...item.branches.map((branch) => branch.stages.reduce((sum, stage) => sum + stageStops(stage, withSteps), 0)))
    : stageStops(item, withSteps);

/** The line leaving a part. Nothing gets past a block, so every length after one is broken; a skipped part leaves the line as it came. */
export function lineAfter(state: PipelineState, arriving: PipelineLine = 'reached'): PipelineLine {
  if (arriving === 'broken' || state === 'blocked') return 'broken';
  if (state === 'skipped') return arriving;
  return state === 'done' ? 'reached' : 'ahead';
}

/**
 * Which steps to show when there are more than `limit`. A step that is running or blocked is always
 * shown, even past the limit; the earliest others fill the room left. One step is never folded alone,
 * because the line that says so takes the same room.
 */
export function foldSteps(steps: readonly PipelineStep[], limit: number): { shown: PipelineStep[]; folded: PipelineStep[] } {
  if (steps.length <= limit + 1) return { shown: [...steps], folded: [] };
  const live = (step: PipelineStep) => step.state === 'running' || step.state === 'blocked';
  let room = Math.max(0, limit - steps.filter(live).length);
  const shown = new Set(steps.filter((step) => live(step) || room-- > 0));
  const folded = steps.filter((step) => !shown.has(step));
  return folded.length < 2 ? { shown: [...steps], folded: [] } : { shown: steps.filter((step) => shown.has(step)), folded };
}

/** "5 done, 2 waiting": what a fold is hiding. */
export function describeFold(folded: readonly PipelineStep[]): string {
  return (['done', 'skipped', 'waiting'] as const)
    .map((state) => [folded.filter((step) => step.state === state).length, state] as const)
    .filter(([count]) => count > 0)
    .map(([count, state]) => `${count} ${state}`)
    .join(', ');
}
