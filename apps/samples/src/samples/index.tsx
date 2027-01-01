'use client';

import type { ReactNode } from 'react';
import { GeneratedBackground, terrainMeshBackground } from '@umbound/design-system';
import { ReviewReportPage } from '@umbound/design-system-report';
import { DEFAULT_PULL_REQUEST, DEFAULT_REVIEW_REPORT } from '@/data/review';
import { SaasLandingPage } from '@/apps/landing-page/SaasLandingPage';
import { PullRequestPage } from '@/apps/pull-request/PullRequestPage';
import { ExperimentsView } from '@/apps/experiments/ExperimentsView';
import { DesignSandbox } from '@/apps/design-sandbox/DesignSandbox';
import DocsHomePage from '@/apps/docs-home/page';
import ThreeSidesPage from '@/apps/three-sides/page';
import SpiralPage from '@/apps/spiral/page';
import RidgelinePage from '@/apps/ridgeline/page';
import PeaksPage from '@/apps/peaks/page';
import EclipsePage from '@/apps/eclipse/page';
import HorizonPage from '@/apps/horizon/page';
import StillWaterPage from '@/apps/still-water/page';
import MoonrisePage from '@/apps/moonrise/page';
import LinesPage from '@/apps/lines/page';
import KanbanBoard from '@/apps/kanban/board';
import Console from '@/apps/observability/app';
import InboxApp from '@/apps/inbox/app';
import RepositorySettings from '@/apps/settings/repository-settings';
import DeploymentConfiguration from '@/apps/configuration/deployment';
import CalendarApp from '@/apps/calendar/app';
import BlogFrontPage from '@/apps/blog/front-page';
import BlogPostPage, { BlogNotePage } from '@/apps/blog/post';
import VerdictLandingPage from '@/apps/landing-verdict/page';
import EditorWorkbench from '@/apps/editor/workbench';
import CodeExamples from '@/apps/code/app';
import BackgroundsApp from '@/apps/backgrounds/app';
import Display from '@/apps/display/page';
import Colours from '@/apps/colours/app';
import Desktop from '@/apps/desktop/app';
import Sandbox from '@/apps/sandbox/app';
import AtomicLadder from '@/tiers/AtomicLadder';
import { CardStage } from '@/cards/CardStage';

/** The sample pages, keyed by the slug in `./registry.ts`. */
const SAMPLE_PAGES: Record<string, (props: { title?: string }) => ReactNode> = {
  kanban: () => <KanbanBoard />,
  inbox: () => (
    // Full height: the inbox's panes fill the viewport and scroll on their own. On a viewport too
    // short for the panes (the inbox's own min-height), the page scrolls instead.
    <main id="main-content" className="h-full overflow-y-auto print:h-auto">
      <InboxApp />
    </main>
  ),
  settings: () => <RepositorySettings />,
  configuration: () => <DeploymentConfiguration />,
  calendar: () => (
    <main id="main-content">
      <CalendarApp />
    </main>
  ),
  editor: () => <EditorWorkbench />,
  desktop: () => <Desktop />,
  display: () => <Display />,
  colours: () => <Colours />,
  'landing-page': () => (
    <main id="main-content" className="relative isolate bg-surface-base text-content-primary">
      <div className="absolute inset-x-0 top-0 h-[44rem] mask-b-from-60%">
        <GeneratedBackground background={terrainMeshBackground} />
      </div>
      <div className="relative">
        <SaasLandingPage />
      </div>
    </main>
  ),
  'landing-verdict': () => <VerdictLandingPage />,
  'docs-home': (props) => <DocsHomePage {...props} />,
  'three-sides': (props) => <ThreeSidesPage {...props} />,
  spiral: (props) => <SpiralPage {...props} />,
  ridgeline: (props) => <RidgelinePage {...props} />,
  peaks: (props) => <PeaksPage {...props} />,
  eclipse: (props) => <EclipsePage {...props} />,
  horizon: (props) => <HorizonPage {...props} />,
  'still-water': (props) => <StillWaterPage {...props} />,
  moonrise: (props) => <MoonrisePage {...props} />,
  lines: (props) => <LinesPage {...props} />,
  observability: () => <Console />,
  'review-report': () => (
    <main id="main-content" className="bg-surface-base text-content-primary">
      <ReviewReportPage report={DEFAULT_REVIEW_REPORT} />
    </main>
  ),
  'pull-request': () => <PullRequestPage id="main-content" pullRequest={DEFAULT_PULL_REQUEST} />,
  blog: () => <BlogFrontPage />,
  'blog-post': () => <BlogPostPage />,
  'blog-note': () => <BlogNotePage />,
  code: () => <CodeExamples />,
  backgrounds: () => (
    <main id="main-content">
      <BackgroundsApp />
    </main>
  ),
  sandbox: () => <Sandbox />,
  experiments: () => (
    <main id="main-content">
      <ExperimentsView />
    </main>
  ),
  'design-sandbox': () => (
    <main id="main-content">
      <DesignSandbox />
    </main>
  ),
  'atomic-ladder': () => <AtomicLadder />,
  'card-palette': () => <CardStage card="palette" />,
  'card-type': () => <CardStage card="type" />,
  'card-components': () => <CardStage card="components" />,
  'card-levels': () => <CardStage card="levels" />,
  'card-status': () => <CardStage card="status" />,
};

/** `title` is what a front page says, in place of its own. */
export function SamplePage({ slug, title }: { slug: string; title?: string }) {
  const render = SAMPLE_PAGES[slug];
  if (!render) throw new Error(`No sample page registered for "${slug}" in src/samples/index.tsx`);
  return render({ title });
}
