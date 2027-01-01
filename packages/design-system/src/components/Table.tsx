'use client';

import {
  createContext,
  useContext,
  type HTMLAttributes,
  type TableHTMLAttributes,
  type TdHTMLAttributes,
  type ThHTMLAttributes,
  type RefAttributes,
} from 'react';
import { cn, recipe } from '../lib/recipe';
import type { Density } from '../lib/theme';
import { shapeClass } from '../lib/shape';
import { useMessages } from './LocaleProvider';
import { table as tableMessages } from '../messages/en/controls';
import type { Labels } from '../messages/messages';

/*
 * In shape mode every cell is a placeholder bar and the table lays out with fixed columns, so a
 * column's width comes from the column count rather than from the longest value in it. See
 * `lib/shape.ts`.
 */
const SHAPE_CELL = shapeClass('cell');

/** The visual treatment of a table. `grid` preserves the original framed style. */
export type TableAppearance = 'grid' | 'quiet' | 'index';

/** Cell spacing for roomy reading or dense reference data. */
export type TableDensity = Density;

interface TablePresentation {
  appearance: TableAppearance;
  density: TableDensity;
}

const DEFAULT_PRESENTATION: TablePresentation = {
  appearance: 'grid',
  density: 'comfortable',
};

const TablePresentationContext = createContext<TablePresentation>(DEFAULT_PRESENTATION);

function useTablePresentation() {
  return useContext(TablePresentationContext);
}

/** A density's step on the control scale (ADR 0011): its row height. */
const CONTROL_SIZE: Record<TableDensity, 'sm' | 'md'> = { comfortable: 'md', compact: 'sm' };

const tableStyles = recipe({
  slots: {
    container: 'relative w-full overflow-x-auto border bg-surface-base',
    table: 'w-full caption-bottom text-start type-data border-collapse shape:table-fixed',
    header: 'bg-surface-raised border-b',
    // DESIGN.md §6: a table header is never strong — not upper-case, not bracketed, not in an accent,
    // at any weight or appearance. Bold on every header was bold on every table. Body face, per
    // DESIGN.md §7's type budget.
    head: `h-control px-4 py-1.5 text-start align-middle type-label text-content-secondary border-e last:border-e-0 ${SHAPE_CELL}`,
    rowHead: `h-control px-4 py-1.5 text-start align-middle type-data type-strong text-content-primary border-e last:border-e-0 ${SHAPE_CELL}`,
    body: 'divide-y [&_tr:last-child]:border-0',
    // A selected row (`data-state="selected"`) is marked by a 4px accent edge on its leading cell, per
    // DESIGN.md §5: an accent fill or edge, never one surface against another —
    // `surface.raised` on `surface.base` is under 1.1:1. An edge rather than a fill, because many rows
    // are selected at once and a column of accent fills would be the loudest thing on the page.
    row: 'border-b transition-colors hover:bg-surface-raised data-[state=selected]:[&>:first-child]:shadow-[inset_4px_0_0_0_var(--ds-accent-primary)]',
    cell: `h-control px-4 py-1.5 align-middle type-data text-content-primary border-e last:border-e-0 ${SHAPE_CELL}`,
    footer: 'bg-surface-raised border-t type-data type-strong text-content-primary',
    caption: 'mt-3 type-note text-content-muted text-center',
  },
  variants: {
    appearance: {
      /*
       * The framed grid is a 1px `border.default` grid unless a strong molecule holds it, which
       * draws it 2px in `border.strong`: quiet is the default (DESIGN.md §6), as every quiet frame is
       * 1px. Written on `grid` rather than the base slots, which carry 1px widths only, so `quiet`
       * and `index` keep their own subtle rules and a strong molecule does not reach them.
       */
      grid: {
        container: 'border-edge-default strong:border-2 strong:border-edge-strong',
        header: 'border-edge-default strong:border-b-2 strong:border-edge-strong',
        head: 'border-edge-default strong:border-e-2 strong:last:border-e-0 strong:border-edge-strong',
        rowHead: 'border-edge-default strong:border-e-2 strong:last:border-e-0 strong:border-edge-strong',
        body: 'divide-edge-default strong:divide-y-2 strong:divide-edge-strong',
        row: 'border-edge-default strong:border-b-2 strong:border-edge-strong',
        cell: 'border-edge-default strong:border-e-2 strong:last:border-e-0 strong:border-edge-strong',
        footer: 'border-edge-default strong:border-t-2 strong:border-edge-strong',
      },
      quiet: {
        container: 'border-0 bg-transparent',
        header: 'bg-transparent border-b border-edge-subtle',
        head: 'text-content-secondary border-e-0',
        rowHead: 'border-e-0',
        body: 'divide-y divide-edge-subtle',
        row: 'border-b border-edge-subtle',
        cell: 'border-e-0',
        footer: 'bg-transparent border-t border-edge-subtle',
        caption: 'text-start',
      },
      index: {
        container: 'border-0 bg-transparent',
        header: 'bg-transparent border-b border-edge-subtle',
        head: 'text-content-secondary border-e-0',
        rowHead: 'border-s-2 border-accent-primary border-e-0 ps-3',
        body: 'divide-y divide-edge-subtle',
        row: 'border-b border-edge-subtle',
        cell: 'border-e-0',
        footer: 'bg-transparent border-t border-edge-subtle',
        caption: 'text-start',
      },
    },
    density: {
      comfortable: {},
      compact: {
        head: 'px-3 py-0.5',
        rowHead: 'px-3 py-0.5',
        cell: 'px-3 py-0.5',
        caption: 'mt-2',
      },
    },
  },
  defaultVariants: {
    appearance: 'grid',
    density: 'comfortable',
  },
});

