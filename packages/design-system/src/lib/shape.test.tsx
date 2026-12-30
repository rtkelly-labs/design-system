import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Badge } from '../components/Badge';
import { PageHeader } from '../components/PageHeader';
import { StatCard } from '../components/StatCard';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/Table';
import { SHAPE_KINDS, type ShapeNode, captureShape, formatShape, shapeClass } from './shape';

/** A table of `rows` rows, each holding whatever `cell` returns. */
function Rows({ rows, cell }: { rows: number; cell: (row: number, column: number) => string }) {
  return (
    <Table label="Rows">
      <TableHeader>
        <TableRow>
          <TableHead>Name</TableHead>
          <TableHead>State</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {Array.from({ length: rows }, (_, row) => (
          <TableRow key={row}>
            <TableCell>{cell(row, 0)}</TableCell>
            <TableCell>{cell(row, 1)}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

const outline = (element: Element) => formatShape(captureShape(element, { geometry: false }));

describe('shapeClass', () => {
  it('styles nothing outside shape mode: every utility it returns is behind the shape variant', () => {
    for (const kind of SHAPE_KINDS) {
      for (const utility of shapeClass(kind).split(' ')) expect(utility).toMatch(/^shape:/);
    }
  });

  it('gives every kind but a table cell one line of block size, so an empty element does not collapse', () => {
    for (const kind of SHAPE_KINDS) {
      const utilities = shapeClass(kind).split(' ');
      if (kind === 'cell') {
        expect(utilities).not.toContain('shape:h-lh');
        continue;
      }
      expect(utilities).toContain('shape:h-lh');
      expect(utilities).toContain('shape:box-content');
    }
  });

  it('sizes every inline kind by a fixed width, never by its content', () => {
    for (const kind of ['label', 'title', 'phrase', 'figure'] as const) {
      expect(shapeClass(kind)).toMatch(/shape:w-\[\d+ch\]/);
      expect(shapeClass(kind)).toContain('shape:whitespace-nowrap');
    }
  });
});

describe('captureShape', () => {
  it('reads a component as its slots, with its content as typed placeholders', () => {
    const { container } = render(<StatCard title="Latency" value="18ms" change="-3ms" subtitle="p95 across regions" />);

    expect(outline(container)).toBe(
      [
        '(root)',
        '  stat-card',
        '    statcard-header',
        '      statcard-label [label]',
        '    statcard-value-row',
        '      statcard-value [figure]',
        '      statcard-change [figure]',
        '    statcard-detail [phrase]',
      ].join('\n'),
    );
  });

  it('is the same for any content of the same structure', () => {
    const short = render(<StatCard title="Up" value="1" subtitle="ok" />).container;
    const long = render(
      <StatCard title="Requests served from the edge cache" value="1,204,331" subtitle="Across every region, over the last thirty days" />,
    ).container;

    expect(outline(long)).toBe(outline(short));
  });

  it('does not descend into a placeholder, whose children are content', () => {
    const { container } = render(
      <StatCard title="State" value={0} subtitle="x" />,
    );
    const label = captureShape(container, { geometry: false }).children[0]!.children[0]!.children[0]!;

    expect(label).toMatchObject({ slot: 'statcard-label', shape: 'label', children: [] });
  });

  it('marks a table for fixed columns, and every cell as a placeholder', () => {
    const { container } = render(<Rows rows={1} cell={() => 'x'} />);

    expect(container.querySelector('[data-slot="table"]')?.className).toContain('shape:table-fixed');
    for (const cell of container.querySelectorAll('td, th')) expect(cell.getAttribute('data-shape')).toBe('cell');
  });

  it('keeps an element marked only with data-shape, as an unslotted placeholder', () => {
    const { container } = render(<PageHeader title="Runs" subtitle="Everything that ran today" />);

    // The title's line is a Toolbar (ADR 0012): layout, so slotted but unshaped.
    expect(outline(container)).toBe(
      ['(root)', '  page-header', '    toolbar', '      toolbar-start', '        inline', '          [title]', '    [phrase]'].join('\n'),
    );
  });

  it('treats a Badge as one label, whatever it says', () => {
    const { container } = render(<Badge accent="quiet">3 FAILING</Badge>);

    expect(outline(container)).toBe(['(root)', '  badge [label]'].join('\n'));
  });
});

describe('formatShape', () => {
  it('writes a run of identical siblings once, with a count', () => {
    const { container } = render(<Rows rows={3} cell={(row, column) => `r${row}c${column}`} />);

    expect(outline(container)).toBe(
      [
        '(root)',
        '  table-container',
        '    table',
        '      table-header',
        '        table-row',
        '          table-head [cell] ×2',
        '      table-body',
        '        table-row ×3',
        '          table-cell [cell] ×2',
      ].join('\n'),
    );
  });

  it('counts only consecutive siblings, so order stays visible', () => {
    const node = {
      slot: 'list',
      shape: null,
      box: null,
      children: [
        { slot: 'a', shape: null, box: null, children: [] },
        { slot: 'b', shape: null, box: null, children: [] },
        { slot: 'a', shape: null, box: null, children: [] },
        { slot: 'a', shape: null, box: null, children: [] },
      ],
    };

    expect(formatShape(node)).toBe(['list', '  a', '  b', '  a ×2'].join('\n'));
  });

  it('formats each subtree once, so a deep page is linear rather than exponential in its depth', () => {
    // Formatting every child twice — once to compare, once to write — was 2^depth calls: forty
    // levels would not finish.
    const depth = 40;
    let node: ShapeNode = { slot: 'leaf', shape: 'label', box: null, children: [] };
    for (let level = depth - 1; level >= 0; level -= 1) {
      node = { slot: `level-${level}`, shape: null, box: null, children: [node] };
    }

    const started = performance.now();
    const lines = formatShape(node).split('\n');
    expect(performance.now() - started).toBeLessThan(1000);

    expect(lines).toHaveLength(depth + 1);
    expect(lines[0]).toBe('level-0');
    expect(lines[depth]).toBe(`${'  '.repeat(depth)}leaf [label]`);
  });
});

describe('captureShape with geometry', () => {
  /** jsdom has no layout, so each element is given the box it would have. */
  function place(element: Element, x: number, y: number, width: number, height: number) {
    const rect = { left: x, top: y, x, y, width, height, right: x + width, bottom: y + height };
    element.getBoundingClientRect = () => ({ ...rect, toJSON: () => rect }) as DOMRect;
    element.getClientRects = () => (width || height ? [rect] : []) as unknown as DOMRectList;
  }

  it('measures each node from the root, and writes every node out', () => {
    const { container } = render(
      <div data-slot="page">
        <span data-slot="cell" />
        <span data-slot="cell" />
      </div>,
    );
    const page = container.firstElementChild!;
    const [a, b] = page.children;
    place(page, 100, 50, 300, 40);
    place(a!, 110.4, 60, 80, 20);
    place(b!, 200, 60, 80.6, 20);

    expect(formatShape(captureShape(page), { geometry: true })).toBe(
      ['page @0,0 300x40', '  cell @10,10 80x20', '  cell @100,10 81x20'].join('\n'),
    );
  });

  it('leaves out an element that renders no box, with everything inside it', () => {
    const { container } = render(
      <div data-slot="page">
        <div data-slot="drawer">
          <span data-slot="inside" />
        </div>
        <span data-slot="shown" />
      </div>,
    );
    const page = container.firstElementChild!;
    const drawer = page.querySelector('[data-slot="drawer"]')!;
    place(page, 0, 0, 100, 100);
    place(drawer, 0, 0, 0, 0);
    place(page.querySelector('[data-slot="inside"]')!, 0, 0, 10, 10);
    place(page.querySelector('[data-slot="shown"]')!, 0, 0, 10, 10);

    expect(formatShape(captureShape(page))).toBe(['page', '  shown'].join('\n'));
  });
});
