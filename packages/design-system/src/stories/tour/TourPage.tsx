import type { ReactNode } from 'react';
import { semanticTokens } from '../../lib/theme';
import { PageFrame } from '../manifesto/ManifestoPage';
import { CHAPTERS } from './chapters';
import type { Chapter } from './chapters';

/** One chapter: a heading, one line saying what to look at, and the specimen. */
export function TourChapter({ chapter }: { chapter: Chapter }): ReactNode {
  return (
    <section id={chapter.id.toLowerCase()} className="flex flex-col gap-4 border-t border-edge-default pt-4">
      <div className="flex flex-col gap-1">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4">
          <h2 className="text-title font-bold" style={{ fontFamily: semanticTokens.font.display }}>
            {chapter.title}
          </h2>
          <span className="text-caption text-content-muted">DESIGN.md §{chapter.section}</span>
        </div>
        <p className="max-w-[80ch] text-body text-content-secondary">{chapter.caption}</p>
      </div>
      {chapter.specimen}
    </section>
  );
}

/** The whole tour on one page, as Storybook shows it. */
export function TourPage() {
  return (
    <PageFrame>
      <header className="flex flex-col gap-4">
        <h1 className="text-hero leading-none font-bold tracking-tight uppercase" style={{ fontFamily: semanticTokens.font.display }}>
          Tour
        </h1>
        <p className="max-w-[60ch] text-lead text-content-secondary">
          The whole system, seen once. Every value here is read from the theme as the page draws.
        </p>
      </header>
      {CHAPTERS.map((chapter) => (
        <TourChapter key={chapter.id} chapter={chapter} />
      ))}
    </PageFrame>
  );
}
