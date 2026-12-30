import { render } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { dotGridBackground } from '../lib/backgrounds/generators/dot-grid';
import { hexGridBackground } from '../lib/backgrounds/generators/hex-grid';
import { GeneratedBackground } from './GeneratedBackground';

describe('GeneratedBackground', () => {
  it('is a drawing in the page before any script runs, and says nothing to a screen reader', () => {
    const html = renderToStaticMarkup(<GeneratedBackground background={dotGridBackground} animated />);
    expect(html).toContain('<path');
    expect(html).toContain('aria-hidden="true"');
  });

  it('is coloured by Roles and never by a value', () => {
    const html = renderToStaticMarkup(<GeneratedBackground background={dotGridBackground} accent="secondary" accentTo="ink" />);
    expect(html).toContain('var(--ds-accent-secondary)');
    expect(html).toContain('var(--ds-text-primary)');
    expect(html).not.toMatch(/#[0-9a-f]{6}/i);
  });

  it('takes its brightness from the background, for dark and for light', () => {
    const { container } = render(<GeneratedBackground background={hexGridBackground} brightness={0.5} />);
    const { style } = container.firstElementChild as HTMLElement;
    const { dark, light } = hexGridBackground.weight.backdrop;
    expect(Number(style.getPropertyValue('--background-dark'))).toBeCloseTo(dark / 2);
    expect(Number(style.getPropertyValue('--background-light'))).toBeCloseTo(light / 2);
  });

  it('draws any moment of its loop, the same each time, and closes it', () => {
    const at = (moment?: number) => renderToStaticMarkup(<GeneratedBackground background={hexGridBackground} moment={moment} />);
    const first = at(0.3);
    expect(at(0)).toBe(at());
    expect(at(0.7)).not.toBe(first);
    expect(at(0.3)).toBe(first);
    expect(at(1)).toBe(at(0));
  });

  it('never goes past full strength', () => {
    const { container } = render(<GeneratedBackground background={dotGridBackground} use="art" brightness={4} />);
    expect((container.firstElementChild as HTMLElement).style.getPropertyValue('--background-dark')).toBe('1');
  });
});
