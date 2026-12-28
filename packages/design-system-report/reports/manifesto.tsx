/**
 * The Design Manifesto: `DESIGN.md` §1 of @rtkelly-labs/design-system, printed on A4.
 *
 * It writes nothing of its own. The words come from the same parse as Storybook's landing page, and
 * the specimens are the same components, so there is no second copy to fall behind. The rules under
 * each belief are in `DESIGN.md`; what the system looks like is the compendium.
 *
 * Pages are `min-h-[297mm]`: too much content grows the page and `ds-report --strict` fails on it.
 */

import { readFileSync } from 'node:fs';
import path from 'node:path';
import type { ReactNode } from 'react';
import { ThemeProvider, type ThemeLevel } from '@rtkelly-labs/design-system';
import { BeliefText, Inline, SPECIMENS, parseManifesto, type Belief } from '../../design-system/src/stories/manifesto';
import { PACKAGE } from '../../design-system/src/stories/packageInfo';
import { QuadrantFrame } from '../../design-system/src/stories/tour';

// From the package root, where `pnpm manifesto` and the tests run: a bundled report has no source path of its own.
const { line, lead, beliefs, not } = parseManifesto(readFileSync(path.resolve('../../DESIGN.md'), 'utf8'));

/** The line is two halves, one to a surface. */
const [chalk = '', ink = ''] = line.replace(/\.$/, '').split(', ');

/** The first page after the cover holds the tall pair, and the rest are shared out. `--strict` fails a page that overflows. */
const SPREADS = [beliefs.slice(0, 2), beliefs.slice(2, 4), beliefs.slice(4, 6), beliefs.slice(6)];
const PAGES = SPREADS.length + 1;

/** Specimens are laid out for a screen; this is the fraction that fits each page. */
const SPECIMEN_ZOOM = [0.72, 0.72, 0.72, 0.72] as const;

function Half({ level, words, children }: { level: ThemeLevel; words: string; children?: ReactNode }) {
  return (
    <ThemeProvider scoped defaultLevel={level} className="flex h-[148.5mm] flex-col justify-between bg-surface-base px-[16mm] py-[16mm] text-content-primary">
      <div className="flex items-start justify-between gap-8">
        <span className="max-w-[9ch] font-display text-[5.25rem] font-bold uppercase leading-[0.92] tracking-[-0.02em]">{words}</span>
        <QuadrantFrame step={level === 'midnight' ? 0 : 2} drawing={level === 'midnight' ? 'cell' : 'hatch'} size={168} />
      </div>
      {children}
    </ThemeProvider>
  );
}

function BeliefSection({ belief, zoom }: { belief: Belief; zoom: number }) {
  return (
    <section className="flex break-inside-avoid flex-col gap-3">
      <h2 className="m-0 font-display text-[1.5rem] font-bold leading-tight">{belief.title}</h2>
      <BeliefText belief={belief} className="m-0 max-w-[72ch] font-sans text-[0.9375rem] leading-normal text-content-secondary" />
      <div style={{ zoom }}>{SPECIMENS[belief.id]}</div>
    </section>
  );
}

export default function Manifesto() {
  return (
    <main className="w-full bg-surface-base font-sans text-content-primary">
      <style>{'@media print { @page { size: A4; margin: 0; } }'}</style>
      <section data-page={1} className="break-after-page">
        <h1 className="sr-only">{line}</h1>
        <div aria-hidden="true">
          <Half level="midnight" words={chalk} />
        </div>
        <Half level="sketch" words={ink}>
          <p className="m-0 max-w-[52ch] text-lead text-content-secondary">
            <Inline text={lead} />
          </p>
        </Half>
      </section>
      {SPREADS.map((spread, i) => (
        <section key={spread[0]!.id} data-page={i + 2} className={i + 2 === PAGES ? '' : 'break-after-page'}>
          <ThemeProvider scoped defaultLevel="sketch" className="flex min-h-[297mm] flex-col gap-[8mm] bg-surface-base px-[16mm] pb-[8mm] pt-[12mm] text-content-primary">
            {spread.map((belief) => (
              <BeliefSection key={belief.id} belief={belief} zoom={SPECIMEN_ZOOM[i]!} />
            ))}
            {i + 2 === PAGES && (
              <section className="flex flex-col gap-3">
                <h2 className="m-0 font-display text-[1.5rem] font-bold leading-tight">What it is not</h2>
                <p className="m-0 max-w-[72ch] font-sans text-[0.9375rem] leading-normal text-content-secondary">
                  <Inline text={not} />
                </p>
              </section>
            )}
            <footer className="mt-auto flex justify-between border-t border-edge-default pt-2 text-caption text-content-muted">
              <span>
                {PACKAGE.name} {PACKAGE.version}, DESIGN.md §1
              </span>
              <span>
                {i + 2} / {PAGES}
              </span>
            </footer>
          </ThemeProvider>
        </section>
      ))}
    </main>
  );
}
