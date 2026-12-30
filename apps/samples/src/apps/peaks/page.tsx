'use client';

import { useState, useSyncExternalStore } from 'react';
import { Button, MobileNav, SiteHeader, SiteNav, SiteNavItem } from '@rtkelly-labs/design-system';
import { Title } from '../Title';
import { Picture } from './Picture';

const NAV = [['Writing', '/blog/'], ['Components', '/docs-home/#components'], ['Examples', '/docs-home/#examples']].map(([title, href]) => (
  <SiteNavItem key={title} href={href}>{title}</SiteNavItem>
));

const never = () => () => {};
/** `?seed=` in the address stands in for `seed`, to try one. */
const asked = () => new URLSearchParams(window.location.search).get('seed');

/**
 * The front page of a personal site: a name, and a picture that is never the same two days running.
 *
 * The picture is a function of `seed` and reads no clock, so a site passes the day (20261230, say)
 * and everyone sees the same one. It is still. The button draws the next.
 */
export default function PeaksPage({ title = 'Ryan Kelly', seed = 20260914 }: { title?: string; seed?: number }) {
  const [on, setOn] = useState(0);
  const wanted = useSyncExternalStore(never, asked, () => null);
  const start = wanted && /^\d{1,9}$/.test(wanted) ? Number(wanted) : seed;

  return (
    <div className="overflow-x-clip bg-surface-base text-content-primary">
      <SiteHeader
        brand="Ryan Kelly"
        brandHref="/peaks/"
        nav={<SiteNav label="Primary">{NAV}</SiteNav>}
        mobileNav={<MobileNav label="Primary">{NAV}</MobileNav>}
        className="border-b-2 bg-surface-base [&>[data-slot=site-header-bar]]:max-w-none sm:[&>[data-slot=site-header-bar]]:px-8 lg:[&>[data-slot=site-header-bar]]:px-14"
      />
      <main id="main-content" className="relative isolate overflow-hidden border-b-2 border-edge-strong lg:min-h-[max(34rem,calc(100svh-3.5rem))]">
        <div className="px-4 pt-10 sm:px-8 lg:px-14 lg:pt-12">
          {/* The mountains leave this much of the left to the words, whatever the seed: see `ceilingAt`. */}
          <Title className="[--tall:min(64vw,max(9rem,60svh))] lg:w-[41vw] lg:[--tall:max(11rem,min(34vw,76svh-17.5rem))]">{title}</Title>
          <p className="mt-6 mb-0 text-xl leading-snug">Full-stack engineer</p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Button href="/blog/" variant="primary" weight="strong" size="lg">Read the blog</Button>
            <Button variant="secondary" size="lg" className="bg-surface-base" onClick={() => setOn((now) => now + 1)}>Draw another</Button>
          </div>
        </div>
        <Picture seed={start + on} className="relative -z-10 mt-6 h-[max(20rem,86vw)] sm:h-[60vw] lg:absolute lg:inset-0 lg:mt-0 lg:h-auto" />
      </main>
    </div>
  );
}
