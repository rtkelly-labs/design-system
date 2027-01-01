'use client';

import {
  createPaginatedRowModel,
  createSortedRowModel,
  flexRender,
  rowPaginationFeature,
  rowSortingFeature,
  sortFns,
  tableFeatures,
  useTable,
  type CellContext,
  type ColumnDef,
  type RowData,
  type SortingState,
  type Table as TanStackTable,
} from '@tanstack/react-table';
import { useVirtualizer } from '@tanstack/react-virtual';
import {
  isValidElement,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ComponentPropsWithRef,
  type ReactNode,
  type RefObject,
} from 'react';
import { cn } from '../lib/recipe';
import { MEDIA_DEFINITIONS, stepAtDensity } from '../theme/media';
import { useOptionalA11y, useReaderDensity } from './A11yProvider';
import { Checkbox } from './Checkbox';
import { NerdIcon } from './NerdIcon';
import { TablePagination } from './TablePagination';
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  type TableAppearance,
  type TableDensity,
} from './Table';
import { Tooltip } from './Tooltip';
import { useMessages } from './LocaleProvider';
import { dataTable as dataTableMessages } from '../messages/en/controls';
import type { Labels } from '../messages/messages';

/** What a table built from `columns` and `data` can do. A caller who needs more passes a `table`. */
const FEATURES = tableFeatures({
  rowSortingFeature,
  rowPaginationFeature,
  sortedRowModel: createSortedRowModel(),
  paginatedRowModel: createPaginatedRowModel(),
  sortFns,
});

/** A TanStack column definition, as `DataTable` takes it in `columns`. */
export type DataTableColumnDef<T extends RowData> = ColumnDef<typeof FEATURES, T, any>;

/**
 * Any table from TanStack's `useTable`, whichever features it was given.
 * Described by its shape: a `Table` type names its features, and no one such
 * type accepts them all. `atoms` is what a v8 table does not have.
 */
export interface DataTableInstance<T> {
  readonly atoms: object;
  getCoreRowModel: () => { rows: readonly { original: T }[] };
}

// Legacy column interface for backwards-compatibility
export interface Column<T> {
  header: string;
  accessor: keyof T | ((row: T) => ReactNode);
  className?: string;
  enableSorting?: boolean;
  /**
   * What the column sorts by, when that is not the text of the cell: a date
   * shown as "2h ago", a status shown as an icon. A cell drawn by a component
   * that takes its text as a prop cannot be read, so without this the column
   * has no sort control.
   */
  sortValue?: (row: T) => unknown;
  /**
   * The column that names each row — a hostname, a branch. Its body cells
   * render as `<th scope="row">`, so a screen reader announces the row by it
   * while moving across. On a `DataTableColumnDef`, set `meta.rowHeader`.
   */
  rowHeader?: boolean;
}

/**
 * The text of a rendered cell, read through any depth of elements. A lone
 * number stays a number, so it sorts as one. `undefined` when there is an
 * element but no text to be found in it: `<Status value="ok" />` draws its
 * text where this cannot see it.
 */
function cellText(node: ReactNode): string | number | undefined {
  if (typeof node === 'string' || typeof node === 'number') return node;
  if (Array.isArray(node)) {
    const parts = node.map(cellText).filter((part) => part !== undefined && part !== '');
    if (parts.length) return parts.length === 1 ? parts[0] : parts.join('');
    return node.some((child) => isValidElement(child)) ? undefined : '';
  }
  if (!isValidElement<{ children?: ReactNode }>(node)) return '';
  const text = cellText(node.props.children);
  return text === '' ? undefined : text;
}

/** Whether the column sorts by what its cell says, for want of anything better. */
const readsCellText = <T,>(column: Column<T>) => !column.sortValue && typeof column.accessor === 'function';

function sortKey<T>(column: Column<T>, row: T) {
  if (column.sortValue) return column.sortValue(row);
  return typeof column.accessor === 'function' ? cellText(column.accessor(row)) : row[column.accessor];
}

