'use client';

import type { ReactNode } from 'react';
import { FinanceConsole, ContentStudio } from '@/generated/admin';
import CalendarApp from '@rtkelly-labs/design-system-samples/calendar';
import EditorWorkbench from '@rtkelly-labs/design-system-samples/editor';
import { SampleHost } from '@rtkelly-labs/design-system-samples/host';
import InboxApp from '@rtkelly-labs/design-system-samples/inbox';
import KanbanBoard from '@rtkelly-labs/design-system-samples/kanban';
import RepositorySettings from '@rtkelly-labs/design-system-samples/settings';
import { DEFAULT_PULL_REQUEST, DEFAULT_REVIEW_REPORT, LinkProvider, ObservabilityConsole, PullRequestPage, ReviewReportPage, SaasLandingPage } from '@rtkelly-labs/design-system';
import { SampleLink } from './SampleLink';

/**
 * The sample pages, keyed by the slug in `src/content/samples.ts`. Each is a
 * composition the package exports, or an app of `apps/samples` (ADR 0023),
 * under the site's providers, so it follows the reader's level and the toast
 * queue is live.
 */
const SAMPLE_PAGES: Record<string, () => ReactNode> = {
  'landing-page': () => (
    <main id="main-content" className="bg-surface-base text-content-primary">
      <SaasLandingPage />
    </main>
  ),
  'admin-dashboard': () => <FinanceConsole />,
  'content-studio': () => <ContentStudio />,
  kanban: () => <KanbanBoard />,
  inbox: () => (
    <main id="main-content" className="h-full overflow-y-auto print:h-auto">
      <InboxApp />
    </main>
  ),
  settings: () => <RepositorySettings />,
  calendar: () => (
    <main id="main-content">
      <CalendarApp />
    </main>
  ),
  editor: () => <EditorWorkbench />,
  observability: () => <ObservabilityConsole />,
  'review-report': () => (
    <main id="main-content" className="bg-surface-base text-content-primary">
      <ReviewReportPage report={DEFAULT_REVIEW_REPORT} />
    </main>
  ),
  'pull-request': () => <PullRequestPage id="main-content" pullRequest={DEFAULT_PULL_REQUEST} />,
};

export function SamplePage({ slug }: { slug: string }) {
  const render = SAMPLE_PAGES[slug];
  if (!render) throw new Error(`No sample page registered for "${slug}" in src/samples/index.tsx`);
  return (
    <SampleHost>
      <LinkProvider component={SampleLink}>{render()}</LinkProvider>
    </SampleHost>
  );
}
