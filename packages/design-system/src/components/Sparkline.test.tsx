import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Sparkline } from './Sparkline';

describe('Sparkline', () => {
  it.each([[[]], [[1, 2]]])('stays left to right, whatever it is given: %j', (data) => {
    const { container } = render(<Sparkline data={data} direction="rtl" />);
    expect(container.querySelector('svg')!.getAttribute('direction')).toBe('ltr');
  });

  it('renders SVG with data points', () => {
    const { container } = render(<Sparkline data={[10, 20, 15, 30, 25]} />);

    const svg = container.querySelector('svg');
    expect(svg?.getAttribute('data-slot')).toBe('sparkline');
    expect(svg?.getAttribute('width')).toBe('120');
    expect(svg?.getAttribute('height')).toBe('32');
  });

  it('renders a fallback dashed line when data is empty', () => {
    const { container } = render(<Sparkline data={[]} />);

    const line = container.querySelector('line');
    expect(line?.getAttribute('stroke')).toBe('var(--ds-border-subtle)');
  });

  it('applies accent tokens to line stroke', () => {
    const { container } = render(<Sparkline data={[5, 10, 15]} accent="danger" />);

    const path = container.querySelector('path.visx-linepath');
    expect(path?.getAttribute('stroke')).toBe('var(--ds-intent-danger)');
  });

  const part = (container: HTMLElement, name: string) => container.querySelector(`[data-part="${name}"]`);
  const num = (el: Element | null, attribute: string) => Number(el?.getAttribute(attribute));

  it('draws neither a baseline nor a marker unless asked', () => {
    const { container } = render(<Sparkline data={[5, 10, 15]} />);
    expect(container.querySelector('[data-part]')).toBeNull();
    expect(container.querySelector('svg')?.getAttribute('aria-label')).toBe('Trend from 5 to 15');
  });

  it.each([
    ['below the series', 0],
    ['inside it', 12],
    ['above it', 100],
  ])('keeps a baseline %s on the chart, across its full width', (_, baseline) => {
    const { container } = render(<Sparkline data={[10, 20, 15]} baseline={baseline} width={100} height={40} />);
    const rule = part(container, 'baseline');
    expect([num(rule, 'x1'), num(rule, 'x2')]).toEqual([0, 100]);
    expect(num(rule, 'y1')).toBe(num(rule, 'y2'));
    expect(num(rule, 'y1')).toBeGreaterThanOrEqual(2);
    expect(num(rule, 'y1')).toBeLessThanOrEqual(38);
  });

  it('puts the baseline on the scale of the series', () => {
    const { container } = render(<Sparkline data={[0, 100]} baseline={50} height={40} />);
    expect(num(part(container, 'baseline'), 'y1')).toBe(20);
  });

  it('draws a baseline through a flat series that equals it', () => {
    const { container } = render(<Sparkline data={[7, 7, 7]} baseline={7} height={40} />);
    expect(num(part(container, 'baseline'), 'y1')).toBe(20);
  });

  it('names the baseline, unless the caller names the chart', () => {
    const { container, rerender } = render(<Sparkline data={[5, 15]} baseline={0} />);
    const name = () => container.querySelector('svg')?.getAttribute('aria-label');
    expect(name()).toBe('Trend from 5 to 15, baseline 0');
    rerender(<Sparkline data={[5, 15]} baseline={0} ariaLabel="Failures a day" />);
    expect(name()).toBe('Failures a day');
  });

  it.each([
    ['the last of a series', [10, 30, 20]],
    ['a series of one', [10]],
  ])('marks %s, inside the box', (_, data) => {
    const { container } = render(<Sparkline data={data} marker width={100} height={40} />);
    const mark = part(container, 'marker');
    expect(num(mark, 'x') + num(mark, 'width') / 2).toBe(96);
    expect(num(mark, 'y')).toBeGreaterThanOrEqual(0);
    expect(num(mark, 'y') + num(mark, 'height')).toBeLessThanOrEqual(40);
  });

  it('draws the marker over the line, and the line over the baseline', () => {
    const { container } = render(<Sparkline data={[5, 10, 15]} baseline={8} marker />);
    const order = [...container.querySelectorAll('[data-part], .visx-linepath')].map((el) => el.getAttribute('data-part') ?? 'line');
    expect(order).toEqual(['baseline', 'line', 'marker']);
  });
});
