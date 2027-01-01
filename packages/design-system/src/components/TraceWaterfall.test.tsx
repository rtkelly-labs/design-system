import { fireEvent, render, screen, within } from '@testing-library/react';
import { createRef } from 'react';
import { describe, expect, it, vi } from 'vitest';
import type { TraceSpanInput } from '../lib/trace';
import { TraceWaterfall } from './TraceWaterfall';
import { AGENT_RUN_NOW, agentRunTrace, checkoutTrace, samplePrice } from '../stories/traceFixtures';

const spans: TraceSpanInput[] = [
  { id: 'a', name: 'GET /checkout', service: 'web', start: 0, end: 400 },
  { id: 'b', parentId: 'a', name: 'cart.load', service: 'cart', start: 10, end: 150 },
  { id: 'c', parentId: 'b', name: 'SELECT cart_items', service: 'postgres', start: 20, end: 140 },
  { id: 'd', parentId: 'a', name: 'payment.authorize', service: 'payments', start: 160, end: 390, status: 'error' },
];

const rowNames = () => screen.getAllByRole('treeitem').map((row) => row.getAttribute('data-span-id'));

describe('TraceWaterfall', () => {
  it('renders a tree of spans described in words, and forwards its ref', () => {
    const ref = createRef<HTMLDivElement>();
    render(<TraceWaterfall ref={ref} spans={spans} data-testid="waterfall" />);
    expect(ref.current?.getAttribute('data-slot')).toBe('trace-waterfall');
    const tree = screen.getByRole('tree', { name: 'Trace waterfall' });
    expect(within(tree).getAllByRole('treeitem')).toHaveLength(4);
    expect(screen.getByRole('treeitem', { name: 'payment.authorize 230ms, error, payments, starts at 160ms, on the critical path' })).toBeTruthy();
    expect(screen.getByText('4 spans across 4 services over 400ms, 1 with errors.')).toBeTruthy();
    expect(screen.getByRole('treeitem', { name: /^SELECT cart_items/ }).getAttribute('aria-level')).toBe('3');
  });

  it('selects on click and on Enter, reporting the id', () => {
    const onSelectedChange = vi.fn();
    render(<TraceWaterfall spans={spans} onSelectedChange={onSelectedChange} />);
    fireEvent.click(screen.getByRole('treeitem', { name: /^cart.load/ }));
    expect(onSelectedChange).toHaveBeenLastCalledWith('b');
    expect(screen.getByRole('treeitem', { name: /^cart.load/ }).getAttribute('aria-selected')).toBe('true');
    fireEvent.keyDown(screen.getByRole('treeitem', { name: /^GET/ }), { key: 'Enter' });
    expect(onSelectedChange).toHaveBeenLastCalledWith('a');
  });

  it('moves focus with the arrow keys and collapses and expands with Left and Right', () => {
    render(<TraceWaterfall spans={spans} />);
    const root = screen.getByRole('treeitem', { name: /^GET/ });
    expect(root.tabIndex).toBe(0);
    fireEvent.keyDown(root, { key: 'ArrowDown' });
    const cart = screen.getByRole('treeitem', { name: /^cart.load/ });
    expect(document.activeElement).toBe(cart);
    fireEvent.keyDown(cart, { key: 'ArrowLeft' });
    expect(cart.getAttribute('aria-expanded')).toBe('false');
    expect(rowNames()).toEqual(['a', 'b', 'd']);
    fireEvent.keyDown(cart, { key: 'ArrowLeft' });
    expect(document.activeElement).toBe(root);
    fireEvent.keyDown(root, { key: 'End' });
    expect(document.activeElement?.getAttribute('data-span-id')).toBe('d');
    fireEvent.keyDown(screen.getByRole('treeitem', { name: /^cart.load/ }), { key: 'ArrowRight' });
    expect(rowNames()).toEqual(['a', 'b', 'c', 'd']);
  });

  it('never takes focus back after a key press that did not move', () => {
    const outside = document.createElement('input');
    document.body.append(outside);
    const { rerender } = render(<TraceWaterfall spans={spans} />);
    const root = screen.getByRole('treeitem', { name: /^GET/ });
    fireEvent.keyDown(root, { key: 'End' });
    const last = screen.getByRole('treeitem', { name: /^payment/ });
    fireEvent.keyDown(last, { key: 'End' });
    outside.focus();
    // Filtering the active row away moves the roving tab stop, and must leave focus where the user put it.
    rerender(<TraceWaterfall spans={spans} filter="cart" />);
    expect(document.activeElement).toBe(outside);
    outside.remove();
  });

  it('toggles from the disclosure glyph without selecting', () => {
    const onSelectedChange = vi.fn();
    const { container } = render(<TraceWaterfall spans={spans} onSelectedChange={onSelectedChange} />);
    fireEvent.click(container.querySelector('[data-span-id="a"] [data-part="toggle"]')!);
    expect(rowNames()).toEqual(['a']);
    expect(onSelectedChange).not.toHaveBeenCalled();
  });

  it('filters to matches and their ancestors, and says when nothing matches', () => {
    const { rerender } = render(<TraceWaterfall spans={spans} filter="postgres" />);
    expect(rowNames()).toEqual(['a', 'b', 'c']);
    rerender(<TraceWaterfall spans={spans} filter="nothing-like-this" />);
    expect(screen.getByText('No spans match the filter.')).toBeTruthy();
  });

  it('marks in-flight spans and grows them with now', () => {
    const live: TraceSpanInput[] = [{ id: 'r', name: 'deploy', service: 'ci', start: 0 }, { id: 's', parentId: 'r', name: 'build', service: 'ci', start: 0, end: 50 }];
    const { rerender, container } = render(<TraceWaterfall spans={live} now={100} />);
    expect(screen.getByRole('treeitem', { name: 'deploy 100ms…, ci, starts at 0ms, still running, on the critical path' })).toBeTruthy();
    expect(container.querySelector('[data-slot="trace-waterfall"]')!.hasAttribute('data-live')).toBe(true);
    rerender(<TraceWaterfall spans={live} now={250} />);
    expect(screen.getByText('250ms…')).toBeTruthy();
  });

  it('keeps one axis label per interval while a trace grows from zero length', () => {
    const { container, rerender } = render(<TraceWaterfall spans={[{ id: 'r', name: 'job', start: 0 }]} now={0} />);
    rerender(<TraceWaterfall spans={[{ id: 'r', name: 'job', start: 0 }]} now={400} />);
    const labels = [...container.querySelectorAll('[data-part="axis"] > span:nth-child(2) > span')].map((node) => node.textContent);
    expect(labels).toEqual(['0ms', '100ms', '200ms', '300ms']);
  });

  it('holds the axis to a fixed range, draws a playhead, and animates rows on request', () => {
    const { container } = render(<TraceWaterfall spans={[{ id: 'r', name: 'job', start: 0, end: 100 }]} range={400} playhead={100} animate />);
    const labels = [...container.querySelectorAll('[data-part="axis"] > span:nth-child(2) > span')].map((node) => node.textContent);
    expect(labels).toEqual(['0ms', '100ms', '200ms', '300ms']);
    expect(container.querySelector('rect')!.getAttribute('width')).toBe('250');
    expect(container.querySelector('[data-part="playhead"]')!.getAttribute('x1')).toBe('250');
    expect(screen.getByRole('treeitem').className).toContain('starting:opacity-0');
    expect(screen.getByRole('treeitem').className).toContain('motion-reduce:transition-none');
  });

  it('never draws the axis shorter than the spans, and is still by default', () => {
    const { container } = render(<TraceWaterfall spans={[{ id: 'r', name: 'job', start: 0, end: 100 }]} range={10} />);
    expect(container.querySelector('rect')!.getAttribute('width')).toBe('1000');
    expect(container.querySelector('[data-part="playhead"]')).toBeNull();
    expect(screen.getByRole('treeitem').className).not.toContain('starting:');
  });

  it('renders an empty state', () => {
    render(<TraceWaterfall spans={[]} />);
    expect(screen.getByText('No spans to display.')).toBeTruthy();
  });

  it('reserves a minimum bar width while fitting a 320px phone and letting the name column shrink first', () => {
    const parseTracks = (className: string, prefix = '') => {
      const escaped = prefix.replace(/[[\]]/g, '\\$&');
      const re = new RegExp(`(?:^|\\s)${escaped}grid-cols-\\[minmax\\(([\\d.]+)rem,([\\d.]+)rem\\)_minmax\\(([\\d.]+)rem,1fr\\)_([\\d.]+)rem\\](?:\\s|$)`);
      const match = className.match(re);
      expect(match, `expected ${prefix || 'base'} constrained bar track in "${className}"`).not.toBeNull();
      return {
        nameMin: Number(match![1]),
        nameMax: Number(match![2]),
        barMin: Number(match![3]),
        duration: Number(match![4]),
      };
    };

    // Inner budget inside TraceViewer (p-4 + border-2 = 36px) on a 320px phone with p-4 page padding (32px):
    // 320 - 32 - 36 = 252px (15.75rem), minus row chrome (border-l-4 + pl-0.5 + pr-1 = 0.625rem) and gap-2 (1rem) = 14.125rem.
    const narrowPhoneTrackBudgetRem = 14.125;

    const { container, rerender } = render(<TraceWaterfall spans={spans} />);
    const root = container.querySelector('[data-slot="trace-waterfall"]')!;
    expect(root.className.split(/\s+/)).toContain('@container');

    const axis = container.querySelector('[data-part="axis"]')!;
    const row = container.querySelector('[data-span-id="c"]')!;
    const stdNarrow = parseTracks(row.className);
    const stdWide = parseTracks(row.className, '@[28rem]:');
    expect(parseTracks(axis.className)).toEqual(stdNarrow);
    expect(parseTracks(axis.className, '@[28rem]:')).toEqual(stdWide);
    expect(stdNarrow.barMin).toBeGreaterThanOrEqual(5.5);
    expect(stdNarrow.nameMin).toBeLessThan(stdNarrow.barMin);
    expect(stdNarrow.nameMin + stdNarrow.barMin + stdNarrow.duration).toBeLessThanOrEqual(narrowPhoneTrackBudgetRem);
    expect(stdWide).toEqual({ nameMin: 5, nameMax: 16, barMin: 8, duration: 4.5 });

    const nameCell = within(row as HTMLElement).getByText('SELECT cart_items');
    expect(nameCell.className.split(/\s+/)).toContain('truncate');
    expect(nameCell.getAttribute('title')).toContain('SELECT cart_items');
    expect(screen.getByRole('treeitem', { name: /^SELECT cart_items/ })).toBe(row);

    rerender(<TraceWaterfall spans={agentRunTrace} now={AGENT_RUN_NOW} price={samplePrice} />);
    const agentAxis = container.querySelector('[data-part="axis"]')!;
    const agentRow = container.querySelector('[data-span-id="o2"]')!;
    const agentNarrow = parseTracks(agentRow.className);
    const agentWide = parseTracks(agentRow.className, '@[28rem]:');
    expect(parseTracks(agentAxis.className)).toEqual(agentNarrow);
    expect(parseTracks(agentAxis.className, '@[28rem]:')).toEqual(agentWide);
    expect(agentNarrow.barMin).toBeGreaterThanOrEqual(5.5);
    expect(agentNarrow.nameMin).toBeLessThan(agentNarrow.barMin);
    expect(agentNarrow.nameMin + agentNarrow.barMin + agentNarrow.duration).toBeLessThanOrEqual(narrowPhoneTrackBudgetRem);
    expect(agentWide).toEqual({ nameMin: 5, nameMax: 16, barMin: 8, duration: 8.5 });

    // Below 28rem the slowest/costliest badges hide so they cannot crowd out the span name;
    // text that only a narrow row reads out keeps both facts.
    const slowestMark = container.querySelector('[data-span-id="b1"] [data-part="mark"]')!;
    const costliestMark = container.querySelector('[data-span-id="o2"] [data-part="mark"]')!;
    for (const mark of [slowestMark, costliestMark]) {
      const classes = mark.className.split(/\s+/);
      expect(classes).toContain('hidden');
      expect(classes).toContain('@[28rem]:inline');
    }
    for (const [id, mark] of [['b1', 'slowest'], ['o2', 'costliest']]) {
      const spoken = container.querySelector(`[data-span-id="${id}"] .sr-only > span`)!;
      expect(spoken.textContent).toBe(`, ${mark}`);
      expect(spoken.className).toBe('@[28rem]:hidden');
    }
  });
});

