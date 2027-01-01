import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { PipelineBranch, PipelineItem, PipelineState } from '../lib/pipeline';
import { Pipeline } from './Pipeline';

const stage = (id: string, state: PipelineState) => ({ id, title: id, state });
const branch = (id: string, ...states: PipelineState[]): PipelineBranch => ({ id, title: id, stages: states.map((state, i) => stage(`${id}${i}`, state)) });
const linesOf = (root: ParentNode) => [...root.querySelectorAll('[data-slot="pipeline-line"]')].map((line) => line.getAttribute('data-line'));
const draw = (stages: PipelineItem[]) => render(<Pipeline label="Release" stages={stages} />).container;

describe('Pipeline', () => {
  it('is a named list that says each state in words', () => {
    draw([stage('Merge', 'done'), stage('Build', 'blocked'), stage('Live', 'waiting')]);
    const items = within(screen.getByRole('list', { name: 'Release' })).getAllByRole('listitem');
    expect(items.map((item) => item.textContent)).toEqual(['MergeDone', 'BuildBlocked', 'LiveWaiting']);
  });

  it('draws the line from the states, with none after the last stage', () => {
    expect(linesOf(draw([stage('a', 'done'), stage('b', 'blocked'), stage('c', 'waiting'), stage('d', 'waiting')]))).toEqual(['reached', 'broken', 'broken']);
    expect(linesOf(draw([stage('a', 'done'), stage('b', 'running'), stage('c', 'waiting')]))).toEqual(['reached', 'ahead']);
  });

  it('says what was skipped, runs the line past it, and leaves it out of the count', () => {
    render(<Pipeline density="compact" stages={[stage('a', 'done'), stage('Docs', 'skipped'), { ...stage('Test', 'running'), steps: [stage('s0', 'done'), stage('s1', 'skipped'), stage('s2', 'running')] }]} />);
    expect(screen.getByText('Skipped')).not.toBeNull();
    expect(linesOf(document)).toEqual(['reached', 'reached']);
    expect(screen.queryByText('1/2')).not.toBeNull();
  });

  it('carries a block on one branch past the join, and leaves the other branches as they are', () => {
    const container = draw([stage('a', 'done'), { id: 'f', branches: [branch('x', 'done', 'done'), branch('y', 'blocked', 'waiting')] }, stage('b', 'waiting'), stage('c', 'waiting')]);
    const [x, y] = container.querySelectorAll('[data-slot="pipeline-branch"]');
    expect(linesOf(x!)).toEqual(['reached', 'reached']);
    expect(linesOf(y!)).toEqual(['broken', 'broken']);
    expect(linesOf(container).at(-1)).toBe('broken');
    expect(container.querySelector('[data-slot="pipeline-fork"]')?.getAttribute('data-state')).toBe('blocked');
  });

  it('puts up to three branches side by side, and lists a fourth with the rest instead of dropping it', () => {
    const lanes = (n: number) => draw([{ id: 'f', branches: Array.from({ length: n }, (_, i) => branch(`b${i}`, 'done')) }]).querySelector('[data-slot="pipeline-fork"] ul')!;
    expect(lanes(3).className).toContain('grid-cols-3');
    const four = lanes(4);
    expect(four.className).not.toContain('grid-cols');
    expect(four.children).toHaveLength(4);
  });

  it('folds steps past the limit and says what it folded', () => {
    render(<Pipeline stepLimit={2} stages={[{ ...stage('Test', 'running'), steps: ['done', 'done', 'done', 'done', 'running'].map((state, i) => stage(`s${i}`, state as PipelineState)) }]} />);
    expect(screen.queryByText('3 more: 3 done')).not.toBeNull();
    expect(screen.getByText('s4').closest('details')).toBeNull();
    expect(screen.getByText('s2').closest('details')).not.toBeNull();
  });

  it('gives a stage on a branch its steps, and opens a step that is blocked to say why', () => {
    const job = { ...stage('Test', 'blocked'), detail: '4m', steps: [{ ...stage('Install', 'done'), content: 'From the cache.' }, { ...stage('Run', 'blocked'), content: 'Two failed.' }, stage('Upload', 'waiting')] };
    draw([{ id: 'f', branches: [{ id: 'x', title: 'Linux', stages: [job] }] }]);
    expect(screen.queryByText('4m')).not.toBeNull();
    expect(screen.getByText('Two failed.').closest('details')?.open).toBe(true);
    expect(screen.getByText('From the cache.').closest('details')?.open).toBe(false);
    expect(screen.getByText('Upload').closest('details')).toBeNull();
  });

  it('at compact density keeps one line a stage, and gives the rest in a preview that opens without a mouse', async () => {
    render(<Pipeline density="compact" stages={[stage('Plain', 'done'), { ...stage('Test', 'blocked'), content: 'Two stories differ.', steps: [stage('s0', 'done'), stage('s1', 'blocked')] }]} />);
    expect(screen.queryByText('Two stories differ.')).toBeNull();
    expect(screen.queryByText('1/2')).not.toBeNull();
    // Only a stage with more to say can be opened.
    expect(screen.getAllByRole('button')).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'Test' }));
    const preview = await screen.findByRole('dialog', { name: 'Test, Blocked' });
    expect(preview.textContent).toContain('Two stories differ.');
    expect(within(preview).getAllByRole('listitem')).toHaveLength(2);
  });

  it('lies down up to seven stops, counting a fork as its longest branch, and stays upright past that', () => {
    const lies = (stages: PipelineItem[]) => {
      const { container } = render(<Pipeline orientation="horizontal" stages={stages} />);
      return container.querySelector('[data-slot="pipeline"] > ol')!.className.includes('flex-row');
    };
    const fork: PipelineItem = { id: 'f', branches: [branch('x', 'done', 'done', 'done'), branch('y', 'done')] };
    const plain = (n: number) => Array.from({ length: n }, (_, i) => stage(`p${i}`, 'done'));
    expect(lies([...plain(4), fork])).toBe(true);
    expect(lies([...plain(5), fork])).toBe(false);
    // A stage drawn with its steps needs twice the room.
    const withSteps = { ...stage('t', 'done'), steps: [stage('s', 'done')] };
    expect(lies([...plain(5), withSteps])).toBe(true);
    expect(lies([...plain(6), withSteps])).toBe(false);
  });

  it('runs every branch to the join when it can lie down, even more than can sit side by side', () => {
    const four: PipelineItem = { id: 'f', branches: ['a', 'b', 'c', 'd'].map((id) => branch(id, 'done')) };
    const { container } = render(<Pipeline orientation="horizontal" stages={[four, stage('z', 'waiting')]} />);
    expect(linesOf(container)).toHaveLength(4);
  });

  it('says so when there is nothing to show', () => {
    draw([]);
    expect(screen.queryByText('No stages yet.')).not.toBeNull();
    expect(screen.queryByRole('list')).toBeNull();
  });

  it('says nothing when its words are set to null', () => {
    render(<Pipeline stages={[]} empty={null} />);
    expect(screen.queryByText('No stages yet.')).toBeNull();
  });
});
