import { render, screen } from '@testing-library/react';
import { createRef } from 'react';
import { describe, expect, it } from 'vitest';
import { Breadcrumbs } from './Breadcrumbs';

const items = [{ label: 'Docs', href: '/docs' }, { label: 'Install' }];

describe('Breadcrumbs', () => {
  it('keeps its name until a caller gives another', () => {
    const { rerender } = render(<Breadcrumbs items={items} aria-label={undefined} />);
    expect(screen.getByRole('navigation', { name: 'Breadcrumb' })).toBeTruthy();

    rerender(<Breadcrumbs items={items} aria-label="Fil d’Ariane" />);
    expect(screen.getByRole('navigation', { name: 'Fil d’Ariane' })).toBeTruthy();
  });

  it('leaves the ref empty when there is nothing to show', () => {
    const ref = createRef<HTMLElement>();
    const { rerender } = render(<Breadcrumbs ref={ref} items={items} />);
    expect(ref.current).toBe(screen.getByRole('navigation'));

    rerender(<Breadcrumbs ref={ref} items={[]} />);
    expect(ref.current).toBeNull();
  });
});
