'use client';

import { useState } from 'react';
import { Button, cn, PauseIcon, PlayIcon } from '@rtkelly-labs/design-system';
import { FrontPage, GUTTER, LEDE } from '../front/Front';
import { Title } from '../front/Title';
import { Hills, Mountains } from './Land';

/** A front page that is one screen: the title cut out of a landscape, which goes slowly by. */
export default function RidgelinePage({ title }: { title?: string }) {
  const [paused, setPaused] = useState(false);
  return (
    <FrontPage path="/ridgeline/" places="/docs-home/" className="flex min-h-svh flex-col">
      <main id="main-content" className="relative isolate flex grow flex-col overflow-hidden bg-accent-primary [--hills:11vw] sm:[--hills:9vw] lg:[--hills:min(3.8vw,6svh)]">
        {/* However few lines the title takes, it stands on the hills and the sky is as tall.
            The hills hide the same share of a small title as of a large one: `--dip`, in ems. */}
        <div className="relative flex min-h-[83vw] flex-col justify-end pt-[34vw] [--tall:64vw] lg:min-h-[calc(2.2vw+var(--tall))] lg:pt-[2.2vw] lg:[--tall:min(41.3vw,85.7svh-6.7rem)]">
          <Mountains className="absolute inset-0 -z-10 size-full" />
          <Title className="mx-4 sm:mx-8 lg:mx-14" textClassName="mb-[calc(var(--hills)-var(--dip)-(1lh-0.84em)/2)] text-surface-base [--dip:0.38em] sm:[--dip:0.31em] lg:[--dip:0.14em]">{title}</Title>
        </div>
        <div className={cn(GUTTER, 'relative -mt-(--hills) flex min-h-80 grow flex-col justify-end pb-8 lg:min-h-44')}>
          <Hills paused={paused} className="absolute top-0 left-0 h-[80vw] w-[280%] sm:h-[min(50vw,40svh)] sm:w-[170%] lg:h-[min(18vw,22svh)] lg:w-full" />
          <div className="relative flex flex-wrap items-center justify-between gap-x-8 gap-y-4 text-content-inverse">
            <p className="m-0 text-xl leading-snug font-bold text-balance">{LEDE}</p>
            {/* The usual focus ring is lost on an accent at full strength. The ground shows on all three. */}
            <div className="flex gap-3 [--ds-focus-color:var(--ds-surface-base)]">
              <Button variant="secondary" size="lg" className="bg-surface-base motion-reduce:hidden" aria-label={paused ? 'Play the landscape' : 'Pause the landscape'} onClick={() => setPaused(!paused)}>
                {paused ? <PlayIcon size="md" /> : <PauseIcon size="md" />}
              </Button>
              <Button href="/docs-home/#docs" variant="secondary" weight="strong" size="lg" className="bg-surface-base">Get started</Button>
            </div>
          </div>
        </div>
      </main>
    </FrontPage>
  );
}
