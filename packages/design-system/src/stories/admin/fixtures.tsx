import { useState } from 'react';
import { DashboardIcon, DatabaseIcon, EditIcon, FileIcon, ImageIcon, LineChartIcon, MessageIcon, RefreshIcon, SettingsIcon, ShieldCheckIcon, SlidersIcon, UsersIcon } from '../../icons';
import { IndexShell, ShellPage } from '../../components/IndexShell';
import type { IndexShellGroup } from '../../components/IndexShell';
import { Badge } from '../../components/Badge';
import { Button } from '../../components/Button';
import { DataTable } from '../../components/DataTable';
import { EmptyState } from '../../components/EmptyState';
import { StatCard } from '../../components/StatCard';
import { useOptionalTheme } from '../../components/ThemeProvider';
import { useOptionalToast } from '../../components/Toast';
import { LEVELS } from '../../theme/levels';

// The two admin applications issue 249 asks one shell to hold, with no change
// to the shell between them.
//
// Every label, figure, name and action below is a fixture. The finance console
// opens a launcher with live tiles and keeps three pages in the dock. The
// content studio has a list, with a section to step into, and shares nothing
// with it but the shell and the components on the page. Both are built from
// exported components alone.

const LEDE = 'm-0 type-body text-content-secondary';

/** A view the fixture has not built, which says so. */
const NotBuilt = () => <EmptyState title="Nothing here yet" description="This view is not part of the fixture." />;

// ---------------------------------------------------------------------------
// Finance console
// ---------------------------------------------------------------------------

const FINANCE_NAV: IndexShellGroup[] = [
  {
    label: 'Money',
    items: [
      { id: 'reconciliation', label: 'Reconciliation', href: '#reconciliation', icon: FileIcon, note: 3, noteIntent: 'warning', live: { figure: '3 open', text: 'Two from Chase, one from Amex' } },
      { id: 'cashflow', label: 'Cashflow forecast', href: '#cashflow', icon: LineChartIcon, live: { text: '+$4,280 this month' } },
      { id: 'dashboard', label: 'Overview', href: '#dashboard', icon: DashboardIcon },
    ],
  },
  {
    label: 'Set up',
    items: [
      { id: 'backups', label: 'Drive backups', href: '#backups', icon: DatabaseIcon, live: { text: 'Synced 10 minutes ago' } },
      { id: 'rules', label: 'Rule engine', href: '#rules', icon: SlidersIcon },
    ],
  },
];

interface Ingestion {
  id: string;
  timestamp: string;
  source: string;
  count: number;
  status: 'ingested' | 'audited';
}

const INGESTIONS: Ingestion[] = [
  { id: 'chase-jul', timestamp: '2026-07-26 21:40', source: 'Chase_Checking_July.csv', count: 142, status: 'ingested' },
  { id: 'amex-jul', timestamp: '2026-07-25 14:15', source: 'Amex_Platinum_Statement.csv', count: 88, status: 'audited' },
];

const INGESTION_ACCENT = { ingested: 'success', audited: 'primary' } as const;

/**
 * `TRIGGER SYNC`. Inside a `ToastProvider` the press is acknowledged with an
 * `info` toast — the request finishes elsewhere, and the page has nothing of
 * its own to show for it yet. Without one the button still works.
 */
function SyncButton({ onSync }: { onSync?: () => void }) {
  const toast = useOptionalToast();
  return (
    <Button
      size="sm"
      variant="tertiary"
      onClick={() => {
        onSync?.();
        toast?.show({
          id: 'finance-sync',
          intent: 'info',
          title: 'Sync requested',
          description: 'Records refresh when the sync completes.',
        });
      }}
    >
      <RefreshIcon size="sm" /> Trigger sync
    </Button>
  );
}

function FinanceOverview() {
  return (
    <>
      <p className={LEDE}>Statements, reconciliation and backups at a glance.</p>
      <div className="grid grid-cols-1 border-y border-edge-subtle md:grid-cols-3">
        <StatCard appearance="quiet" title="Net cashflow" value="+$4,280.00" change="+12.4%" changeType="positive" subtitle="vs last month" accent="primary" />
        <StatCard appearance="quiet" title="Unreconciled audits" value="3 variances" subtitle="Action required" accent="tertiary" />
        <StatCard appearance="quiet" title="Drive backup" value="Synced 10m ago" subtitle="~/Google Drive/Backup/" accent="secondary" />
      </div>
      <DataTable
        caption="Recent bank statement ingestions"
        data={INGESTIONS}
        keyExtractor={(row) => row.id}
        columns={[
          { header: 'Timestamp', accessor: 'timestamp' },
          { header: 'Statement source', accessor: 'source' },
          { header: 'Count', accessor: (row) => `${row.count} items` },
          {
            header: 'Status',
            accessor: (row) => <Badge status accent={INGESTION_ACCENT[row.status]}>{row.status}</Badge>,
          },
          {
            header: 'Action',
            accessor: (row) => (
              <Button size="sm" aria-label={`View ${row.source}`}>
                View
              </Button>
            ),
          },
        ]}
      />
    </>
  );
}

export interface FinanceConsoleProps {
  /** Called when `TRIGGER SYNC` is pressed. */
  onSync?: () => void;
}

