import type { ReactNode } from 'react';
import { Button, cn, MobileNav, SiteHeader, SiteNav, SiteNavItem } from '@rtkelly-labs/design-system';
import { SAMPLES } from '@/samples/registry';
import { PLACES } from './places';
import type { Place } from './places';
import { Title } from './Title';

/** The space at each side of a front page, from its header to its foot. */
export const GUTTER = 'px-4 sm:px-8 lg:px-14';

/** The line under the title. */
export const LEDE = 'React components for slate and for paper';

/** What every front page stands in. `places` is the page that holds the three places, when it is not this one. */
export function FrontPage({ path, places = '', className, children }: {
  path: string;
  places?: string;
  className?: string;
  children: ReactNode;
}) {
  const nav = PLACES.map(({ id, title }) => <SiteNavItem key={id} href={`${places}#${id}`}>{title}</SiteNavItem>);
  return (
    <div className={cn('overflow-x-clip bg-surface-base text-content-primary', className)}>
      <SiteHeader
        brand="Design System"
        brandHref={path}
        nav={<SiteNav label="Primary">{nav}</SiteNav>}
        mobileNav={<MobileNav label="Primary">{nav}</MobileNav>}
        className="border-b-2 bg-surface-base [&>[data-slot=site-header-bar]]:max-w-none sm:[&>[data-slot=site-header-bar]]:px-8 lg:[&>[data-slot=site-header-bar]]:px-14"
      />
      {children}
    </div>
  );
}

/** A first screen with its words on the left, and a picture in `children` that runs off the right. `className` is the title's. */
export function Hero({ title, start, className, children }: { title?: string; start: string; className: string; children: ReactNode }) {
  return (
    <div className="relative overflow-hidden lg:flex lg:min-h-[clamp(34rem,min(calc(100svh-5.75rem),55vw),64rem)]">
      <div className={cn(GUTTER, 'pointer-events-none relative z-10 flex flex-col items-start gap-8 pt-10 lg:grow lg:justify-between lg:py-12')}>
        <Title className={cn('w-full [--tall:64vw] lg:[--tall:max(12rem,min(31vw,100svh-20rem))]', className)}>{title}</Title>
        <div className="pointer-events-auto">
          <p className="mt-0 mb-5 text-xl leading-snug text-balance lg:max-xl:max-w-60">{LEDE}</p>
          <Button href={start} variant="primary" weight="strong" size="lg">Get started</Button>
        </div>
      </div>
      {children}
    </div>
  );
}

/** The words of a page whose picture needs the middle: the line on the left, the button on the right. */
export function TopRow({ start }: { start: string }) {
  return (
    <div className={cn(GUTTER, 'flex flex-wrap items-center justify-between gap-x-8 gap-y-4 pt-6')}>
      <p className="m-0 text-xl leading-snug text-balance sm:max-xl:max-w-60">{LEDE}</p>
      <Button href={start} variant="primary" weight="strong" size="lg">Get started</Button>
    </div>
  );
}

/** One place, further down the page: a mark of its own, its name, then what is there. */
export function PlaceSection({ place: { id, title, rule }, mark, className, children }: {
  place: Place;
  mark: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className={cn('border-t-8', rule)}>
      <div className={cn(GUTTER, 'max-w-[96rem] py-14 lg:py-20')}>
        <div className={cn('mb-10 flex items-center gap-5 lg:mb-14', className)}>
          {mark}
          <h2 id={`${id}-title`} className="m-0 text-4xl leading-none font-bold tracking-tight sm:text-6xl">{title}</h2>
        </div>
        {children}
      </div>
    </section>
  );
}

/** Links to other samples, for the examples. `className` is a link's heading. */
export function SampleLinks({ slugs, className }: { slugs: readonly string[]; className: string }) {
  return (
    <ul className="m-0 grid list-none gap-x-10 p-0 sm:grid-cols-2 lg:grid-cols-3">
      {SAMPLES.filter(({ slug }) => slugs.includes(slug)).map(({ slug, title }) => (
        <li key={slug} className="border-t-2 border-accent-tertiary py-5">
          <h3 className={cn('m-0 font-bold', className)}>
            <a href={`/${slug}/`} className="text-content-primary decoration-accent-tertiary decoration-2 underline-offset-4 hover:underline">{title}</a>
          </h3>
        </li>
      ))}
    </ul>
  );
}
