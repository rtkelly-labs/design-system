import type { ReactNode } from 'react';
import { cn, MobileNav, SiteHeader, SiteNav, SiteNavItem } from '@rtkelly-labs/design-system';
import { SAMPLES } from '@/samples/registry';
import { ComponentIndex } from './ComponentIndex';
import { Places } from './Places';
import { GUIDES, PLACES } from './places';

const WIDTH = 'max-w-[96rem] px-4 sm:px-8 lg:px-14';

const NAV = PLACES.map(({ id, title }) => <SiteNavItem key={id} href={`#${id}`}>{title}</SiteNavItem>);

/** One place: its name in its own accent, under the mark that pointed to it. */
function Place({ place, children }: { place: (typeof PLACES)[number]; children: ReactNode }) {
  const { id, title, lede, ink, fill, rule } = place;
  return (
    <section id={id} aria-labelledby={`${id}-title`} className={cn('scroll-mt-0 border-t-8', rule)}>
      <div className={cn(WIDTH, 'py-14 lg:py-20')}>
        <div className="mb-10 flex items-center gap-5 lg:mb-14">
          <span aria-hidden="true" className="grid size-14 shrink-0 grid-cols-2 grid-rows-2 border border-edge-default sm:size-20">
            <span className={cn('col-start-2 row-start-2', fill)} />
          </span>
          <div>
            <h2 id={`${id}-title`} className={cn('m-0 font-display text-4xl leading-none font-bold tracking-tight sm:text-6xl', ink)}>{title}</h2>
            <p className="mt-2 mb-0 text-lg text-content-secondary">{lede}</p>
          </div>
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
 * reader meets in the field and then follows down the page.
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
        <h1 className="sr-only">Design System documentation</h1>
        <Places />

        <Place place={docs}>
          <div className="grid gap-x-10 gap-y-12 lg:grid-cols-3">
            {GUIDES.map(({ group, pages }) => (
              <section key={group} aria-label={group}>
                <h3 className="m-0 border-b-2 border-accent-primary pb-2 text-xl font-bold">{group}</h3>
                <ul className="m-0 list-none p-0">
                  {pages.map(([title, lede]) => (
                    <li key={title} className="border-b border-edge-default py-4">
                      <a href="#docs" className="text-lg font-bold text-content-primary decoration-accent-primary decoration-2 underline-offset-4 hover:underline">{title}</a>
                      <p className="mt-1 mb-0 text-content-secondary">{lede}</p>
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
            {WHOLE.map(({ slug, title, lede }) => (
              <li key={slug} className="border-t-2 border-accent-tertiary pt-3 pb-9">
                <h3 className="m-0 text-xl font-bold">
                  <a href={`/${slug}/`} className="text-content-primary decoration-accent-tertiary decoration-2 underline-offset-4 hover:underline">{title}</a>
                </h3>
                <p className="mt-2 mb-0 leading-relaxed text-content-secondary">{lede}</p>
              </li>
            ))}
          </ul>
        </Place>
      </main>
    </div>
  );
}
