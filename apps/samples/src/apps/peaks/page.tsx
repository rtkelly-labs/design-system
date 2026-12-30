'use client';

import { useMemo, useState, useSyncExternalStore } from 'react';
import { Button, cn } from '@rtkelly-labs/design-system';
import { FrontPage, GUTTER, LEDE } from '../front/Front';
import { Title } from '../front/Title';
import { PLACES_FOR_TALLEST, SIDES } from './peaks';
import type { Wish } from './peaks';
import { Picture } from './Picture';

const never = () => () => {};
const asked = () => window.location.search;

/** `?seed=`, `?sun=`, `?tallest=` and `?light=` in the address stand in for the props, to try them. */
function read(search: string): Wish & { seed?: number } {
  const params = new URLSearchParams(search);
  const number = (name: string) => {
    const value = params.get(name);
    return value && /^\d{1,9}(\.\d+)?$/.test(value) ? Number(value) : undefined;
  };
  const one = <T extends string>(name: string, of: readonly T[]) => of.find((value) => value === params.get(name));
  const found = { seed: number('seed'), sun: number('sun'), tallest: one('tallest', PLACES_FOR_TALLEST), light: one('light', SIDES) };
  return Object.fromEntries(Object.entries(found).filter(([, value]) => value !== undefined));
}

/**
 * A front page whose picture is never the same two days running.
 *
 * The picture is a function of `seed` and reads no clock, so a site passes the day (20261230, say)
 * and everyone sees the same one. It is still. The button draws the next.
 *
 * A site that wants a say sets `sun`, `tallest` or `light`, and the seed arranges the rest round it.
 */
export default function PeaksPage({ title, seed = 20260914, sun, tallest, light }: { title?: string; seed?: number } & Wish) {
  const [on, setOn] = useState(0);
  const search = useSyncExternalStore(never, asked, () => '');
  const { seed: start, ...wish } = useMemo(() => ({ seed, sun, tallest, light, ...read(search) }), [seed, sun, tallest, light, search]);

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
        <Picture seed={start + on} wish={wish} className="relative -z-10 mt-6 h-[max(20rem,86vw)] sm:h-[60vw] sm:landscape:absolute sm:landscape:inset-0 sm:landscape:mt-0 sm:landscape:h-auto" />
      </main>
    </FrontPage>
  );
}
