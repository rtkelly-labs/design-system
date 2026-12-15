'use client';

import type { ReactNode } from 'react';
import {
  DEFAULT_PULL_REQUEST,
  DEFAULT_REVIEW_REPORT,
  ObservabilityConsole,
  PullRequestPage,
  ReviewReportPage,
  SaasLandingPage,
} from '@rtkelly-labs/design-system';
import KanbanBoard from '@/apps/kanban/board';
import InboxApp from '@/apps/inbox/app';
import VisualReview from '@/apps/visual-review/app';
import RepositorySettings from '@/apps/settings/repository-settings';
import CalendarApp from '@/apps/calendar/app';
import EditorWorkbench from '@/apps/editor/workbench';
import AtomicLadder from '@/tiers/AtomicLadder';
import { CardStage } from '@/cards/CardStage';
import SketchWarning from '@/proposals/SketchWarning';
import SketchAccents from '@/proposals/SketchAccents';
import Presentations from '@/proposals/Presentations';

/** The sample pages, keyed by the slug in `./registry.ts`. */
const SAMPLE_PAGES: Record<string, () => ReactNode> = {
  kanban: () => <KanbanBoard />,
  inbox: () => (
    <main id="main-content">
      <InboxApp />
    </main>
  ),
  'visual-review': () => <VisualReview />,
  settings: () => (
    <div className="mx-auto flex max-w-4xl flex-col gap-8 p-4 sm:p-6">
      <RepositorySettings />
    </div>
  ),
  calendar: () => (
    <main id="main-content">
      <CalendarApp />
    </main>
  ),
  editor: () => <EditorWorkbench />,
  'landing-page': () => (
    <main id="main-content" className="bg-surface-base text-content-primary">
      <SaasLandingPage />
    </main>
  ),
  observability: () => <ObservabilityConsole />,
  'review-report': () => (
    <main id="main-content" className="bg-surface-base text-content-primary">
      <ReviewReportPage report={DEFAULT_REVIEW_REPORT} />
    </main>
  ),
  'pull-request': () => <PullRequestPage id="main-content" pullRequest={DEFAULT_PULL_REQUEST} />,
  'atomic-ladder': () => <AtomicLadder />,
  'card-palette': () => <CardStage card="palette" />,
  'card-type': () => <CardStage card="type" />,
  'card-components': () => <CardStage card="components" />,
  'card-levels': () => <CardStage card="levels" />,
  'card-status': () => <CardStage card="status" />,
  'proposal-sketch-warning': () => <SketchWarning />,
  'proposal-sketch-accents': () => <SketchAccents />,
  'proposal-presentations': () => <Presentations />,
};

export function SamplePage({ slug }: { slug: string }) {
  const render = SAMPLE_PAGES[slug];
  if (!render) throw new Error(`No sample page registered for "${slug}" in src/samples/index.tsx`);
  return render();
}
