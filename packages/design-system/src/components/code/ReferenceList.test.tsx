import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ReferenceList } from './ReferenceList';
import type { CodeReference } from '../../lib/code';

const at = (path: string, line: number, text = 'x', columns?: [number, number]): CodeReference => ({ path, line, text, columns });
const files = (container: HTMLElement) => [...container.querySelectorAll('details')];

describe('ReferenceList', () => {
  it('counts places, not lines, in all and for each file', () => {
    const { container } = render(<ReferenceList references={[at('a.ts', 3, 'f(f(1))', [0, 1]), at('a.ts', 3, 'f(f(1))', [2, 3]), at('b.ts', 9)]} />);
    expect(screen.getByText('3 uses in 2 files')).toBeTruthy();
    expect(files(container).map((file) => file.querySelector('summary')!.textContent)).toEqual(['a.ts2 uses', 'b.ts1 use']);
    expect(within(files(container)[0]!).getAllByRole('row').map((row) => row.textContent)).toEqual(['line 3f(f(1))']);
    expect([...files(container)[0]!.querySelectorAll('mark')].map((mark) => mark.textContent)).toEqual(['f', 'f']);
  });

  it('opens the first files only', () => {
    const { container } = render(<ReferenceList openFiles={1} references={[at('a.ts', 1), at('b.ts', 1)]} />);
    expect(files(container).map((file) => file.open)).toEqual([true, false]);
  });

  it('uses the noun it is given', () => {
    render(<ReferenceList noun={['call', 'calls']} references={[at('a.ts', 1)]} />);
    expect(screen.getByText('1 call in 1 file')).toBeTruthy();
  });

  it('says when there are none', () => {
    render(<ReferenceList references={[]} />);
    expect(screen.getByText('Nothing uses it.')).toBeTruthy();
    expect(screen.queryByRole('list')).toBeNull();
  });
});
