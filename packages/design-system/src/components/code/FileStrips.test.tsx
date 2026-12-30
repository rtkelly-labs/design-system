import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { FileStrips } from './FileStrips';

const files = [
  { path: 'src/a.ts', lines: 200, href: '#a', marks: [{ line: 101, tone: 'finding' as const }, { line: 1, to: 50 }] },
  { path: 'src/b.ts', lines: 50, marks: [] },
];
const strips = (container: HTMLElement) => [...container.querySelectorAll('svg')];

describe('FileStrips', () => {
  it('draws every file to the scale of the longest', () => {
    const { container } = render(<FileStrips files={files} />);
    expect(strips(container).map((strip) => strip.getAttribute('width'))).toEqual(['100%', '25%']);
    expect(screen.getByText('Each bar is as long as its file. The longest is 200 lines.')).toBeTruthy();
  });

  it('marks where in the file, with a finding painted last', () => {
    const { container } = render(<FileStrips files={files} />);
    expect([...strips(container)[0]!.querySelectorAll('rect')].map((mark) => [mark.getAttribute('x'), mark.getAttribute('width')])).toEqual([['0%', '25%'], ['50%', '0.5%']]);
  });

  it('says in words what the bar shows', () => {
    render(<FileStrips files={files} noun={['use', 'uses']} />);
    expect(screen.getAllByRole('listitem').map((item) => item.textContent)).toEqual(['src/a.ts2 uses, 1 finding, in 200 lines', 'src/b.ts0 uses, in 50 lines']);
    expect(screen.getByRole('link', { name: 'src/a.ts' })).toHaveProperty('hash', '#a');
  });

  it('says when there are none', () => {
    render(<FileStrips files={[]} />);
    expect(screen.getByText('No files to show.')).toBeTruthy();
  });

  it('still marks one line of a very long file', () => {
    const { container } = render(<FileStrips files={[{ path: 'big.ts', lines: 100_000, marks: [{ line: 1 }] }]} />);
    expect(container.querySelector('rect')!.getAttribute('width')).toBe('0.01%');
  });
});
