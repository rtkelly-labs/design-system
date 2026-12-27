import { createRef } from 'react';
import type { ReactNode, Ref } from 'react';
import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { NoteBlock } from './NoteBlock';
import { StatCard } from './StatCard';
import { TLDR } from './TLDR';

const ROOT = { className: 'my-0 max-w-sm', id: 'root', 'aria-label': 'A box', style: { gridColumn: '1 / 3' } } as const;

const CASES: [string, (ref: Ref<HTMLDivElement>) => ReactNode][] = [
  ['note-block', (ref) => <NoteBlock ref={ref} {...ROOT}>n</NoteBlock>],
  ['tldr', (ref) => <TLDR ref={ref} {...ROOT}>t</TLDR>],
  ['stat-card', (ref) => <StatCard ref={ref} {...ROOT} title="Users" value={1} />],
];

describe.each(CASES)('%s, placed by its caller', (slot, element) => {
  it('hands ref, attributes and style to its root', () => {
    const ref = createRef<HTMLDivElement>();
    const { container } = render(element(ref));
    const root = container.firstElementChild as HTMLElement;
    expect(ref.current).toBe(root);
    expect(root.dataset.slot).toBe(slot);
    expect(root.id).toBe('root');
    expect(root.getAttribute('aria-label')).toBe('A box');
    expect(root.style.gridColumn).toBe('1 / 3');
  });

  it('lets a className replace its own spacing, with no inline margin or padding in the way', () => {
    const { container } = render(element(null));
    const root = container.firstElementChild as HTMLElement;
    const classes = root.className.split(/\s+/);
    expect(classes).toEqual(expect.arrayContaining(['my-0', 'max-w-sm']));
    expect(classes.filter((c) => /^my-/.test(c))).toEqual(['my-0']);
    expect(root.style.margin).toBe('');
    expect(root.style.padding).toBe('');
  });
});
