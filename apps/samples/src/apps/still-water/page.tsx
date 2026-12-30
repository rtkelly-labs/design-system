import type { ReactNode } from 'react';
import { cn } from '@rtkelly-labs/design-system';
import { CLEAR } from '../blog/Horizon';
import { FrontPage, TopRow } from '../front/Front';
import { STANDING, Title } from '../front/Title';
import { Water } from './Water';

const TITLE = 'mx-4 text-center sm:mx-8 lg:mx-14';

/** The three accents, one after another, from the water's edge. */
const COLOURS = 'bg-[linear-gradient(to_top,var(--color-accent-primary)_36%,var(--color-accent-secondary)_0_68%,var(--color-accent-tertiary)_0)] bg-clip-text text-transparent';

/** A front page that is one screen: the title on the edge of the water, which gives it back in bars. */
export default function StillWaterPage({ title }: { title?: string }) {
  return <WaterPage path="/still-water/" title={title} className="[--sky:1] [--stretch:1.25] [--tall:64vw] sm:landscape:[--sky:0.8] sm:landscape:[--stretch:2.6] sm:landscape:[--tall:26svh]" />;
}

/**
 * The page itself, with `children` behind the title. `className` sets three properties: `--sky`, how much
 * there is above the water for each part below; `--tall`, the title's; and `--stretch`, its reflection's.
 */
export function WaterPage({ path, title, className, children }: { path: string; title?: string; className: string; children?: ReactNode }) {
  return (
    <FrontPage path={path} places="/docs-home/" className="flex min-h-svh flex-col">
      <main id="main-content" className={cn('flex grow flex-col', className)}>
        <div className="relative isolate flex grow-(--sky) basis-0 flex-col gap-4 overflow-clip border-b-4 border-edge-strong">
          <TopRow start="/docs-home/#docs" />
          {children && <div aria-hidden="true" className="absolute inset-y-0 left-1/2 -z-10 w-0">{children}</div>}
          <Title className={cn('mt-auto', TITLE)} textClassName={cn(STANDING, CLEAR)}>{title}</Title>
        </div>
        <div aria-hidden="true" className="relative min-h-40 grow basis-0 [clip-path:url(#water)]">
          <Water />
          {/* The title again, turned over the edge it stands on. */}
          <div className="absolute inset-x-0 bottom-full origin-bottom scale-y-[calc(var(--stretch)*-1)]">
            <Title drawn className={TITLE} textClassName={cn(STANDING, COLOURS)}>{title}</Title>
          </div>
        </div>
      </main>
    </FrontPage>
  );
}
