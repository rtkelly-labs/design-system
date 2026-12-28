import { Button, cn, MobileNav, SiteHeader, SiteNav, SiteNavItem } from '@rtkelly-labs/design-system';
import { RingMark, Rings } from './Rings';
import { spoken, TALKS } from './talks';

const WIDTH = 'px-4 sm:px-8 lg:px-14';
const NAV = (
  <>
    <SiteNavItem href="#talks">Talks</SiteNavItem>
    <SiteNavItem href="#tickets">Tickets</SiteNavItem>
  </>
);

const FACTS = [
  ['Doors', '8am'],
  ['Meals', 'Lunch and dinner'],
  ['Access', 'Step-free, hearing loop'],
] as const;

/** An event led by one large picture: a wheel of nine rings with two hands cut out of it, too big for the page. */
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
        <div className="relative overflow-hidden border-b-2 border-edge-strong lg:h-[clamp(34rem,calc(100svh-6rem),58rem)]">
          <div className="relative z-10 w-fit px-4 pt-10 sm:px-8 lg:px-14 lg:pt-[clamp(2.5rem,7svh,5rem)]">
            <h1 className="m-0 font-display text-[clamp(3rem,6.6vw,8.5rem)] leading-[0.92] font-bold tracking-[-0.02em]">Nine talks,<br />one day</h1>
            <p className="mt-6 mb-0 text-xl leading-snug">14 May 2027, Corn Exchange</p>
            <div className="mt-6"><Button href="#tickets" variant="primary" weight="strong" size="lg">Get a ticket</Button></div>
          </div>
          <Rings className="mt-8 -mb-[36vw] w-[125vw] lg:absolute lg:top-[52%] lg:left-[76%] lg:mt-0 lg:mb-0 lg:w-[clamp(min(calc(112svh-7rem),72vw),59vw,80rem)] lg:-translate-1/2" />
        </div>

        <section id="talks" aria-label="Talks">
          <ol className={cn(WIDTH, 'm-0 grid list-none gap-x-10 py-6 sm:grid-cols-2 lg:grid-cols-3 lg:py-14')}>
            {TALKS.map(({ hour, title, speaker }, ring) => (
              <li key={hour} className="py-6 lg:py-8">
                <RingMark ring={ring} className="w-20 lg:w-24" />
                <p className="mt-4 mb-0 font-bold">{spoken(hour)}</p>
                <h2 className="m-0 font-display text-2xl leading-tight font-bold xl:text-3xl">{title}</h2>
                <p className="mt-1 mb-0 text-content-secondary">{speaker}</p>
              </li>
            ))}
          </ol>
        </section>

        <section id="tickets" aria-labelledby="tickets-title" className="bg-accent-primary text-content-inverse">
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
