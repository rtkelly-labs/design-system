import { readFileSync } from 'node:fs';
import path from 'node:path';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import * as drawn from './drawn';
import { CloseIcon } from './index';
import { iconProblems } from './iconProblems';
import * as material from './material';
import source from './material.json';

describe('icons', () => {
  it('ships every icon material.json names, and no other', () => {
    expect(Object.keys(material).sort()).toEqual(Object.keys(source.icons).map((name) => `${name}Icon`).sort());
  });

  it('follows the text it is in, unless it is given a size', () => {
    const { container, rerender } = render(<CloseIcon />);
    const icon = () => container.querySelector('svg')!;
    expect(icon().getAttribute('width')).toBe('1.25em');
    rerender(<CloseIcon size="xl" />);
    expect(icon().getAttribute('width')).toBe('32');
  });

  it('points the other way right to left, where it points along the line', () => {
    const mirrored = Object.entries(material).filter(([, Icon]) => render(<Icon />).container.querySelector('svg')!.classList.contains('rtl:-scale-x-100'));
    expect(mirrored.map(([name]) => name).sort()).toEqual(['ArrowLeftIcon', 'ArrowRightIcon', 'ChevronLeftIcon', 'ChevronRightIcon']);
  });

  it('is hidden, unless it is given something to say', () => {
    const { container, rerender } = render(<CloseIcon />);
    expect(container.querySelector('svg')!.getAttribute('aria-hidden')).toBe('true');
    rerender(<CloseIcon label="Failed" />);
    expect(screen.getByRole('img', { name: 'Failed' })).toBeTruthy();
  });
});

describe('the icons drawn here', () => {
  const paths = [...readFileSync(path.join(import.meta.dirname, 'drawn.ts'), 'utf8').matchAll(/drawIcon\('(\w+)', '([^']+)'(?:, '([^']+)')?\)/g)];

  it('finds them all', () => {
    expect(paths.map(([, name]) => `${name}Icon`).sort()).toEqual(Object.keys(drawn).sort());
  });

  it.each(paths.map(([, name, d, lead = '']) => [name, d! + lead]))('draws %s as Material would', (_, d) => {
    expect(iconProblems(d!)).toEqual([]);
  });

  it.each([
    ['a curve', 'M4 4C4 8 8 8 8 4', 'only straight lines'],
    ['a rounded corner', 'M4 4h8a2 2 0 0 1 2 2v8', 'whole circle'],
    ['a line at an odd angle', 'M4 4L10 7', '0, 45 or 90'],
    ['a line off the grid', 'M4.5 4h8', 'whole numbers'],
    ['a line in the margin', 'M2 4h8', 'margin clear'],
    ['a circle in the margin', 'M2 12a10 10 0 0 1 20 0a10 10 0 0 1 -20 0', 'margin clear'],
  ])('finds %s', (_, d, problem) => {
    expect(iconProblems(d).join()).toContain(problem);
  });

  it('allows a whole circle', () => {
    expect(iconProblems('M3 12a9 9 0 0 1 18 0a9 9 0 0 1 -18 0')).toEqual([]);
  });
});
