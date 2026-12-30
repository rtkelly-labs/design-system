import type { ReactNode } from 'react';
import { Inline } from './Inline';

/**
 * The head of every docs page: the title and a one-paragraph lede, under an
 * eyebrow where nothing else says which part of the site this is. Outside the prose scope, because the
 * page title is set larger and tighter than an article `h1`.
 */
export function PageIntro({
  eyebrow,
  title,
  lede,
  children,
}: {
  eyebrow?: string;
  title: string;
  lede: string;
  children?: ReactNode;
}) {
  return (
    <header className="not-prose mb-8 flex flex-col gap-3">
      {eyebrow ? <p className="m-0 type-label text-content-secondary">{eyebrow}</p> : null}
      <h1 className="m-0 w-fit border-b-2 border-edge-strong pb-2 font-display text-4xl font-extrabold tracking-tight text-content-primary uppercase sm:text-5xl">
        {title}
      </h1>
      <p className="m-0 max-w-3xl text-lg leading-relaxed text-content-secondary [&_code]:border [&_code]:border-edge-default [&_code]:bg-surface-raised [&_code]:px-1.5 [&_code]:font-mono [&_code]:text-[0.9em] [&_code]:text-content-primary">
        <Inline text={lede} />
      </p>
      {children}
    </header>
  );
}
