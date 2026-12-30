import { AppMain, AppShell, AppSidebar, AppSidebarNav, AppTopbar } from '../../components/AppShell';
import type { AppNavItem } from '../../components/AppShell';
import { Badge } from '../../components/Badge';
import { PageHeader } from '../../components/PageHeader';
import { StatCard } from '../../components/StatCard';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../../components/Table';
import { cn } from '../../lib/recipe';
import { shapeClass } from '../../lib/shape';
import type { AccentToken } from '../../lib/theme';

/**
 * The record-list archetype: a shell with navigation, a page header, a strip of figures and a
 * table of records. The commonest page in an application, and the first application shape
 * (`docs/adr/0008-application-shapes.md`).
 *
 * It takes its content as data, so the same page can be rendered with two different sets of it
 * and the shapes compared. Both sets below have the same structure — the same number of nav
 * entries, figures, columns and rows — and nothing else in common: one is ordinary, the other is
 * every string as long as it can plausibly be.
 */
export interface RecordListContent {
  product: string;
  version: string;
  nav: readonly AppNavItem[];
  status: readonly { label: string; state?: boolean }[];
  title: string;
  subtitle: string;
  figures: readonly { title: string; value: string; change: string; subtitle: string }[];
  columns: readonly string[];
  rows: readonly { cells: readonly string[]; state: string; accent: AccentToken }[];
}

export const TYPICAL: RecordListContent = {
  product: 'Ledger',
  version: 'v2.4.0',
  nav: [
    { id: 'overview', label: 'Overview' },
    { id: 'payouts', label: 'Payouts' },
    { id: 'invoices', label: 'Invoices' },
    { id: 'accounts', label: 'Accounts' },
    { id: 'settings', label: 'Settings' },
  ],
  status: [{ label: 'Live', state: true }, { label: 'EU-WEST' }],
  title: 'Payouts',
  subtitle: 'Scheduled and settled this month',
  figures: [
    { title: 'Settled', value: '£84k', change: '+6%', subtitle: '212 payouts' },
    { title: 'Pending', value: '£12k', change: '-2%', subtitle: '31 payouts' },
    { title: 'Failed', value: '3', change: '+1', subtitle: 'Needs review' },
  ],
  columns: ['Payee', 'Amount', 'Due', 'State'],
  rows: [
    { cells: ['Acme Ltd', '£4,200', '02 Dec'], state: 'Settled', accent: 'success' },
    { cells: ['Northwind', '£1,150', '03 Dec'], state: 'Pending', accent: 'warning' },
    { cells: ['Globex', '£980', '03 Dec'], state: 'Settled', accent: 'success' },
    { cells: ['Initech', '£12,400', '04 Dec'], state: 'Failed', accent: 'danger' },
    { cells: ['Umbrella', '£310', '05 Dec'], state: 'Pending', accent: 'warning' },
    { cells: ['Hooli', '£7,775', '06 Dec'], state: 'Settled', accent: 'success' },
  ],
};

export const LONG: RecordListContent = {
  product: 'Consolidated Ledger Operations',
  version: 'v2.4.0-rc.11+build.20261202',
  nav: [
    { id: 'overview', label: 'Organisation-wide overview' },
    { id: 'payouts', label: 'Scheduled and historical payouts' },
    { id: 'invoices', label: 'Invoices awaiting reconciliation' },
    { id: 'accounts', label: 'Connected bank accounts' },
    { id: 'settings', label: 'Workspace settings and permissions' },
  ],
  status: [{ label: 'Degraded: retrying settlement batch', state: true }, { label: 'EU-WEST-1 / EU-CENTRAL-2' }],
  title: 'Scheduled and settled payouts',
  subtitle: 'Every payout scheduled, settled, retried or reversed across all connected accounts this month',
  figures: [
    { title: 'Settled this calendar month', value: '£1,284,331.07', change: '+126.4%', subtitle: '21,212 payouts across 44 currencies' },
    { title: 'Pending bank confirmation', value: '£912,004.50', change: '-0.02%', subtitle: '3,131 payouts waiting on upstream banks' },
    { title: 'Failed and awaiting review', value: '1,337', change: '+1,000', subtitle: 'Needs review by a finance administrator' },
  ],
  columns: ['Registered payee name', 'Amount in settlement currency', 'Scheduled settlement date', 'Current state'],
  rows: [
    { cells: ['Acme Consolidated Holdings International Ltd', '£4,200,000.00', 'Tuesday 2 December 2026'], state: 'Settled after retry', accent: 'success' },
    { cells: ['Northwind Traders (Europe) GmbH', '£1,150.99', 'Wednesday 3 December 2026'], state: 'Pending confirmation', accent: 'warning' },
    { cells: ['Globex Corporation Subsidiary 12', '£980.01', 'Wednesday 3 December 2026'], state: 'Settled', accent: 'success' },
    { cells: ['Initech Software Services Limited', '£12,400,000.00', 'Thursday 4 December 2026'], state: 'Failed: account closed', accent: 'danger' },
    { cells: ['Umbrella Pharmaceuticals plc', '£310.42', 'Friday 5 December 2026'], state: 'Pending confirmation', accent: 'warning' },
    { cells: ['Hooli Extended Platforms Incorporated', '£7,775.75', 'Saturday 6 December 2026'], state: 'Settled', accent: 'success' },
  ],
};

export interface RecordListProps {
  /**
   * What the page says: its nav, figures, columns and rows. `TYPICAL` and `LONG` share a structure
   * and nothing else, which is what makes them a test of the shape.
   */
  content: RecordListContent;
  /** `shape` renders the page as its shape: the same page, with every piece of content a placeholder. */
  render?: 'content' | 'shape';
}

/**
 * The page. A consumer's own markup takes part in shape mode the same way a component does: the
 * sidebar's product name below is this file's, not the package's, and it is marked with
 * `data-shape` and `shapeClass` like any component's content.
 */
export function RecordList({ content, render = 'content' }: RecordListProps) {
  return (
    <div data-render={render}>
      <AppShell
        sidebar={
          <AppSidebar
            label={content.product}
            header={
              <div className="flex flex-col gap-1">
                <span
                  data-shape="label"
                  className={cn('font-display text-lg font-black text-accent-primary', shapeClass('label'))}
                >
                  {content.product}
                </span>
                <span data-shape="label" className={cn('font-mono text-xs text-content-muted', shapeClass('label'))}>
                  {content.version}
                </span>
              </div>
            }
          >
            <AppSidebarNav label="Primary" items={content.nav} activeId={content.nav[1]?.id} />
          </AppSidebar>
        }
        topbar={
          <AppTopbar label={content.product}>
            {content.status.map(({ label, state }) => (
              <Badge key={label} accent="quiet" status={state}>
                {label}
              </Badge>
            ))}
          </AppTopbar>
        }
      >
        <AppMain label={content.title}>
          <PageHeader title={content.title} subtitle={content.subtitle} />
          <div className="grid grid-cols-3">
            {content.figures.map((figure) => (
              <StatCard key={figure.title} appearance="quiet" {...figure} />
            ))}
          </div>
          <Table label={content.title}>
            <TableHeader>
              <TableRow>
                {content.columns.map((column) => (
                  <TableHead key={column}>{column}</TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {content.rows.map((row) => (
                <TableRow key={row.cells[0]}>
                  {row.cells.map((cell) => (
                    <TableCell key={cell}>{cell}</TableCell>
                  ))}
                  <TableCell>
                    <Badge status accent={row.accent}>{row.state}</Badge>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </AppMain>
      </AppShell>
    </div>
  );
}
