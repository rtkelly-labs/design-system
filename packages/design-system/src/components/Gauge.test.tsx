import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Gauge } from './Gauge';

describe('Gauge', () => {
  it('renders a block gauge with role="meter"', () => {
    render(<Gauge value={50} showValue />);

    const meter = screen.getByRole('meter');
    expect(meter).toBeDefined();
    expect(meter.getAttribute('aria-valuenow')).toBe('50');
    expect(meter.getAttribute('aria-valuemin')).toBe('0');
    expect(meter.getAttribute('aria-valuemax')).toBe('100');
    expect(screen.getByText('50%')).toBeDefined();
  });

  it('clamps value between min and max', () => {
    render(<Gauge value={150} min={0} max={100} showValue />);
    const meter = screen.getByRole('meter');
    expect(meter.getAttribute('aria-valuenow')).toBe('100');
    expect(screen.getByText('100%')).toBeDefined();
  });

  it('draws brackets only when asked', () => {
    const { container, rerender } = render(<Gauge value={50} />);
    expect(container.textContent).not.toMatch(/[[\]]/);
    rerender(<Gauge value={50} brackets={['[', ']']} />);
    expect(container.textContent).toMatch(/^\[.*\]$/);
  });

  it('renders target pin glyph', () => {
    const { container } = render(
      <Gauge value={30} target={70} length={10} />,
    );
    expect(container.textContent).toContain('|');
  });

  it('renders alternative glyph variants', () => {
    const { container: lineContainer } = render(
      <Gauge value={50} variant="line" length={10} />,
    );
    expect(lineContainer.textContent).toContain('=');
  });

  it('formats custom value readout', () => {
    render(
      <Gauge
        value={42}
        showValue
        valueFormat={(val) => `${val} ms`}
      />,
    );
    expect(screen.getByText('42 ms')).toBeDefined();
  });

  it('emits no palette-pinned class', () => {
    const FORBIDDEN =
      /brutalist-|--color-white|--border-color|zinc-|-red-\d|bg-black|text-white|border-white/;
    const { container } = render(
      <Gauge value={50} target={80} accent="primary" showValue />,
    );

    for (const node of container.querySelectorAll<HTMLElement>('*')) {
      const cls = typeof node.className === 'string' ? node.className : (node.getAttribute('class') ?? '');
      expect(cls, `${node.tagName} pins a palette entry`).not.toMatch(
        FORBIDDEN,
      );
    }
  });
});
