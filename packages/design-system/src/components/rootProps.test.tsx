import { createRef } from 'react';
import type { ReactNode, Ref } from 'react';
import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { NoteBlock } from './NoteBlock';
import { StatCard } from './StatCard';
import { TLDR } from './TLDR';

const ROOT = { id: 'root', 'aria-label': 'A box', style: { gridColumn: '1 / 3' } } as const;

type Place = { ref?: Ref<HTMLDivElement>; className?: string };

const CASES: [string, (place: Place) => ReactNode][] = [
  ['note-block', (place) => <NoteBlock {...ROOT} {...place}>n</NoteBlock>],
  ['tldr', (place) => <TLDR {...ROOT} {...place}>t</TLDR>],
  ['stat-card', (place) => <StatCard {...ROOT} {...place} title="Users" value={1} />],
];

// Each box's own spacing, which a caller must be able to replace.
const SPACING: Record<string, { own: string; caller: string }> = {
  'note-block': { own: 'my-6', caller: 'my-0' },
  tldr: { own: 'my-8', caller: 'my-0' },
  // A guard, not proof of a fix: StatCard already let a className win. It has padding and no margin.
  'stat-card': { own: 'p-6', caller: 'p-2' },
};

describe.each(CASES)('%s, placed by its caller', (slot, element) => {
  it('hands ref, attributes and style to its root', () => {
    const ref = createRef<HTMLDivElement>();
    const { container } = render(element({ ref }));
    const root = container.firstElementChild as HTMLElement;
    expect(ref.current).toBe(root);
    expect(root.dataset.slot).toBe(slot);
    expect(root.id).toBe('root');
    expect(root.getAttribute('aria-label')).toBe('A box');
    expect(root.style.gridColumn).toBe('1 / 3');
  });

  it('lets a className replace its own spacing, with no inline margin or padding in the way', () => {
    const { own, caller } = SPACING[slot]!;
    const { container, rerender } = render(element({}));
    const root = container.firstElementChild as HTMLElement;
    expect([...root.classList]).toContain(own);
    rerender(element({ className: `${caller} max-w-sm` }));
    expect([...root.classList]).toEqual(expect.arrayContaining([caller, 'max-w-sm']));
    expect([...root.classList]).not.toContain(own);
    expect(root.style.margin).toBe('');
    expect(root.style.padding).toBe('');
  });
});
