import { Button, cn, MobileNav, SiteHeader, SiteNav, SiteNavItem } from '@rtkelly-labs/design-system';
import { Day } from './Day';
import { talkId, TALKS } from './talks';

const WIDTH = 'px-4 sm:px-8 lg:px-14';
const NAV = (
  <>
    <SiteNavItem href={`#${talkId(TALKS[0]!.hour)}`}>Talks</SiteNavItem>
    <SiteNavItem href="#tickets">Tickets</SiteNavItem>
  </>
);

const FACTS = [
  ['Doors', '8am'],
  ['Meals', 'Lunch and dinner'],
  ['Access', 'Step-free, hearing loop'],
] as const;

/** An event whose picture is its programme: a clock that keeps the page's time. */
export default function OneDayPage() {
  return (
    <div className="overflow-x-clip bg-surface-base text-content-primary">
      <SiteHeader
        brand="Full Circle"
        brandHref="/one-day/"
        nav={<SiteNav label="Primary">{NAV}</SiteNav>}
        mobileNav={<MobileNav label="Primary">{NAV}</MobileNav>}
        className="border-b-2 bg-surface-base [&>[data-slot=site-header-bar]]:max-w-none sm:[&>[data-slot=site-header-bar]]:px-8 lg:[&>[data-slot=site-header-bar]]:px-14"
      />
      <main id="main-content">
        <Day />

        <section id="tickets" aria-labelledby="tickets-title" className="relative z-10 bg-accent-primary text-content-inverse">
          <div className={cn(WIDTH, 'grid items-end gap-x-14 gap-y-10 py-14 lg:grid-cols-[minmax(0,1fr)_auto] lg:py-20')}>
            <h2 id="tickets-title" className="m-0 font-display text-5xl leading-[0.92] font-bold tracking-tight sm:text-8xl">One ticket, £180</h2>
            <div><Button href="#tickets" variant="inverse" size="lg">Buy a ticket</Button></div>
            <dl className="m-0 flex flex-wrap gap-x-14 gap-y-5 text-xl lg:col-span-2">
              {FACTS.map(([term, words]) => <div key={term}><dt className="font-bold">{term}</dt><dd className="m-0">{words}</dd></div>)}
            </dl>
          </div>
        </section>
      </main>
    </div>
  );
}
