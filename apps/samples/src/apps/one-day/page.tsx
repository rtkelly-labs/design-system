import { Button, cn, MobileNav, SiteHeader, SiteNav, SiteNavItem } from '@rtkelly-labs/design-system';
import { Opening } from './Opening';
import { RingMark } from './Rings';
import { clock, STRANDS, TALKS } from './talks';

const WIDTH = 'max-w-[96rem] px-4 sm:px-8 lg:px-14';
const NAV = (
  <>
    <SiteNavItem href="#talks">Talks</SiteNavItem>
    <SiteNavItem href="#place">Getting there</SiteNavItem>
    <SiteNavItem href="#tickets">Tickets</SiteNavItem>
  </>
);

const PLACE = [
  ['Where', 'The Corn Exchange, ten minutes on foot from the station'],
  ['Doors', 'From 8:00, with coffee and somewhere to leave a coat'],
  ['Getting in', 'Level from the street, with a lift to the balcony and a hearing loop in the hall'],
  ['Food', 'Lunch and dinner are in the price. Tell us what you do not eat when you book'],
] as const;

/** An event whose picture is its programme: nine rings for nine talks, each open at its own hour. */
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
        <Opening />

        <section id="talks" aria-labelledby="talks-title" className="border-t-2 border-edge-strong bg-surface-base">
          <div className={cn(WIDTH, 'py-14 lg:py-20')}>
            <div className="grid gap-x-14 gap-y-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:items-end">
              <h2 id="talks-title" className="m-0 font-display text-4xl leading-none font-bold tracking-tight sm:text-6xl">The day</h2>
              <ul className="m-0 grid list-none gap-4 p-0 sm:grid-cols-3">
                {STRANDS.map(({ name, lede, dot }) => (
                  <li key={name} className="grid grid-cols-[auto_1fr] gap-x-3">
                    <span aria-hidden="true" className={cn('mt-1 size-5', dot)} />
                    <span><b className="block text-lg">{name}</b><span className="text-content-secondary">{lede}</span></span>
                  </li>
                ))}
              </ul>
            </div>
            <ol className="m-0 mt-12 list-none border-t-2 border-edge-strong p-0">
              {TALKS.map(({ hour, strand, title, speaker, about }, ring) => (
                <li
                  key={hour}
                  id={`talk-${hour}`}
                  className="grid scroll-mt-4 grid-cols-[4rem_minmax(0,1fr)] items-center gap-x-5 border-b border-edge-default py-5 target:bg-surface-raised sm:grid-cols-[5rem_6rem_minmax(0,1fr)] lg:grid-cols-[5rem_7rem_minmax(0,1.2fr)_minmax(0,1fr)] lg:gap-x-8"
                >
                  <RingMark ring={ring} className="size-16 max-sm:row-span-2 sm:size-20" />
                  <p className="m-0 font-display text-2xl font-bold tabular-nums sm:text-3xl">{clock(hour)}</p>
                  <div>
                    <h3 className="m-0 font-display text-2xl leading-tight font-bold sm:text-3xl">{title}</h3>
                    <p className="mt-1 mb-0 text-content-secondary">{speaker}, {STRANDS[strand].name}</p>
                  </div>
                  <p className="m-0 text-content-secondary max-lg:col-start-2 max-lg:mt-1 sm:max-lg:col-start-3">{about}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section id="place" aria-labelledby="place-title" className="border-t-2 border-edge-strong">
          <div className={cn(WIDTH, 'grid gap-x-14 gap-y-8 py-14 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:py-20')}>
            <h2 id="place-title" className="m-0 font-display text-4xl leading-none font-bold tracking-tight sm:text-6xl">Getting there</h2>
            <dl className="m-0 grid gap-x-10 gap-y-8 sm:grid-cols-2">
              {PLACE.map(([term, words]) => (
                <div key={term} className="border-t-2 border-edge-strong pt-3">
                  <dt className="text-xl font-bold">{term}</dt>
                  <dd className="m-0 mt-1 max-w-[36ch] text-lg text-content-secondary">{words}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <section id="tickets" aria-labelledby="tickets-title" className="bg-accent-primary text-content-inverse">
          <div className={cn(WIDTH, 'grid items-end gap-x-14 gap-y-8 py-14 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] lg:py-20')}>
            <div>
              <h2 id="tickets-title" className="m-0 font-display text-5xl leading-[0.92] font-bold tracking-tight sm:text-8xl">One ticket, £180</h2>
              <p className="mt-5 mb-0 max-w-[44ch] text-xl leading-snug">All nine talks, both meals and a seat. Send it back up to a week before and you get all of it back.</p>
            </div>
            <div className="lg:justify-self-end"><Button href="#tickets" variant="inverse" size="lg">Buy a ticket</Button></div>
          </div>
        </section>
      </main>
    </div>
  );
}
