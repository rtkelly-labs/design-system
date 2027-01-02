import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { DependencyLink } from './DependencyLink';

const use = (path: string) => ({ path, line: 1, text: 'use();' });
const dashes = (container: HTMLElement) => [...container.querySelectorAll('line')].map((line) => line.hasAttribute('stroke-dasharray'));

describe('DependencyLink', () => {
  it('lists the lines behind a link in one direction', () => {
    const { container } = render(<DependencyLink from="Cart" to="Pricing" references={[use('cart.ts')]} />);
    expect(screen.getByRole('region', { name: 'Cart uses Pricing' })).toBeTruthy();
    expect(screen.getByText('1 place in 1 file')).toBeTruthy();
    expect(screen.queryByText(/use each other/)).toBeNull();
    expect(dashes(container)).toEqual([false]);
  });

  it('says when two use each other, and lists both ways', () => {
    const { container } = render(<DependencyLink from="Cart" to="Pricing" references={[use('cart.ts')]} back={[use('pricing.ts')]} />);
    expect(screen.getByText('They use each other, so neither can change alone.')).toBeTruthy();
    expect([...container.querySelectorAll('[data-slot="dependency-link-way"] > p')].map((title) => title.textContent)).toEqual(['Cart uses Pricing', 'Pricing uses Cart']);
    expect(dashes(container)).toEqual([false, false]);
  });

  it('dashes a link that no line makes, and says so', () => {
    const { container } = render(<DependencyLink from="Web" to="Api" references={[]} labels={{ link: ({ from, to }) => `${from} calls ${to}` }} />);
    expect(dashes(container)).toEqual([true]);
    expect(screen.getByText(/^No line was found/)).toBeTruthy();
    expect(screen.getByText('Web calls Api')).toBeTruthy();
  });

  it('hands its words to the lines it lists', () => {
    render(<DependencyLink from="Cart" to="Pricing" references={[use('cart.ts')]} labels={{ line: 'Zeile' }} />);
    expect(screen.getByRole('row').textContent).toBe('Zeile 1use();');
    expect(screen.getByText('1 place in 1 file')).toBeTruthy();
  });
});
