import { fireEvent, render, screen, within } from '@testing-library/react';
import { createRef } from 'react';
import { act } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { TraceSpanInput } from '../lib/trace';
import { TraceViewer } from './TraceViewer';
import { AGENT_RUN_NOW, agentRunTrace, checkoutTrace, samplePrice } from '../stories/traceFixtures';

const spans: TraceSpanInput[] = [
  { id: 'a', name: 'GET /checkout', service: 'web', kind: 'server', start: 0, end: 400 },
  { id: 'b', parentId: 'a', name: 'SELECT cart_items', service: 'postgres', start: 20, end: 140, attributes: { 'db.system': 'postgresql', rows: 12 } },
  { id: 'c', parentId: 'a', name: 'payment.authorize', service: 'payments', start: 160, end: 390, status: 'error' },
];

describe('TraceViewer', () => {
  it('summarises the trace and shows the first root by default', () => {
    const ref = createRef<HTMLElement>();
    render(<TraceViewer ref={ref} spans={spans} title="checkout 4f2a" />);
    expect(ref.current?.getAttribute('data-slot')).toBe('trace-viewer');
    expect(screen.getByRole('region', { name: 'checkout 4f2a' })).toBeTruthy();
    const details = screen.getByRole('complementary', { name: 'Span details' });
    expect(within(details).getByText('GET /checkout')).toBeTruthy();
    expect(within(details).getByText('server')).toBeTruthy();
    expect(within(details).getByText('50ms')).toBeTruthy();
  });

  it('shows a selected span’s timing and attributes', () => {
    render(<TraceViewer spans={spans} />);
    fireEvent.click(screen.getByRole('treeitem', { name: /^SELECT cart_items/ }));
    const details = screen.getByRole('complementary', { name: 'Span details' });
    expect(within(details).getByText('+20ms')).toBeTruthy();
    expect(within(details).getByText('postgresql')).toBeTruthy();
    expect(within(details).getByText('12')).toBeTruthy();
    expect(within(details).getByText('GET /checkout')).toBeTruthy();
  });

  it('says in the details which call was slowest and which cost most, and only for those', () => {
    const { container } = render(<TraceViewer spans={agentRunTrace} now={AGENT_RUN_NOW} price={samplePrice} />);
    const details = screen.getByRole('complementary', { name: 'Span details' });
    const marks = (id: string) => {
      fireEvent.click(container.querySelector(`[data-span-id="${id}"]`)!);
      return ['slowest', 'costliest'].filter((term) => within(details).queryByText(term)?.nextElementSibling?.textContent === 'yes');
    };
    const ids = [...container.querySelectorAll<HTMLElement>('[data-span-id]')].map((row) => row.dataset.spanId!);
    const said = Object.fromEntries(ids.map((id) => [id, marks(id)] as const).filter(([, terms]) => terms.length));

    expect(said).toEqual({ b1: ['slowest'], o2: ['costliest'] });
    expect(within(details).queryByText('slowest')).toBeNull();
  });

  it('filters the waterfall from its search field', () => {
    render(<TraceViewer spans={spans} />);
    fireEvent.change(screen.getByLabelText('Filter spans'), { target: { value: 'payments' } });
    expect(screen.getAllByRole('treeitem').map((row) => row.getAttribute('data-span-id'))).toEqual(['a', 'c']);
  });

  it('can start with nothing selected and without search', () => {
    render(<TraceViewer spans={spans} defaultSelectedId={null} searchable={false} />);
    expect(screen.getByText('Select a span to see its details.')).toBeTruthy();
    expect(screen.queryByLabelText('Filter spans')).toBeNull();
  });

  it('requires both the lg viewport and container width before switching to side-by-side details', () => {
    render(<TraceViewer spans={spans} />);
    const details = screen.getByRole('complementary', { name: 'Span details' });
    const body = details.parentElement!;
    const frame = body.parentElement!;
    expect(frame.className.split(/\s+/)).toContain('@container');
    expect(body.className).toMatch(/(?:^|\s)lg:@\[\d+(?:\.\d+)?rem\]:grid-cols-\[minmax\(0,1fr\)_18rem\](?:\s|$)/);
    expect(body.className).not.toMatch(/(?:^|\s)lg:grid-cols-/);
    expect(body.className).not.toMatch(/(?:^|\s)@\[\d+(?:\.\d+)?rem\]:grid-cols-/);
  });

  describe('replay', () => {
    afterEach(() => vi.useRealTimers());
    const rows = () => screen.queryAllByRole('treeitem').map((row) => row.getAttribute('data-span-id'));

    it('shows the whole trace until played, then draws spans as they start', () => {
      vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance', 'Date'] });
      render(<TraceViewer spans={spans} replay />);
      expect(rows()).toEqual(['a', 'b', 'c']);
      fireEvent.click(screen.getByRole('button', { name: 'Replay' }));
      expect(rows()).toEqual(['a']);
      act(() => { vi.advanceTimersByTime(100); });
      expect(rows()).toEqual(['a', 'b']);
      expect(screen.getByRole('treeitem', { name: /^SELECT cart_items/ }).getAttribute('data-in-flight')).toBe('true');
      fireEvent.click(screen.getByRole('button', { name: 'Pause' }));
      act(() => { vi.advanceTimersByTime(1000); });
      expect(rows()).toEqual(['a', 'b']);
    });

    it('scrubs and changes speed from the transport', () => {
      render(<TraceViewer spans={spans} replay />);
      const scrubber = screen.getByRole('slider', { name: 'Replay position' });
      fireEvent.change(scrubber, { target: { value: '200' } });
      expect(rows()).toEqual(['a', 'b', 'c']);
      expect(screen.getByRole('treeitem', { name: /^payment.authorize/ }).getAttribute('data-status')).toBe('unset');
      expect(screen.getByText('200ms / 400ms')).toBeTruthy();
      const fast = screen.getByRole('button', { name: '4×' });
      fireEvent.click(fast);
      expect(fast.getAttribute('aria-pressed')).toBe('true');
      expect(screen.getByRole('button', { name: '1×' }).getAttribute('aria-pressed')).toBe('false');
    });

    it('has no transport without replay', () => {
      render(<TraceViewer spans={spans} />);
      expect(screen.queryByRole('group', { name: 'Replay' })).toBeNull();
    });
  });
});

