import { render, screen } from '@testing-library/react';
import { createRef } from 'react';
import { describe, expect, it } from 'vitest';
import { Swatch, SwatchGroup } from './Swatch';

const well = (root: ParentNode) => root.querySelector<HTMLElement>('[data-slot="swatch-well"]')!;

describe('Swatch', () => {
  it('names the colour in text, and hides the well', () => {
    const { container } = render(<Swatch name="accent-primary" detail="4.8:1" value="var(--ds-accent-primary)" />);
    expect(well(container).style.backgroundColor).toBe('var(--ds-accent-primary)');
    expect(well(container).getAttribute('aria-hidden')).toBe('true');
    expect(screen.getByText('accent-primary')).toBeTruthy();
    expect(screen.getByText('4.8:1')).toBeTruthy();
  });

  it('draws an empty outline where there is no colour, and still says its name', () => {
    const { container } = render(<Swatch name="None" value={null} />);
    expect(well(container).className).toContain('border-dashed');
    expect(well(container).style.backgroundColor).toBe('');
    expect(screen.getByText('None').closest('[data-slot="swatch-label"]')?.className).toBe('sr-only');
  });

  it('is as wide as its column when stacked', () => {
    const { container } = render(<Swatch name="Red" value="red" layout="stacked" />);
    expect(well(container).className).toContain('w-full');
    expect(well(container).className).not.toContain('w-10');
  });

  it('passes a ref and attributes on', () => {
    const ref = createRef<HTMLDivElement>();
    render(<Swatch ref={ref} name="Red" value="red" title="Danger" />);
    expect(ref.current).toBe(screen.getByTitle('Danger'));
  });
});

describe('SwatchGroup', () => {
  it('lists its colours under a heading, in the order given', () => {
    const { container } = render(<SwatchGroup title="Intents" entries={{ warning: 'orange', danger: 'red' }} size="sm" />);
    expect(screen.getByRole('heading', { level: 3, name: 'Intents' })).toBeTruthy();
    const drawn = [...container.querySelectorAll<HTMLElement>('[data-slot="swatch"]')];
    expect(drawn.map((each) => [each.textContent, well(each).style.backgroundColor])).toEqual([['warning', 'orange'], ['danger', 'red']]);
    expect(drawn.every((each) => well(each).className.includes('h-6'))).toBe(true);
  });
});