export function Table({
  ref,
  className,
  containerClassName,
  label,
  labels,
  appearance = 'grid',
  density = 'comfortable',
  ...props
}: TableHTMLAttributes<HTMLTableElement> & RefAttributes<HTMLTableElement> & {
  containerClassName?: string;
  /**
   * Names the scrollable region a keyboard user lands on before the table
   * itself. Defaults to the `label` message, `Table`, which is honest but uninformative — pass the
   * table's subject where it is known. `null` is for a table inside a region
   * that scrolls it and has a name already: the container is then not a second
   * tab stop, so it must not scroll itself.
   */
  label?: string | null;
  /** Words to use instead of this component's own, for this one alone (ADR 0024). */
  labels?: Labels<'table'>;
  /**
   * `grid` keeps the framed default, `quiet` removes the full cell grid, and
   * `index` adds a keyline to row headers for catalog-style scanning.
   */
  appearance?: TableAppearance;
  /**
   * Rows sit on the control scale (ADR 0011), as Carbon's do: `comfortable`
   * rows and the header row are `md` (40px), `compact` are `sm` (32px). The
   * table writes `data-control-size` for its subtree, so a control in a cell
   * matches its row. A cell's height is a minimum: wrapped content grows it.
   */
  density?: TableDensity;
}) {
  const messages = useMessages('table', tableMessages, labels);
  const presentation = { appearance, density };
  const styles = tableStyles(presentation);
  /*
   * `tabIndex={0}` on the container because it is `overflow-x-auto`: any table
   * wider than its column becomes a scrollable region, and a scrollable region
   * that cannot take focus cannot be scrolled by keyboard at all — axe's
   * `scrollable-region-focusable`, and a real trap rather than a technicality,
   * since the columns off the right edge are then reachable only with a
   * pointer. `CodeBlock` carries the same attribute for the same reason.
   *
   * `role="region"` and a name come with it, and not only to satisfy
   * `jsx-a11y/no-noninteractive-tabindex`, which is at budget 0. The two rules
   * are asking for the same thing from opposite ends: axe wants the scroll
   * container reachable, jsx-a11y wants anything focusable to be worth
   * landing on. A focus stop a screen reader announces as nothing is the
   * thing jsx-a11y is right about, so the region is named. `CodeBlock`
   * settled on exactly this pair for exactly this reason.
   *
   * `label` exists so the name can be the table's own — "Failing checks"
   * rather than "Table" — for the callers that know it.
  */
  return (
    <TablePresentationContext.Provider value={presentation}>
      <div
        data-slot="table-container"
        {...(label === null ? {} : { tabIndex: 0, role: 'region', 'aria-label': label ?? messages.label })}
        data-control-size={CONTROL_SIZE[density]}
        className={styles.container({ class: containerClassName })}
      >
        <table ref={ref} data-slot="table" className={styles.table({ class: className })} {...props} />
      </div>
    </TablePresentationContext.Provider>
  );
}

export function TableHeader({
  ref,
  className,
  ...props
}: HTMLAttributes<HTMLTableSectionElement> & RefAttributes<HTMLTableSectionElement>) {
  const styles = tableStyles(useTablePresentation());
  return <thead ref={ref} data-slot="table-header" className={styles.header({ class: className })} {...props} />;
}

export function TableBody({
  ref,
  className,
  ...props
}: HTMLAttributes<HTMLTableSectionElement> & RefAttributes<HTMLTableSectionElement>) {
  const styles = tableStyles(useTablePresentation());
  return <tbody ref={ref} data-slot="table-body" className={styles.body({ class: className })} {...props} />;
}

export function TableFooter({
  ref,
  className,
  ...props
}: HTMLAttributes<HTMLTableSectionElement> & RefAttributes<HTMLTableSectionElement>) {
  const styles = tableStyles(useTablePresentation());
  return <tfoot ref={ref} data-slot="table-footer" className={styles.footer({ class: className })} {...props} />;
}

/** A row. It takes a ref, so it can be the `trigger` of a `ContextMenu`. */
export function TableRow(
  { ref, className, ...props }: HTMLAttributes<HTMLTableRowElement> & RefAttributes<HTMLTableRowElement>,
) {
  const styles = tableStyles(useTablePresentation());
  return <tr ref={ref} data-slot="table-row" className={styles.row({ class: className })} {...props} />;
}

/**
 * A header cell. `scope` defaults to `col`, which is what a cell in
 * `TableHeader` is; pass `scope="row"` for a row header in `TableBody`, which
 * also gives it the body cell's geometry rather than the column header's.
 */
export function TableHead({
  ref,
  className,
  scope = 'col',
  ...props
}: ThHTMLAttributes<HTMLTableCellElement> & RefAttributes<HTMLTableCellElement>) {
  const styles = tableStyles(useTablePresentation());
  const slot = scope === 'row' || scope === 'rowgroup' ? styles.rowHead : styles.head;
  return <th ref={ref} data-slot="table-head" data-shape="cell" scope={scope} className={slot({ class: className })} {...props} />;
}

export function TableCell({
  ref,
  className,
  ...props
}: TdHTMLAttributes<HTMLTableCellElement> & RefAttributes<HTMLTableCellElement>) {
  const styles = tableStyles(useTablePresentation());
  return <td ref={ref} data-slot="table-cell" data-shape="cell" className={styles.cell({ class: className })} {...props} />;
}

export function TableCaption({
  ref,
  className,
  ...props
}: HTMLAttributes<HTMLTableCaptionElement> & RefAttributes<HTMLTableCaptionElement>) {
  const styles = tableStyles(useTablePresentation());
  return <caption ref={ref} data-slot="table-caption" className={styles.caption({ class: className })} {...props} />;
}