describe('TraceViewer on an agent run', () => {
  const stat = (term: string) => {
    const dt = screen.getAllByText(term).find((node) => node.tagName === 'DT');
    return dt?.nextElementSibling?.textContent;
  };

  it('leads the strip with cost, tokens and calls, and how many decisions need you', () => {
    render(<TraceViewer spans={agentRunTrace} now={AGENT_RUN_NOW} price={samplePrice} title="Rebaseline" />);
    expect(stat('Cost')).toMatch(/^\$0\.\d\d so far$/);
    expect(stat('Tokens')).toMatch(/k so far$/);
    expect(stat('Model calls')).toBe('5');
    expect(stat('Tool calls')).toBe('7');
    expect(stat('Errors')).toBe('1');
    expect(stat('Needs you')).toBe('1');
    expect(screen.queryByText('Services')).toBeNull();
  });

  it('omits cost when nothing has one, rather than showing zero', () => {
    render(<TraceViewer spans={agentRunTrace} now={AGENT_RUN_NOW} title="Rebaseline" />);
    expect(screen.queryByText('Cost')).toBeNull();
    expect(stat('Tokens')).toMatch(/k so far$/);
  });

  it('shows a span\'s own usage and its subtree\'s in the details', () => {
    render(<TraceViewer spans={agentRunTrace} now={AGENT_RUN_NOW} price={samplePrice} defaultSelectedId="ver" />);
    const details = within(screen.getByRole('complementary', { name: 'Span details' }));
    expect(details.getByText('agent')).toBeDefined();
    expect(details.getByText(/8\.6k tokens · \$0\.03/)).toBeDefined();
  });

  it('keeps the original strip for a trace that is not an agent run', () => {
    render(<TraceViewer spans={checkoutTrace} title="checkout" />);
    expect(stat('Services')).toBe('8');
    expect(screen.queryByText('Tokens')).toBeNull();
  });
});