/** A header offers a sort only if pressing it can do something. */
function isSortable<T>(column: Column<T>, rows: readonly T[] = []): boolean {
  if (!readsCellText(column) || !rows.length) return true;
  return rows.some((row) => sortKey(column, row) !== undefined);
}

interface DataTableColumnMeta<T = unknown> {
  className?: string;
  rowHeader?: boolean;
  /** What a `Column` draws, for `SimpleCell`. */
  accessor?: Column<T>['accessor'];
}

/**
 * The cell of every `Column`. TanStack renders `cell` as a component, so it is one function for all
 * of them: a new one per render, from columns written inline, would remount every cell and lose
 * what was typed in it.
 */
function SimpleCell<T extends RowData>({ column, row, getValue }: CellContext<typeof FEATURES, T, unknown>): ReactNode {
  const { accessor } = column.columnDef.meta as DataTableColumnMeta<T>;
  return typeof accessor === 'function' ? accessor(row.original) : (getValue() as ReactNode);
}

// A stable default, so an unselected table does not build a new Set per render.
const EMPTY_KEYS: ReadonlySet<string> = new Set();

// As stable, or a table waiting for its data would rebuild its rows per render.
const NO_ROWS: never[] = [];

/** Virtualization geometry is runtime arithmetic; hoisted objects (the
 * `ATTACHED_STYLE` convention from CodeBlock) keep it off the inline-style
 * sites the contract counts. */
const SPACER_STYLE_BASE = { padding: 0, border: 0 } as const;
function spacerStyle(height: number) {
  return { height, ...SPACER_STYLE_BASE };
}
function scrollBoxStyle(height: number) {
  return { height };
}

/**
 * Row virtualization is planned against a fixed row height rather than measured
 * rows: deterministic rendering is a contract here (docs/testing.md),
 * and a measured engine would make the snapshot of a 10k-row table depend on font
 * loading. Multi-line cell content is therefore clipped to `rowHeight`.
 */
export interface DataTableVirtualization {
  /**
   * Viewport height, in px, of the scroll box the table builds for itself.
   * Ignored when `scrollElementRef` is provided. Defaults to 480.
   */
  height?: number;
  /**
   * Fixed row height, in px, the virtualizer plans against. Defaults to the
   * height a row of one line is drawn at: 40, or 32 when `compact`, moved by
   * the reader's density and Large targets. Never under it, because no row is.
   */
  rowHeight?: number;
  /** Rows rendered beyond each edge of the viewport. Defaults to 8. */
  overscan?: number;
  /**
   * Scroll inside an existing scrollable element instead of building one. When
   * provided, no wrapper is rendered and this element owns both axes — and it
   * must be keyboard-reachable itself (`tabIndex={0}`), or the window cannot be
   * scrolled without a mouse.
   */
  scrollElementRef?: RefObject<HTMLElement | null>;
}

