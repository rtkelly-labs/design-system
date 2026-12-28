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

  it('is as quiet as a backdrop until the words have been measured', () => {
    const { container } = render(<GeneratedBackground background={hexGridBackground} use="art" clearSpace />);
    const { style } = container.firstElementChild as HTMLElement;
    expect(Number(style.getPropertyValue('--background-dark'))).toBeCloseTo(hexGridBackground.weight.backdrop.dark);
    expect(Number(style.getPropertyValue('--background-live-dark'))).toBeCloseTo(hexGridBackground.weight.art.dark);
    const strongest = (html: string): number => Math.max(...[...html.matchAll(/opacity="([\d.]+)"/g)].map((found) => Number(found[1])));
    expect(strongest(container.innerHTML)).toBeLessThan(0.3);
  });

  it('is drawn past every edge when it can be pulled away from them', () => {
    const { container } = render(<GeneratedBackground background={dotGridBackground} fluid />);
    expect(container.querySelector('svg')!.getAttribute('viewBox')).toBe('72 72 1280 720');
  });

  it('never goes past full strength', () => {
    const { container } = render(<GeneratedBackground background={dotGridBackground} use="art" brightness={4} />);
    expect((container.firstElementChild as HTMLElement).style.getPropertyValue('--background-dark')).toBe('1');
  });
});
