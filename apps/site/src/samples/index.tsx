'use client';

import type { ReactNode } from 'react';
import { FinanceConsole, ContentStudio } from '@/generated/admin';
import CalendarApp from '@umbound/design-system-samples/calendar';
import EditorWorkbench from '@umbound/design-system-samples/editor';
import { SampleHost } from '@umbound/design-system-samples/host';
import InboxApp from '@umbound/design-system-samples/inbox';
import KanbanBoard from '@umbound/design-system-samples/kanban';
import { SaasLandingPage } from '@umbound/design-system-samples/landing-page';
import { ObservabilityConsole } from '@umbound/design-system-samples/observability';
import { PullRequestPage } from '@umbound/design-system-samples/pull-request';
import { DEFAULT_PULL_REQUEST, DEFAULT_REVIEW_REPORT } from '@umbound/design-system-samples/review';
import RepositorySettings from '@umbound/design-system-samples/settings';
import { LinkProvider } from '@umbound/design-system';
import { ReviewReportPage } from '@umbound/design-system-report';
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
