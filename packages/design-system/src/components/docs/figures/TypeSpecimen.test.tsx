import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { TYPE_ROLES } from '../../../theme/type';
import { TypeSpecimen } from './TypeSpecimen';

const roles = Object.entries(TYPE_ROLES);

describe('TypeSpecimen', () => {
  it('has a row for every role, headed by its name and what it is for', () => {
    render(<TypeSpecimen />);
    expect(screen.getAllByRole('rowheader').map((header) => header.textContent)).toEqual(roles.map(([name, { use }]) => `${name}${use}`));
  });

  it('draws a column in each set you name, your own included', () => {
    render(<TypeSpecimen sets={['page', 'reading']} />);
    expect(screen.getAllByRole('columnheader').map((header) => header.textContent)).toEqual(['Role', 'Page', 'Reading']);
    const cells = within(screen.getByRole('row', { name: /^body/ })).getAllByRole('cell');
    expect(cells.map((cell) => cell.dataset.typeSet)).toEqual(['page', 'reading']);
  });

  it('takes its container’s set when none is named', () => {
    render(<TypeSpecimen />);
    for (const cell of screen.getAllByRole('cell')) expect(cell.dataset.typeSet).toBeUndefined();
  });

  it('takes your own words for a role, and keeps the rest', () => {
    render(<TypeSpecimen samples={{ 'heading-3': 'Auszahlungen in Bearbeitung' }} />);
    expect(screen.getByText('Auszahlungen in Bearbeitung')).toBeTruthy();
    expect(screen.getByText('Paid this month')).toBeTruthy();
  });

  it('takes other words for what a role is for', () => {
    render(<TypeSpecimen labels={{ use: ({ role }) => `Zweck von ${role}` }} />);
    expect(screen.getByText('Zweck von stat')).toBeTruthy();
  });
});
