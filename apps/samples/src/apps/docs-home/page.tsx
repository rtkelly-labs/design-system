import type { ReactNode } from 'react';
import { cn, MobileNav, SiteHeader, SiteNav, SiteNavItem } from '@rtkelly-labs/design-system';
import { SAMPLES } from '@/samples/registry';
import { ComponentIndex } from './ComponentIndex';
import { Swell } from './Swell';
import { GUIDES, PLACES } from './ways';

const WIDTH = 'max-w-[96rem] px-4 sm:px-8 lg:px-14';

const NAV = PLACES.map(({ id, title }) => <SiteNavItem key={id} href={`#${id}`}>{title}</SiteNavItem>);

/** One place: its name in its own accent, after squares that grow towards it. */
function Place({ place, children }: { place: (typeof PLACES)[number]; children: ReactNode }) {
  const { id, title, ink, fill, rule } = place;
  return (
    <section id={id} aria-labelledby={`${id}-title`} className={cn('scroll-mt-0 border-t-8', rule)}>
      <div className={cn(WIDTH, 'py-14 lg:py-20')}>
        <div className="mb-10 flex items-center gap-5 lg:mb-14">
          <span aria-hidden="true" className="flex shrink-0 items-center gap-2 sm:gap-3">
            {['size-2 sm:size-3', 'size-5 sm:size-8', 'size-9 sm:size-14'].map((size) => <span key={size} className={cn(size, fill)} />)}
          </span>
          <h2 id={`${id}-title`} className={cn('m-0 font-display text-4xl leading-none font-bold tracking-tight sm:text-6xl', ink)}>{title}</h2>
        </div>
        {children}
      </div>
    </section>
  );
}

const WHOLE = SAMPLES.filter(({ slug }) =>
  ['two-surfaces', 'inbox', 'editor', 'calendar', 'kanban', 'settings', 'observability', 'pull-request', 'blog'].includes(slug),
);

/**
 * The front page of the documentation. Colour is place: each of the three has one accent, which the
 * reader meets in the squares and then follows down the page.
 */
export default function DocsHomePage() {
  const [docs, components, examples] = PLACES;
  return (
    <div className="bg-surface-base text-content-primary">
      <SiteHeader
        brand="Design System"
        brandHref="/two-surfaces/"
        nav={<SiteNav label="Primary">{NAV}</SiteNav>}
        mobileNav={<MobileNav label="Primary">{NAV}</MobileNav>}
        className="border-b-2 bg-surface-base [&>[data-slot=site-header-bar]]:max-w-none sm:[&>[data-slot=site-header-bar]]:px-8 lg:[&>[data-slot=site-header-bar]]:px-14"
      />
      <main id="main-content">
        <div className="[container-type:inline-size]">
          {/* As tall as the window leaves room for, and always a whole number of cells both ways, so that no square is cut. */}
          <div className="relative [--cell:calc(100cqw/6)] sm:h-[max(7*var(--cell),round(down,min(100svh-5.75rem,9*var(--cell)),var(--cell)))] sm:[--cell:calc(100cqw/max(14,round(tan(atan2(100cqw,max(92px,(100svh-5.75rem)/7))),1)))]">
            <div className="pointer-events-none relative z-10 px-4 pt-10 pb-8 sm:w-[calc(5*var(--cell))] sm:px-8 sm:pt-[calc(0.4*var(--cell))] sm:pr-0 sm:pb-0 lg:pl-14">
              <h1 className="m-0 font-display text-[calc(1.4*var(--cell))] leading-[0.92] font-bold tracking-[-0.02em] uppercase sm:text-[calc(1.15*var(--cell))]">Design<br />System</h1>
              <p className="mt-5 mb-0 text-xl leading-snug text-balance sm:mt-[calc(0.25*var(--cell))] sm:text-[max(1rem,0.215*var(--cell))]">React components for slate and for paper</p>
            </div>
            <Swell className="relative h-[calc(9*var(--cell))] sm:absolute sm:inset-0 sm:h-auto" />
          </div>
        </div>

        <Place place={docs}>
          <div className="grid gap-x-10 gap-y-12 lg:grid-cols-3">
            {GUIDES.map(({ group, pages }) => (
              <section key={group} aria-label={group}>
                <h3 className="m-0 border-b-2 border-accent-primary pb-2 text-xl font-bold">{group}</h3>
                <ul className="m-0 list-none p-0">
                  {pages.map((title) => (
                    <li key={title} className="border-b border-edge-default py-4">
                      <a href="#docs" className="text-lg font-bold text-content-primary decoration-accent-primary decoration-2 underline-offset-4 hover:underline">{title}</a>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        </Place>

        <Place place={components}>
          <ComponentIndex />
        </Place>

        <Place place={examples}>
          <ul className="m-0 grid list-none gap-x-10 p-0 sm:grid-cols-2 lg:grid-cols-3">
            {WHOLE.map(({ slug, title }) => (
              <li key={slug} className="border-t-2 border-accent-tertiary py-5">
                <h3 className="m-0 text-xl font-bold">
                  <a href={`/${slug}/`} className="text-content-primary decoration-accent-tertiary decoration-2 underline-offset-4 hover:underline">{title}</a>
                </h3>
              </li>
            ))}
          </ul>
        </Place>
      </main>
    </div>
  );
}
