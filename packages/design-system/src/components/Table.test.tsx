import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Table, TableBody, TableCaption, TableCell, TableFooter, TableHead, TableHeader, TableRow } from './Table';

/**
 * A compound API, so the thing worth asserting is that the parts still produce a
 * real table — the semantics a screen reader and a crawler both read.
 *
 * `Table` also wraps itself in a scroll container, which is why the `data-slot`
 * names matter: a consumer adjusting the cell padding has to be able to reach
 * past the wrapper.
 */
describe('Table', () => {
  const Example = () => (
    <Table>
      <TableCaption>Quarterly figures</TableCaption>
      <TableHeader>
        <TableRow>
          <TableHead>Quarter</TableHead>
          <TableHead>Revenue</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        <TableRow>
          <TableCell>Q1</TableCell>
          <TableCell>120</TableCell>
        </TableRow>
      </TableBody>
      <TableFooter>
        <TableRow>
          <TableCell>Total</TableCell>
          <TableCell>120</TableCell>
        </TableRow>
      </TableFooter>
    </Table>
  );

  it('renders a table with its rows, headers and cells', () => {
    render(<Example />);
    expect(screen.getByRole('table')).toBeDefined();
    expect(screen.getAllByRole('columnheader')).toHaveLength(2);
    expect(screen.getAllByRole('row')).toHaveLength(3);
    expect(screen.getByRole('cell', { name: 'Q1' })).toBeDefined();
  });

  it('names the table with its caption', () => {
    render(<Example />);
    expect(screen.getByRole('table', { name: 'Quarterly figures' })).toBeDefined();
  });

  it('scopes a header cell to its column unless told it heads a row', () => {
    render(
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Node</TableHead>
            <TableHead>Load</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          <TableRow>
            <TableHead scope="row">edge-1</TableHead>
            <TableCell>0.4</TableCell>
          </TableRow>
        </TableBody>
      </Table>,
    );
    expect(screen.getAllByRole('columnheader').map((th) => th.getAttribute('scope'))).toEqual(['col', 'col']);
    const rowHeader = screen.getByRole('rowheader', { name: 'edge-1' });
    expect(rowHeader.getAttribute('scope')).toBe('row');
    // A row header takes the body cell's geometry, not the column header's
    // display face — it reads as the first cell of its row.
    expect(rowHeader.className).not.toContain('uppercase');
  });

  it('exposes every part with a data-slot', () => {
    const { container } = render(<Example />);
    for (const slot of ['table-container', 'table', 'table-caption', 'table-header', 'table-body', 'table-footer', 'table-row', 'table-head', 'table-cell']) {
      expect(container.querySelector(`[data-slot="${slot}"]`)).not.toBeNull();
    }
  });

  it('merges a caller className on the table and on the container separately', () => {
    const { container } = render(<Table className="mt-4" containerClassName="max-w-md"><TableBody><TableRow><TableCell>x</TableCell></TableRow></TableBody></Table>);
    expect(container.querySelector('[data-slot="table"]')?.className).toContain('mt-4');
    expect(container.querySelector('[data-slot="table-container"]')?.className).toContain('max-w-md');
  });
});

/** DESIGN.md §6: a table header is never strong, at any appearance. */
describe('Table headers are never strong', () => {
  it.each(['grid', 'quiet', 'index'] as const)('%s: no upper case, no tracking, no accent ink', (appearance) => {
    render(
      <Table appearance={appearance}>
        <TableHeader>
          <TableRow>
            <TableHead>Node</TableHead>
          </TableRow>
        </TableHeader>
      </Table>,
    );
    const tokens = screen.getByRole('columnheader').className.split(/\s+/);
    expect(tokens).not.toContain('uppercase');
    expect(tokens).not.toContain('tracking-wider');
    expect(tokens.some((t) => t.startsWith('text-accent-'))).toBe(false);
    expect(tokens).toContain('text-content-secondary');
  });
});

/** Quiet frames are 1px; the grid draws 2px only when a strong molecule holds it. */
describe('Table grid weight', () => {
  it('draws a 1px grid by default and 2px only under strong', () => {
    const { container } = render(
      <Table>
        <TableBody>
          <TableRow>
            <TableCell>a</TableCell>
          </TableRow>
        </TableBody>
      </Table>,
    );
    const box = container.querySelector('[data-slot="table-container"]')!.className.split(/\s+/);
    const cell = screen.getByRole('cell').className.split(/\s+/);
    expect(box).toContain('border');
    expect(box).not.toContain('border-2');
    expect(box).toContain('strong:border-2');
    expect(cell).toContain('border-r');
    expect(cell).not.toContain('border-r-2');
    expect(cell).toContain('strong:border-r-2');
  });
});

/** ADR 0011: a density is a step on the control scale, so a row and the controls in it share a height. */
describe('Table density', () => {
  it.each([
    ['comfortable', 'md'],
    ['compact', 'sm'],
  ] as const)('%s rows are control-size %s', (density, size) => {
    const { container } = render(
      <Table density={density}>
        <TableBody>
          <TableRow>
            <TableCell>a</TableCell>
          </TableRow>
        </TableBody>
      </Table>,
    );
    expect(container.querySelector('[data-slot="table-container"]')?.getAttribute('data-control-size')).toBe(size);
    expect(screen.getByRole('cell').className.split(/\s+/)).toContain('h-control');
  });
});

/** DESIGN.md §5: a selected item is marked by an accent fill or edge, never one surface against another. */
describe('Table selection', () => {
  it('marks a selected row with an accent edge, not a surface fill', () => {
    render(
      <Table>
        <TableBody>
          <TableRow data-state="selected">
            <TableCell>a</TableCell>
          </TableRow>
        </TableBody>
      </Table>,
    );
    const tokens = screen.getByRole('row').className.split(/\s+/);
    expect(tokens.some((t) => t.startsWith('data-[state=selected]:bg-surface'))).toBe(false);
    expect(tokens.some((t) => t.startsWith('data-[state=selected]:') && t.includes('--ds-accent-primary'))).toBe(true);
  });
});