/** A `ref`, `className`, `style` and any other attribute go to the `<table>`, as `Table`'s do; `containerClassName` goes to the box around it. */
export type DataTableSharedProps<T> = Omit<ComponentPropsWithRef<'table'>, 'children'> & {
  /**
   * `grid` keeps the framed default, `quiet` removes the full cell grid, and
   * `index` adds a keyline to row headers for catalog-style scanning.
   */
  appearance?: TableAppearance;
  /**
   * `comfortable` preserves the existing cell spacing. `compact` reduces it
   * for reference tables with many rows.
   */
  density?: TableDensity;
  /**
   * `index` is the row's position in `data`, not on screen, so a key built
   * from it follows its row through a sort rather than staying with the slot.
   */
  keyExtractor?: (row: T, index: number) => string | number;
  /**
   * What the table is a table of. Rendered as the `<caption>`, which is the
   * table's accessible name; a string caption also names the scroll region,
   * which is otherwise named after the columns.
   */
  caption?: ReactNode;
  /** Said in place of the rows when there are none. The `empty` message when left out. */
  emptyText?: string;
  /** Words to use instead of this component's own, for this one alone (ADR 0024). */
  labels?: Labels<'dataTable'>;
  /** Added to the box around the table, which is what scrolls sideways. */
  containerClassName?: string;
  /**
   * Window the body to the visible rows so a dataset of thousands renders as
   * many rows as fit, not as many as exist. `true` uses the defaults;
   * mutually exclusive with `pageSize`, which wins nothing — pagination is
   * simply not attached while virtualizing. The table still reports the whole
   * dataset to assistive tech, through `aria-rowcount` and `aria-rowindex`.
   */
  virtualize?: boolean | DataTableVirtualization;
  /**
   * The keys of the selected rows, as `keyExtractor` produces them (numbers
   * are compared as strings). Controlled: the table never changes it, it
   * reports the next set through `onSelectionChange`. Because selection is
   * keyed rather than positional it survives a sort, a page change and a
   * windowed scroll. Without a `keyExtractor` the key is TanStack's row id,
   * which is the row's index in `data` and does not follow a row when
   * `data` changes — pass one.
   */
  selectedKeys?: ReadonlySet<string>;
  /**
   * Turns selection on: a leading column of checkboxes, one per row, and one
   * in the header. Called with the whole next selection on every toggle.
   * The set it reports holds only keys of rows that are still in the data
   * and still selectable, so a key whose row has gone, or has become
   * unselectable, drops out on the next change rather than lingering.
   */
  onSelectionChange?: (keys: Set<string>) => void;
  /**
   * Whether a row may be selected. `false` disables its checkbox; a string
   * disables it *and* says why, as the checkbox's accessible description and
   * as a tooltip on hover. Every row is selectable when omitted.
   */
  isRowSelectable?: (row: T) => boolean | string;
  /**
   * The accessible name of a row's checkbox. Defaults to the `selectRow` message: "Select" followed by
   * the row-header column's value (`rowHeader` / `meta.rowHeader`), or by
   * the row's key when there is no row header — so mark a row header, or
   * pass this, or every checkbox is named by an id.
   */
  selectionLabel?: (row: T) => string;
};

export type DataTableProps<T extends RowData> = DataTableSharedProps<T> &
  (
    | {
        /** A table from TanStack's `useTable`, with whichever features it was given. */
        table: DataTableInstance<T>;
        columns?: never;
        data?: never;
      }
    | {
        table?: never;
        /**
         * Column definitions: simple `Column<T>[]`, which can be written inline, or TanStack's, typed
         * `DataTableColumnDef<T>[]`, which cannot. TanStack renders the `cell` of one as a component, so
         * a new one on each render remounts its cells. Define those outside the component or memoise them.
         */
        columns: Column<T>[] | DataTableColumnDef<T>[];
        /** The rows, in the order to show them until a reader sorts. */
        data: T[];
        /** `false` turns sorting off for every column. Defaults to `true`. */
        enableSorting?: boolean;
        /** Rows to a page, with a pager underneath. Left out, every row is on one page. */
        pageSize?: number;
      }
  );

/**
 * A data table on `@tanstack/react-table`, with the semantics TanStack does not
 * supply written here: `scope` on every header, `aria-sort` on the sorted
 * column, a real sort button per sortable header, an optional `caption`, and a
 * true row count when the body is windowed.
 */
