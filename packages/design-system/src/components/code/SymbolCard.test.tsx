import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { CodeSymbol } from '../../lib/code';
import { CodeView } from './CodeView';
import { SymbolCard } from './SymbolCard';
import { SymbolPopover } from './SymbolPopover';

const total: CodeSymbol = { name: 'total', kind: 'function', container: 'cart', path: 'src/cart.ts', line: 12, uses: { count: 1200, files: 1 } };

describe('SymbolCard', () => {
  it('says what a name is, where, and how much uses it', () => {
    render(<SymbolCard symbol={{ ...total, href: '#L12' }} />);
    expect(screen.getByRole('region', { name: 'total' })).toBeTruthy();
    expect(screen.getByText('function in cart')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'cart.ts, line 12' })).toHaveProperty('hash', '#L12');
    expect(screen.getByText('1,200 uses in 1 file')).toBeTruthy();
  });

  it('says when nothing uses it, and leaves out what it is not told', () => {
    const { container, rerender } = render(<SymbolCard symbol={{ name: 'f', kind: 'function', uses: { count: 0, files: 0 } }} />);
    expect(screen.getByText('Nothing uses it')).toBeTruthy();
    rerender(<SymbolCard symbol={{ name: 'f', kind: 'function' }} />);
    expect(container.textContent).toBe('ffunction');
  });

  it('takes other words for its details', () => {
    render(<SymbolCard symbol={{ ...total, uses: { count: 0, files: 0 } }} labels={{ unused: 'Unbenutzt' }} />);
    expect(screen.getByText('Unbenutzt')).toBeTruthy();
  });
});

describe('SymbolPopover', () => {
  it('opens the details from the name, and names the popover after the symbol', async () => {
    render(<SymbolPopover symbol={total}>Total</SymbolPopover>);
    expect(screen.queryByRole('dialog')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Total' }));
    expect((await screen.findByRole('dialog', { name: 'total' })).textContent).toContain('1,200 uses in 1 file');
  });

  it('takes other words for the details it opens', async () => {
    render(<SymbolPopover symbol={{ ...total, uses: { count: 0, files: 0 } }} labels={{ unused: 'Unbenutzt' }} defaultOpen />);
    expect((await screen.findByRole('dialog', { name: 'total' })).textContent).toContain('Unbenutzt');
  });

  it('stands in a line of code without marking the line', () => {
    const { container } = render(<CodeView code="return total(rows);" marks={[{ line: 1, columns: [7, 12], tone: 'plain', render: (text) => <SymbolPopover symbol={total}>{text}</SymbolPopover> }]} />);
    expect(screen.getByRole('button', { name: 'total' })).toBeTruthy();
    expect(screen.getByRole('row').textContent).toBe('line 1return total(rows);');
    expect(container.querySelector('mark')).toBeNull();
  });

  it('stands for a whole line when the mark names no part of it', () => {
    const { container } = render(<CodeView code={'total(rows);\nend();'} marks={[{ line: 1, to: 2, tone: 'plain', render: (text) => <SymbolPopover symbol={total}>{text}</SymbolPopover> }]} />);
    expect(screen.getAllByRole('button').map((name) => name.textContent)).toEqual(['total(rows);', 'end();']);
    expect(container.querySelector('mark')).toBeNull();
  });
});