/**
 * A single-player finance admin: statement ingestion, reconciliation and
 * backups. The dashboard view carries content; every other entry is a view
 * the fixture has not built, and says so.
 */
export function FinanceConsole({ onSync }: FinanceConsoleProps) {
  const [activeId, setActiveId] = useState('dashboard');
  const theme = useOptionalTheme();
  const current = FINANCE_NAV.flatMap((group) => group.items).find((item) => item.id === activeId)!;
  return (
    <IndexShell
      label="Admin console"
      data-type-set="dense"
      groups={FINANCE_NAV}
      activeId={activeId}
      onNavigate={setActiveId}
      menu="launcher"
      dock={['dashboard', 'reconciliation', 'cashflow']}
      settings={theme && [{
        label: 'Theme',
        choices: theme.levels.map((level) => ({ value: level, label: LEVELS[level].label })),
        value: theme.level,
        onValueChange: (level) => theme.setLevel(level as typeof theme.level),
      }]}
      facts={[
        { label: 'System health', value: '100%' },
        { label: 'Bank feed', value: 'Connected' },
        { label: 'Signed in', value: 'Ryan Kelly' },
        { label: 'Version', value: '1.2.0' },
      ]}
    >
      <ShellPage key={activeId} title={current.label} actions={<SyncButton onSync={onSync} />}>
        {activeId === 'dashboard' ? <FinanceOverview /> : <NotBuilt />}
      </ShellPage>
    </IndexShell>
  );
}

// ---------------------------------------------------------------------------
// Content studio
// ---------------------------------------------------------------------------

const STUDIO_NAV: IndexShellGroup[] = [
  {
    label: 'Write',
    items: [
      {
        id: 'content',
        label: 'Content',
        icon: EditIcon,
        items: [
          { id: 'posts', label: 'Posts', href: '#posts', note: 12 },
          { id: 'pages', label: 'Pages', href: '#pages' },
          { id: 'drafts', label: 'Drafts', href: '#drafts', note: 3 },
        ],
      },
      { id: 'media', label: 'Media library', href: '#media', icon: ImageIcon },
    ],
  },
  {
    label: 'People',
    items: [
      { id: 'comments', label: 'Comments', href: '#comments', icon: MessageIcon, note: '5 to check', noteIntent: 'warning' },
      { id: 'authors', label: 'Authors', href: '#authors', icon: UsersIcon },
      { id: 'settings', label: 'Settings', href: '#settings', icon: SettingsIcon },
    ],
  },
];

const STUDIO_PAGES = STUDIO_NAV.flatMap((group) => group.items).flatMap((item) => [item, ...('items' in item ? item.items ?? [] : [])]);

interface Post {
  id: string;
  title: string;
  author: string;
  updated: string;
  state: 'published' | 'draft' | 'scheduled';
}

const POSTS: Post[] = [
  { id: 'p1', title: 'Designing for two Levels', author: 'M. Hopper', updated: '2026-09-24', state: 'published' },
  { id: 'p2', title: 'A field guide to landmarks', author: 'A. Lovelace', updated: '2026-09-23', state: 'scheduled' },
  { id: 'p3', title: 'Why the sidebar went away', author: 'M. Hopper', updated: '2026-09-21', state: 'draft' },
  { id: 'p4', title: 'Release notes, week 38', author: 'K. Johnson', updated: '2026-09-19', state: 'published' },
];

const POST_ACCENT = { published: 'success', draft: 'tertiary', scheduled: 'info' } as const;

function StudioPosts() {
  return (
    <>
      <p className={LEDE}>The latest of twelve, newest first.</p>
      <DataTable
        caption="Posts"
        data={POSTS}
        keyExtractor={(row) => row.id}
        columns={[
          { header: 'Title', accessor: 'title' },
          { header: 'Author', accessor: 'author' },
          { header: 'Updated', accessor: 'updated' },
          { header: 'State', accessor: (row) => <Badge status accent={POST_ACCENT[row.state]}>{row.state}</Badge> },
        ]}
      />
    </>
  );
}

/**
 * A publishing CMS: a nested content section, a media library, moderation and
 * authors. Unrelated to the finance console by construction: a list and not
 * tiles, a section to step into, and two actions instead of one.
 */
export function ContentStudio() {
  const [activeId, setActiveId] = useState('posts');
  const current = STUDIO_PAGES.find((item) => item.id === activeId)!;
  return (
    <IndexShell
      label="Content studio"
      data-type-set="dense"
      groups={STUDIO_NAV}
      activeId={activeId}
      onNavigate={setActiveId}
      show={['icon', 'status']}
      facts={[
        { label: 'Site', value: 'fieldnotes.example' },
        { label: 'Signed in', value: 'M. Hopper', detail: <Button size="sm">Sign out</Button> },
      ]}
    >
      <ShellPage
        key={activeId}
        title={current.label}
        count={activeId === 'posts' ? 12 : undefined}
        actions={
          <>
            <Button size="sm" variant="secondary">Preview site</Button>
            <Button size="sm">New post</Button>
          </>
        }
      >
        {activeId === 'posts' ? <StudioPosts /> : <NotBuilt />}
      </ShellPage>
    </IndexShell>
  );
}
