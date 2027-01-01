import { Fragment } from 'react';
import type { ReactNode } from 'react';
import { semanticTokens } from '../../lib/theme';
import { inlineParts } from './parse';
import type { Belief, Manifesto } from './parse';
import { SPECIMENS } from './specimens';

const DISPLAY = { fontFamily: semanticTokens.font.display } as const;

/** A paragraph of `DESIGN.md` §1, with its `code` set as code. */
export function Inline({ text }: { text: string }) {
  return (
    <>
      {inlineParts(text).map((part, i) =>
        part.code ? (
          <code key={i} className="text-content-primary" style={{ fontFamily: semanticTokens.font.mono }}>
            {part.text}
          </code>
        ) : (
          <Fragment key={i}>{part.text}</Fragment>
        ),
      )}
    </>
  );
}

/** What a belief says: its paragraphs, and its list where it has one. */
export function BeliefText({ belief, className }: { belief: Belief; className: string }) {
  return (
    <>
      <p className={className}>
        <Inline text={belief.body} />
      </p>
      {belief.list ? (
        <ol className={`${className} list-decimal ps-6`}>
          {belief.list.map((item) => (
            <li key={item.name}>
              <strong className="text-content-primary">{item.name}</strong>
              <Inline text={item.text} />
            </li>
          ))}
        </ol>
      ) : null}
      {belief.rest?.map((text) => (
        <p key={text} className={className}>
          <Inline text={text} />
        </p>
      ))}
    </>
  );
}

/**
 * The page both the manifesto and the tour are set on.
 *
 * The Level comes from the toolbar. `.storybook/preview.ts` sets `data-theme` on the preview
 * iframe's own `<html>` when a story renders, so a docs page is themed only if it holds at least
 * one story. That is why each of these pages is a story shown in a docs page.
 */
export function PageFrame({ children }: { children: ReactNode }) {
  return (
    <div className="bg-surface-base p-6 text-content-primary sm:p-10" style={{ fontFamily: semanticTokens.font.body }}>
      <div className="mx-auto flex max-w-[72rem] flex-col gap-14">{children}</div>
    </div>
  );
}

/**
 * The manifesto as Storybook's landing page: the text of `DESIGN.md` §1, with one live specimen
 * under each belief. It says nothing of its own.
 */
export function ManifestoPage({ manifesto }: { manifesto: Manifesto }) {
  return (
    <PageFrame>
      <header className="flex flex-col gap-5">
        <h1 className="text-hero leading-none font-bold tracking-tight text-balance uppercase" style={DISPLAY}>
          {manifesto.line.replace(/\.$/, '')}
        </h1>
        <p className="max-w-[60ch] text-lead text-pretty text-content-secondary">
          <Inline text={manifesto.lead} />
        </p>
      </header>
      {manifesto.beliefs.map((belief) => (
        <section key={belief.id} id={belief.id} className="flex flex-col gap-6 border-t border-edge-default pt-6">
          <div className="flex flex-col gap-3">
            <h2 className="text-title font-bold" style={DISPLAY}>
              {belief.title}
            </h2>
            <BeliefText belief={belief} className="max-w-[70ch] text-body text-content-secondary" />
          </div>
          {SPECIMENS[belief.id]}
        </section>
      ))}
      <section className="flex flex-col gap-3 border-t border-edge-default pt-6">
        <h2 className="text-title font-bold" style={DISPLAY}>
          What it is not
        </h2>
        <p className="max-w-[70ch] text-body text-content-secondary">
          <Inline text={manifesto.not} />
        </p>
      </section>
    </PageFrame>
  );
}
