import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { TYPE_ROLES } from '../../../theme/type';
import { TypeSpecimen } from './TypeSpecimen';

describe('TypeSpecimen', () => {
  it('shows every role, by name and with what it is for', () => {
    render(<TypeSpecimen />);
    expect(screen.getAllByRole('term').map((term) => term.textContent)).toEqual(Object.keys(TYPE_ROLES));
    for (const { use } of Object.values(TYPE_ROLES)) expect(screen.getByText(use)).toBeTruthy();
  });

  it('takes your own words for a role, and keeps the rest', () => {
    render(<TypeSpecimen samples={{ heading: 'Auszahlungen in Bearbeitung' }} />);
    expect(screen.getByText('Auszahlungen in Bearbeitung')).toBeTruthy();
    expect(screen.getByText('Account name')).toBeTruthy();
  });

  it('declares a set only when given one, so it can take its container’s', () => {
    const { container, rerender } = render(<TypeSpecimen />);
    expect(container.querySelector('[data-type-set]')).toBeNull();
    rerender(<TypeSpecimen set="dense" />);
    expect(container.querySelector('[data-type-set="dense"]')).toBeTruthy();
  });
});
