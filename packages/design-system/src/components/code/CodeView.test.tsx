import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { CodeView } from './CodeView';

const rows = () => within(screen.getByRole('table')).getAllByRole('row').map((row) => row.textContent);

describe('CodeView', () => {
  it('numbers source from line 1, keeps an empty line, and names the region after the path', () => {
    render(<CodeView path="src/a.ts" code={'one\n\nthree\n'} />);
    expect(rows()).toEqual(['line 1one', 'line 2 ', 'line 3three']);
    expect(screen.getByRole('region', { name: 'src/a.ts' })).toHaveProperty('tabIndex', 0);
  });

  it('says how many lines are left out between two excerpts, and nothing where they meet', () => {
    render(<CodeView code={[{ from: 4, text: 'a' }, { from: 5, text: 'b' }, { from: 7, text: 'c' }, { from: 20, text: 'd' }]} />);
    expect(rows()).toEqual(['line 4a', 'line 5b', '…1 line not shown', 'line 7c', '…12 lines not shown', 'line 20d']);
  });

  it('marks part of a line, says so in words, and puts the note under it', () => {
    render(<CodeView code={'keep\ncall(x);'} marks={[{ line: 2, columns: [0, 4], tone: 'finding', note: 'Nothing defines this.' }]} />);
    expect(screen.getByText('call').tagName).toBe('MARK');
    expect(rows()).toEqual(['line 1keep', 'finding on line 2call(x);', 'Nothing defines this.']);
  });

  it('puts a range’s note under its last line, and lets a finding win over a selection', () => {
    render(<CodeView code={'a\nb\nc\nd'} marks={[{ line: 1, to: 3, note: 'All three' }, { line: 2, tone: 'finding', note: 'This one' }]} />);
    expect(rows()).toEqual(['selected line 1a', 'finding on line 2b', 'This one', 'selected line 3c', 'All three', 'line 4d']);
  });

  it('links the path when it is told where the file is', () => {
    render(<CodeView path="src/a.ts" href="https://example.com/a.ts" code="x" />);
    expect(screen.getByRole('link', { name: 'src/a.ts' })).toHaveProperty('href', 'https://example.com/a.ts');
  });

  it('says when there is no code', () => {
    render(<CodeView code="" />);
    expect(screen.getByText('No code to show.')).toBeTruthy();
    expect(screen.queryByRole('table')).toBeNull();
  });

  it('draws a finding over a selection of the same text, whichever is given first', () => {
    const { container } = render(<CodeView code="call(x)" marks={[{ line: 1, columns: [0, 7] }, { line: 1, columns: [0, 4], tone: 'finding', note: 'Slow.' }]} />);
    const marks = [...container.querySelectorAll('mark')];
    expect(marks.map((mark) => mark.textContent)).toEqual(['call', '(x)']);
    expect(marks.map((mark) => mark.className.includes('text-intent-danger'))).toEqual([true, false]);
  });
});
