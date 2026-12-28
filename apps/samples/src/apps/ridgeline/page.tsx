'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import { Pause, Play } from 'lucide-react';
import { Button, MobileNav, SiteHeader, SiteNav, SiteNavItem } from '@rtkelly-labs/design-system';
import { STATEMENT } from '../statement';
import { Hills, Mountains } from './Land';

const NAV = [['Docs', '#docs'], ['Components', '#components'], ['Examples', '#examples']].map(([title, id]) => (
  <SiteNavItem key={title} href={`/docs-home/${id}`}>{title}</SiteNavItem>
));

/** Milliseconds between one step of the hills and the next: they move the way a cut-out film does. */
const BEAT = 220;

const STILL = '(prefers-reduced-motion: reduce)';
function subscribeStill(changed: () => void) {
  const media = window.matchMedia(STILL);
  media.addEventListener('change', changed);
  return () => media.removeEventListener('change', changed);
}
const wantsStill = () => window.matchMedia(STILL).matches;

/** A front page that is one screen: the title cut out of a landscape, which goes slowly by. */
export default function RidgelinePage() {
  const [steps, setSteps] = useState(0);
  const [paused, setPaused] = useState(false);
  const still = useSyncExternalStore(subscribeStill, wantsStill, () => true);
  useEffect(() => {
    if (paused || still) return;
    const beat = setInterval(() => setSteps((now) => now + 1), BEAT);
    return () => clearInterval(beat);
  }, [paused, still]);

  return (
    <div className="flex min-h-svh flex-col overflow-x-clip bg-surface-base text-content-primary">
      <SiteHeader
        brand="Design System"
        brandHref="/ridgeline/"
        nav={<SiteNav label="Primary">{NAV}</SiteNav>}
        mobileNav={<MobileNav label="Primary">{NAV}</MobileNav>}
        className="border-b-2 bg-surface-base [&>[data-slot=site-header-bar]]:max-w-none sm:[&>[data-slot=site-header-bar]]:px-8 lg:[&>[data-slot=site-header-bar]]:px-14"
      />
      <main id="main-content" className="relative isolate flex grow flex-col overflow-hidden bg-accent-primary">
        <div className="relative pt-[34vw] lg:pt-[2.2vw]">
          <Mountains className="absolute inset-0 -z-10 size-full" />
          <h1 className="m-0 px-4 sm:px-8 lg:px-14">
            <span className={`${STATEMENT} -ml-[0.03em] block text-[29vw] leading-[0.84] whitespace-nowrap text-surface-base uppercase lg:text-[min(24.6vw,51svh-4rem)]`}>
              Design<br />System
            </span>
          </h1>
        </div>
        <div className="relative -mt-[11vw] flex min-h-80 grow flex-col justify-end px-4 pb-8 sm:px-8 sm:-mt-[9vw] lg:-mt-[min(3.8vw,6svh)] lg:min-h-44 lg:px-14">
          <Hills steps={steps} className="absolute top-0 left-0 h-[80vw] w-[280%] sm:h-[min(50vw,40svh)] sm:w-[170%] lg:h-[min(18vw,22svh)] lg:w-full" />
          <div className="relative flex flex-wrap items-center justify-between gap-x-8 gap-y-4 text-content-inverse">
            <p className="m-0 text-xl leading-snug font-bold text-balance">React components for slate and for paper</p>
            {/* The usual focus ring is lost on an accent at full strength. The ground shows on all three. */}
            <div className="flex gap-3 [--ds-focus-color:var(--ds-surface-base)]">
              <Button variant="secondary" size="lg" className="bg-surface-base motion-reduce:hidden" aria-label={paused ? 'Play the landscape' : 'Pause the landscape'} onClick={() => setPaused((now) => !now)}>
                {paused ? <Play aria-hidden="true" className="size-5" /> : <Pause aria-hidden="true" className="size-5" />}
              </Button>
              <Button href="/docs-home/#docs" variant="secondary" weight="strong" size="lg" className="bg-surface-base">Get started</Button>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
