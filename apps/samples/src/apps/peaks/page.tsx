'use client';

import { useState, useSyncExternalStore } from 'react';
import { Button, cn } from '@rtkelly-labs/design-system';
import { FrontPage, GUTTER, LEDE } from '../front/Front';
import { Title } from '../front/Title';
import { Picture } from './Picture';

const never = () => () => {};
/** `?seed=` in the address stands in for `seed`, to try one. */
const asked = () => new URLSearchParams(window.location.search).get('seed');

/**
 * A front page whose picture is never the same two days running.
 *
 * The picture is a function of `seed` and reads no clock, so a site passes the day (20261230, say)
 * and everyone sees the same one. It is still. The button draws the next.
 */
export default function PeaksPage({ title, seed = 20260914 }: { title?: string; seed?: number }) {
  const [on, setOn] = useState(0);
  const wanted = useSyncExternalStore(never, asked, () => null);
  const start = wanted && /^\d{1,9}$/.test(wanted) ? Number(wanted) : seed;

  return (
    <FrontPage path="/peaks/" places="/docs-home/">
      {/* The words stand beside the picture in any window wider than it is tall, and above it in the rest. */}
      <main id="main-content" className="relative isolate overflow-hidden border-b-2 border-edge-strong sm:landscape:min-h-[max(20rem,calc(100svh-3.5rem))]">
        <div className={cn(GUTTER, 'pt-10 sm:landscape:pt-[min(3rem,5svh)]')}>
          {/* The mountains leave this much of the left to the words, whatever the seed: see `ceilingAt`. */}
          <Title className="[--tall:64vw] sm:landscape:w-[41vw] sm:landscape:[--tall:max(6rem,min(34vw,62svh-7.5rem))]">{title}</Title>
          <p className="mt-6 mb-0 text-xl leading-snug text-balance sm:landscape:mt-[min(1.5rem,3svh)] sm:landscape:max-w-[47vw] sm:landscape:max-lg:text-base">{LEDE}</p>
          <div className="mt-5 flex flex-wrap gap-3 sm:landscape:mt-[min(1.25rem,3svh)]">
            <Button href="/docs-home/#docs" variant="primary" weight="strong" size="lg">Get started</Button>
            <Button variant="secondary" size="lg" className="bg-surface-base" onClick={() => setOn((now) => now + 1)}>Draw another</Button>
          </div>
        </div>
        <Picture seed={start + on} className="relative -z-10 mt-6 h-[max(20rem,86vw)] sm:h-[60vw] sm:landscape:absolute sm:landscape:inset-0 sm:landscape:mt-0 sm:landscape:h-auto" />
      </main>
    </FrontPage>
  );
}
