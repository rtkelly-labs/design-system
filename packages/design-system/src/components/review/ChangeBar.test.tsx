import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ChangeBar } from './ChangeBar';

const widths = (container: HTMLElement) =>
  [...container.querySelectorAll('rect')].map((r) => Number(r.getAttribute('width')));

describe('ChangeBar', () => {
  it('fills the track with its own change by default', () => {
    const { container } = render(<ChangeBar added={3} removed={1} />);
    expect(widths(container)).toEqual([75, 25]);
  });

  it('shares a scale with its siblings', () => {
    const { container } = render(<ChangeBar added={2} removed={2} max={43} />);
    const [a, d] = widths(container);
    expect(a! + d!).toBeCloseTo((4 / 43) * 100);
  });

  it('draws a figure below zero or not finite as 0', () => {
    const drawn = (added: number, removed: number, max?: number) => widths(render(<ChangeBar added={added} removed={removed} max={max} />).container);
    expect(drawn(50, -49)).toEqual([100, 0]);
    for (const bad of [NaN, Infinity, -Infinity, -5]) {
      expect(drawn(bad, 10, 40)).toEqual([0, 25]);
      expect(drawn(10, bad, 40)).toEqual([25, 0]);
      expect(drawn(30, 10, bad)).toEqual([75, 25]);
    }
    expect(drawn(NaN, NaN)).toEqual([0, 0]);
  });

  it('is decorative unless named', () => {
    const { container, rerender } = render(<ChangeBar added={1} removed={0} />);
    expect(container.querySelector('svg')!.getAttribute('aria-hidden')).toBe('true');
    rerender(<ChangeBar added={1} removed={0} label="1 line added" />);
    expect(container.querySelector('svg')!.getAttribute('role')).toBe('img');
  });

  it('fills the track in proportion when the change is larger than `max`', () => {
    const { container, rerender } = render(<ChangeBar added={90} removed={90} max={100} />);
    expect(widths(container)).toEqual([50, 50]);
    rerender(<ChangeBar added={150} removed={50} max={100} />);
    expect(widths(container)).toEqual([75, 25]);
  });
});