export function DataTable<T extends RowData>({
  ref,
  table: providedTable,
  columns,
  data,
  keyExtractor,
  caption,
  appearance = 'grid',
  density = 'comfortable',
  emptyText,
  labels,
  className,
  containerClassName = '',
  virtualize,
  selectedKeys = EMPTY_KEYS,
  onSelectionChange,
  isRowSelectable,
  selectionLabel,
  ...rest
}: DataTableProps<T>) {
  const messages = useMessages('dataTable', dataTableMessages, labels);
  // The two the caller-owned form does not have, so they cannot be named above.
  const { enableSorting: _sorting, pageSize: _size, ...tableProps } = rest as typeof rest & { enableSorting?: boolean; pageSize?: number };
  const [sorting, setSorting] = useState<SortingState>([]);
  const uid = useId();
  // Memoized (the exhaustive-deps rule's own suggestion): a caller passing a
  // fresh `virtualize={{ ... }}` literal must not churn the measure effect.
  const virtualization = useMemo(
    () => (virtualize ? (typeof virtualize === 'object' ? virtualize : {}) : undefined),
    [virtualize],
  );
  const {
    height = 480,
    rowHeight: askedRowHeight = 0,
    overscan = 8,
    scrollElementRef,
  } = virtualization ?? {};
  // `theme.css` moves every row with the reader's density, and raises it to 44px
  // under Large targets. The plan has to follow, or the scroll box comes out the
  // wrong height and the last rows out of place.
  const largeTargets = useOptionalA11y()?.state.targets === 'large';
  const step = stepAtDensity(density === 'compact' ? 'sm' : 'md', useReaderDensity());
  const drawnRowHeight = Math.max(MEDIA_DEFINITIONS.web.control[step].height * 16, largeTargets ? 44 : 0);
  const rowHeight = Math.max(askedRowHeight, drawnRowHeight);

  // Normalize columns if legacy format is provided. Not from `data`, which
  // refreshes more often than the columns do.
  const normalizedColumns = useMemo<DataTableColumnDef<T>[]>(() => {
    if (!columns) return [];

    return columns.map((col) => {
      // Only a `Column` has an `accessor`. TanStack asks for none of its own keys: a column of buttons can be a
      // `header` and a `cell`, and a group is a `header` and its `columns`.
      if (!('accessor' in col)) return col;

      // Convert legacy Column<T> to ColumnDef<T>
      const legacy = col;
      return {
        id: typeof legacy.accessor === 'string' ? legacy.accessor : legacy.header,
        header: legacy.header,
        enableSorting: legacy.enableSorting ?? true,
        accessorFn: (row: T) => (readsCellText(legacy) ? sortKey(legacy, row) ?? '' : sortKey(legacy, row)),
        cell: SimpleCell,
        meta: {
          accessor: legacy.accessor,
          className: legacy.className,
          rowHeader: legacy.rowHeader,
        },
      } as DataTableColumnDef<T>;
    });
  }, [columns]);
  // Finding out draws cells, so not for a table that does not sort.
  const sortingEnabled = 'enableSorting' in rest ? rest.enableSorting !== false : true;
  const tanstackColumns = useMemo(
    () => (sortingEnabled && columns
      ? normalizedColumns.map((column, index) => {
          const source = columns[index]!;
          return column === source || !(column as { enableSorting?: boolean }).enableSorting || isSortable(source as Column<T>, data) ? column : { ...column, enableSorting: false };
        })
      : normalizedColumns),
    [normalizedColumns, columns, data, sortingEnabled],
  );

  // `pageSize` used to switch the pagination model on and nothing else, so
  // TanStack's default of 10 applied whatever was asked for (#276). It is read
  // from the prop on every render, not handed to `initialState` once, so a
  // later change is honoured; only the page index is state. A new size turns to
  // the page that holds the first row on screen, so the reader keeps their
  // place, or to the last page if the rows went with it. Without paging every
  // row is on screen, so paging starts at page one.
  const paginated = !virtualization && 'pageSize' in rest && Boolean(rest.pageSize);
  const requestedPageSize = paginated ? (rest as { pageSize: number }).pageSize : 10;
  const [pageIndexState, setPageIndexState] = useState(0);
  const activePageSize = paginated ? requestedPageSize : 0;
  const [pageSizeSeen, setPageSizeSeen] = useState(activePageSize);
  if (pageSizeSeen !== activePageSize) {
    setPageSizeSeen(activePageSize);
    const lastPage = Math.max(0, Math.ceil((data?.length ?? 0) / requestedPageSize) - 1);
    setPageIndexState(activePageSize ? Math.min(lastPage, Math.floor((pageIndexState * pageSizeSeen) / activePageSize)) : 0);
  }
  const pagination = { pageIndex: pageIndexState, pageSize: requestedPageSize };
  const defaultTable = useTable({
    features: FEATURES,
    data: data ?? NO_ROWS,
    columns: tanstackColumns,
    state: { sorting, pagination },
    // Without a `pageSize` the one page is the whole table.
    manualPagination: !paginated,
    onPaginationChange: (updater) => {
      const next = typeof updater === 'function' ? updater(pagination) : updater;
      setPageIndexState(next.pageIndex);
    },
    enableSorting: sortingEnabled,
    onSortingChange: setSorting,
  });

  // A caller's table has only the methods of the features it was given, so what
  // belongs to one is called as if it may be missing: a table without
  // `rowSortingFeature` draws plain headers, and one without
  // `rowPaginationFeature` is one page.
  const activeTable = (providedTable || defaultTable) as unknown as TanStackTable<any, T>;
  const rows = activeTable.getRowModel().rows;
  const headerGroups = activeTable.getHeaderGroups();
  const leafColumns = activeTable.getAllLeafColumns();
  // The last header row has one header per column on screen, in order. The cells
  // follow it, so hiding, moving or pinning a column cannot part the two.
  const cellOrder = headerGroups.at(-1)?.headers.map((header) => leafColumns.indexOf(header.column)) ?? [];

  // A windowed body — virtualized, or one page of a paginated model — holds
  // fewer rows than the data, and a screen reader counts what it is given. So
  // the table states the real count and each row its real position, all from
  // one total. aria-rowcount counts every row, header rows included.
  const totalRows = activeTable.getRowCount?.() ?? rows.length;
  const windowed = Boolean(virtualization) || rows.length < totalRows;
  const { pageIndex, pageSize } = activeTable.store.state.pagination ?? { pageIndex: 0, pageSize: rows.length };
  const pageOffset = virtualization
    ? 0
    : Math.min(pageIndex * pageSize, Math.max(0, totalRows - rows.length));

  const scrollRef = useRef<HTMLDivElement>(null);
  // The virtualizer measures from the top of the scroll element, which on a
  // table is the header's top-left — but rows begin below it. Measuring the
  // body's offset (the header's height changes only with the reader's settings) removes the
  // scrollMargin error that would otherwise offset every window by ~46px.
  const [scrollMargin, setScrollMargin] = useState(0);
  useLayoutEffect(() => {
    if (!virtualization) return;
    const scrollEl = scrollElementRef?.current ?? scrollRef.current;
    const body = scrollEl?.querySelector('[data-slot="table-body"]');
    if (!scrollEl || !body) return;
    setScrollMargin(
      body.getBoundingClientRect().top -
        scrollEl.getBoundingClientRect().top +
        scrollEl.scrollTop,
    );
  }, [virtualization, scrollElementRef, rows.length, drawnRowHeight]);

  const virtualizer = useVirtualizer({
    count: virtualization ? rows.length : 0,
    estimateSize: () => rowHeight,
    overscan,
    getScrollElement: () => scrollElementRef?.current ?? scrollRef.current,
    scrollMargin,
  });
  // The virtualizer keeps the sizes it first planned until it is told to drop them.
  useLayoutEffect(() => virtualizer.measure(), [virtualizer, rowHeight]);

  // `row.index`, not the on-screen position: a key built from the position
  // would stay with the slot while the rows move through it on a sort.
  const keyOf = (row: (typeof rows)[number]) =>
    String(keyExtractor ? keyExtractor(row.original, row.index) : row.id);

  // Selection is drawn outside TanStack's column model, so a caller's columns,
  // header groups and `table` instance are untouched by it.
  const selectable = Boolean(onSelectionChange);
  const rowSelectability = (row: (typeof rows)[number]) => {
    const verdict = isRowSelectable ? isRowSelectable(row.original) : true;
    return verdict === true
      ? { ok: true as const, reason: undefined }
      : { ok: false as const, reason: typeof verdict === 'string' && verdict ? verdict : undefined };
  };
  // Every report is pruned against the data as it is now — the core model,
  // so a row hidden by a filter keeps its selection, and its flat rows, so a
  // sub-row from `getSubRows` is as selectable as its parent.
  const report = (next: Set<string>) => {
    if (!onSelectionChange) return;
    const valid = new Set(
      activeTable
        .getCoreRowModel()
        .flatRows.filter((row) => rowSelectability(row).ok)
        .map(keyOf),
    );
    onSelectionChange(new Set([...next].filter((key) => valid.has(key))));
  };
  const rowHeaderColumn = leafColumns.find(
    (column) => (column.columnDef.meta as DataTableColumnMeta | undefined)?.rowHeader,
  );
  const labelOf = (row: (typeof rows)[number], key: string) => {
    if (selectionLabel) return selectionLabel(row.original);
    const name = rowHeaderColumn ? row.getValue(rowHeaderColumn.id) : undefined;
    return messages.selectRow(typeof name === 'string' || typeof name === 'number' ? name : key);
  };

  // The header box acts on the rows the body holds: one page when paginated,
  // every row otherwise (a virtualized body holds all of them, windowed).
  // Selecting rows on pages the reader cannot see is how a bulk delete takes
  // more than was meant, so it is never done implicitly.
  const pageKeys = selectable ? rows.filter((row) => rowSelectability(row).ok).map(keyOf) : [];
  const pageSelected = pageKeys.filter((key) => selectedKeys.has(key)).length;
  const allLabel = rows.length < totalRows && !virtualization ? messages.selectPage : messages.selectAll;

  // A refused row's checkbox is disabled, and a disabled control takes no
  // focus — so the reason cannot live only in the tooltip. It is also the
  // checkbox's description, read wherever the checkbox is.
  const renderSelectCell = (row: (typeof rows)[number], rowKey: string, isSelected: boolean) => {
    const verdict = rowSelectability(row);
    const reasonId = `${uid}-why-${rowKey}`;
    const box = (
      <Checkbox
        aria-label={labelOf(row, rowKey)}
        aria-describedby={verdict.reason ? reasonId : undefined}
        checked={isSelected}
        disabled={!verdict.ok}
        onCheckedChange={(checked) => {
          const next = new Set(selectedKeys);
          if (checked) next.add(rowKey);
          else next.delete(rowKey);
          report(next);
        }}
      />
    );
    return (
      <TableCell data-slot="datatable-select" className="w-0">
        {verdict.reason ? (
          <>
            <Tooltip content={verdict.reason}>{box}</Tooltip>
            <span id={reasonId} hidden>
              {verdict.reason}
            </span>
          </>
        ) : (
          box
        )}
      </TableCell>
    );
  };

  const renderRow = (row: (typeof rows)[number], position: number) => {
    const rowKey = keyOf(row);
    const isSelected = selectable ? selectedKeys.has(rowKey) : Boolean(row.getIsSelected?.());
    const cells = row.getAllCells();

    return (
      <TableRow
        key={rowKey}
        aria-rowindex={windowed ? headerGroups.length + pageOffset + position + 1 : undefined}
        data-state={isSelected ? 'selected' : undefined}
      >
        {selectable && renderSelectCell(row, rowKey, isSelected)}
        {cellOrder.map((index) => {
          const cell = cells[index]!;
          const meta = cell.column.columnDef.meta as DataTableColumnMeta | undefined;
          const content = flexRender(cell.column.columnDef.cell, cell.getContext());
          return meta?.rowHeader ? (
            <TableHead key={cell.id} scope="row" className={meta.className}>
              {content}
            </TableHead>
          ) : (
            <TableCell key={cell.id} className={meta?.className}>
              {content}
            </TableCell>
          );
        })}
      </TableRow>
    );
  };

  const colSpan = leafColumns.length + (selectable ? 1 : 0) || 1;

  const virtualItems = virtualization ? virtualizer.getVirtualItems() : [];
  // `getVirtualItems` positions are relative to the scroll element and already
  // include `scrollMargin`; the gaps are what remains of the total column
  // above the first rendered row and below the last.
  const firstItem = virtualItems[0];
  const lastItem = virtualItems[virtualItems.length - 1];
  const topGap = virtualization && firstItem ? firstItem.start - scrollMargin : 0;
  const bottomGap =
    virtualization && lastItem
      ? virtualizer.getTotalSize() - lastItem.end
      : 0;

  const ownsScroll = Boolean(virtualization) && !scrollElementRef;
  const headings = (headerGroups[headerGroups.length - 1]?.headers ?? [])
    .map((header) => header.column.columnDef.header)
    .filter((heading): heading is string => typeof heading === 'string' && heading !== '');
  const regionLabel =
    typeof caption === 'string' ? caption : headings.length ? messages.tableOf(headings) : messages.untitled;

  const table = (
    <Table
      ref={ref}
      {...tableProps}
      className={className}
      label={ownsScroll ? null : regionLabel}
      appearance={appearance}
      density={density}
      aria-rowcount={windowed ? headerGroups.length + totalRows : undefined}
      containerClassName={
        ownsScroll
          ? cn(containerClassName, 'border-0 overflow-x-visible')
          : containerClassName
      }
    >
      {caption != null && <TableCaption>{caption}</TableCaption>}
      <TableHeader>
        {headerGroups.map((headerGroup, groupIdx) => (
          <TableRow key={headerGroup.id} aria-rowindex={windowed ? groupIdx + 1 : undefined}>
            {selectable && groupIdx === 0 && (
              <TableHead
                data-slot="datatable-select-all"
                rowSpan={headerGroups.length > 1 ? headerGroups.length : undefined}
                className="w-0"
              >
                <Checkbox
                  aria-label={allLabel}
                  checked={pageKeys.length > 0 && pageSelected === pageKeys.length}
                  indeterminate={pageSelected > 0 && pageSelected < pageKeys.length}
                  disabled={pageKeys.length === 0}
                  onCheckedChange={(checked) => {
                    const next = new Set(selectedKeys);
                    for (const key of pageKeys) {
                      if (checked) next.add(key);
                      else next.delete(key);
                    }
                    report(next);
                  }}
                />
              </TableHead>
            )}
            {headerGroup.headers.map((header, headerIdx) => {
              const canSort = !header.isPlaceholder && Boolean(header.column.getCanSort?.());
              const isSorted = !header.isPlaceholder && (header.column.getIsSorted?.() ?? false);
              const meta = header.column.columnDef.meta as DataTableColumnMeta | undefined;
              // One header carries aria-sort at a time (ARIA 1.2); under a
              // multi-column sort it is the primary key's.
              const ariaSort =
                isSorted && header.column.getSortIndex() === 0
                  ? isSorted === 'asc'
                    ? 'ascending'
                    : 'descending'
                  : undefined;
              const next = canSort ? header.column.getNextSortingOrder() : false;
              const hintId = `${uid}-sort-${groupIdx}-${headerIdx}`;
              // The icon is decorative: the state it draws is aria-sort's.
              // No brackets and no upper case: a table header is never strong (DESIGN.md §6).
              const label = header.isPlaceholder ? null : (
                <>
                  <span>{flexRender(header.column.columnDef.header, header.getContext())}</span>
                  {canSort && (
                    <span aria-hidden="true" className="inline-flex items-center">
                      <NerdIcon
                        name={isSorted === 'asc' ? 'sort-asc' : isSorted === 'desc' ? 'sort-desc' : 'sort'}
                        size="sm"
                        accent={isSorted ? 'primary' : 'muted'}
                      />
                    </span>
                  )}
                </>
              );

              // A sortable header holds a native button, so sorting is
              // reachable by Tab and fired by Enter or Space. Its name is the
              // column's; what a press does is its description, which keeps
              // "sort ascending" out of the header name read before every
              // cell. `::after` stretches the hit area over the cell, as the
              // old whole-cell click had it.
              return (
                <TableHead
                  key={header.id}
                  colSpan={header.colSpan > 1 ? header.colSpan : undefined}
                  // A group heading spanning several columns heads all of them;
                  // `col`, the default, would tie it to the first one only.
                  scope={header.colSpan > 1 && !header.isPlaceholder ? 'colgroup' : undefined}
                  aria-sort={ariaSort}
                  className={cn(
                    canSort && 'relative cursor-pointer select-none hover:bg-surface-base transition-colors',
                    meta?.className,
                  )}
                >
                  {canSort ? (
                    <button
                      type="button"
                      aria-describedby={hintId}
                      onClick={header.column.getToggleSortingHandler()}
                      className="inline-flex cursor-pointer items-center gap-1.5 after:absolute after:inset-0"
                    >
                      {label}
                      <span id={hintId} hidden>
                        {/* By the column's next order, so the description cannot disagree with the click. */}
                        {next === 'asc' ? messages.sortAscending : next === 'desc' ? messages.sortDescending : messages.removeSort}
                      </span>
                    </button>
                  ) : (
                    label && <span className="inline-flex items-center gap-1.5">{label}</span>
                  )}
                </TableHead>
              );
            })}
          </TableRow>
        ))}
      </TableHeader>
      <TableBody>
        {rows.length === 0 ? (
          <TableRow>
            <TableCell
              colSpan={colSpan}
              className={cn(
                density === 'compact' ? 'px-3 py-4' : 'px-4 py-8',
                'text-center text-content-muted',
              )}
            >
              {emptyText ?? messages.empty}
            </TableCell>
          </TableRow>
        ) : virtualization ? (
          <>
            {topGap > 0 && <SpacerRow height={topGap} colSpan={colSpan} />}
            {virtualItems.map((item) => renderRow(rows[item.index]!, item.index))}
            {bottomGap > 0 && <SpacerRow height={bottomGap} colSpan={colSpan} />}
          </>
        ) : (
          rows.map((row, position) => renderRow(row, position))
        )}
      </TableBody>
    </Table>
  );

  // A paginated body needs a way to the other pages, or every row past the
  // first page is unreachable. It is the system's own `TablePagination`
  // rather than a second pager written here. Only for the
  // table this component builds: a caller passing `table` owns its state.
  if (paginated && !providedTable && defaultTable.getPageCount() > 1) {
    return (
      <div data-slot="datatable-paginated" className="flex flex-col">
        {table}
        <TablePagination
          className="-mt-px"
          currentPage={pageIndex + 1}
          pageSize={pageSize}
          rowCount={totalRows}
          onPageChange={(page) => defaultTable.setPageIndex(page - 1)}
        />
      </div>
    );
  }

  if (!virtualization || scrollElementRef) return table;

  return (
    <div
      ref={scrollRef}
      data-slot="table-virtual-scroll"
      tabIndex={0}
      role="region"
      aria-label={regionLabel}
      className="relative w-full overflow-y-auto"
      style={scrollBoxStyle(height)}
    >
      {table}
    </div>
  );
}

/**
 * Splits the difference between a windowed tbody and the table's own grid:
 * the row contributes height, contributes nothing to column sizing, and is
 * hidden from assistive tech because the rows it stands in for are absent.
 */
function SpacerRow({ height, colSpan }: { height: number; colSpan: number }) {
  return (
    <tr aria-hidden="true">
      <td aria-hidden="true" colSpan={colSpan} style={spacerStyle(height)} />
    </tr>
  );
}
