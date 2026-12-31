import { fireEvent, render, screen } from '@testing-library/react';
import { createRef } from 'react';
import { describe, expect, it, vi } from 'vitest';
import type { CodeSymbol } from '../../lib/code';
import { SymbolPopover } from './SymbolPopover';

const symbol: CodeSymbol = {
  name: 'parseFilter',
  kind: 'function',
  container: 'filters',
  signature: 'parseFilter(text: string): Filter | null',
  path: 'src/lib/filters.ts',
  line: 137,
  uses: { count: 1, files: 1 },
};

describe('SymbolPopover', () => {
  it('is a button in the text that opens what the name stands for', async () => {
    render(<p>Call <SymbolPopover symbol={symbol} /> first.</p>);
    const trigger = screen.getByRole('button', { name: 'parseFilter' });
    expect(trigger.getAttribute('type')).toBe('button');
    expect(trigger.getAttribute('aria-expanded')).toBe('false');

    fireEvent.click(trigger);
    const dialog = await screen.findByRole('dialog', { name: 'parseFilter' });
    for (const text of ['function in filters', symbol.signature!, 'filters.ts, line 137', '1 use in 1 file']) expect(dialog.textContent).toContain(text);
  });

  it('can be called something else in the text, and still names the symbol when open', async () => {
    const onOpenChange = vi.fn();
    render(<SymbolPopover symbol={symbol} onOpenChange={onOpenChange}>the parser</SymbolPopover>);
    fireEvent.click(screen.getByRole('button', { name: 'the parser' }));
    expect(await screen.findByRole('dialog', { name: 'parseFilter' })).toBeTruthy();
    expect(onOpenChange.mock.calls[0]?.[0]).toBe(true);
  });

  it('gives its button to the caller', () => {
    const ref = createRef<HTMLButtonElement>();
    render(<SymbolPopover ref={ref} symbol={symbol} id="parser" className="text-accent-primary" />);
    expect(ref.current).toBe(screen.getByRole('button'));
    expect(ref.current?.id).toBe('parser');
    expect(ref.current?.className).toContain('text-accent-primary');
    expect(ref.current?.className).not.toContain('text-inherit');
  });
});