describe('TraceWaterfall on an agent run', () => {
  const row = (container: HTMLElement, id: string) => container.querySelector(`[data-span-id="${id}"]`)!;

  it('names each span\'s kind, model, tokens and cost for a screen reader', () => {
    const { container } = render(<TraceWaterfall spans={agentRunTrace} now={AGENT_RUN_NOW} price={samplePrice} />);
    expect(screen.getByRole('treeitem', { name: /^Stage the stack costliest 1\.3s · \$0\.25, model call, opus-5\.5, stack-keeper, starts at 25\.9s, 42k tokens/ })).toBe(row(container, 'o2'));
    expect(screen.getByRole('treeitem', { name: /^run_benchmark slowest 12\.6s, tool call, bencher, starts at 9\.4s/ })).toBe(row(container, 'b1'));
  });

  it('takes each name from the row itself, so what is read cannot differ from what is shown', () => {
    const { container } = render(<TraceWaterfall spans={agentRunTrace} now={AGENT_RUN_NOW} price={samplePrice} />);
    for (const item of container.querySelectorAll('[role="treeitem"]')) {
      expect(item.hasAttribute('aria-label')).toBe(false);
      expect(item.querySelector('[data-part="mark"]')?.closest('[aria-hidden]')).toBeFalsy();
    }
  });

  it('shows duration · cost, a kind glyph on every agent span, and marks in words', () => {
    const { container } = render(<TraceWaterfall spans={agentRunTrace} now={AGENT_RUN_NOW} price={samplePrice} />);
    expect(row(container, 'o2').textContent).toContain('1.3s · $0.25');
    expect(container.querySelectorAll('[data-part="agent-kind"]')).toHaveLength(agentRunTrace.length);
    expect(row(container, 'b1').querySelector('[data-part="mark"]')?.textContent).toBe('slowest');
    expect(row(container, 'o2').querySelector('[data-part="mark"]')?.textContent).toBe('costliest');
  });

  it('outlines a waiting decision and says it needs you, and hatches what is still in flight', () => {
    const { container } = render(<TraceWaterfall spans={agentRunTrace} now={AGENT_RUN_NOW} price={samplePrice} />);
    expect(row(container, 'o3').querySelector('[data-part="waiting"]')).not.toBeNull();
    expect(row(container, 'o3').textContent).toContain('needs you');
    expect(screen.getByRole('treeitem', { name: 'Push staging/5.4? needs you, decision, waiting on you for 2.9s' })).toBe(row(container, 'o3'));
    const hatched = row(container, 'orch').querySelector('[data-part="in-flight"]');
    expect(hatched?.getAttribute('fill')).toMatch(/^url\(#.+\)$/);
    expect(container.querySelector(`pattern[id="${hatched!.getAttribute('fill')!.slice(5, -1)}"]`)).not.toBeNull();
  });

  it('draws a trace that is not an agent run exactly as before', () => {
    const { container } = render(<TraceWaterfall spans={checkoutTrace} />);
    expect(container.querySelector('[data-part="agent-kind"], [data-part="mark"], [data-part="in-flight"], [data-part="waiting"]')).toBeNull();
    expect(container.textContent).not.toContain('·');
  });
});
