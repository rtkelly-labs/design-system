import { Button, cn, MobileNav, SiteHeader, SiteNav, SiteNavItem } from '@rtkelly-labs/design-system';
import { Title } from '../Title';
import { Spiral } from './Spiral';

/** The three ways in, each in the colour of one arm. */
const WAYS = [
  { title: 'Docs', href: '/docs-home/#docs', look: 'bg-accent-primary text-content-inverse' },
  { title: 'Components', href: '/docs-home/#components', look: 'bg-accent-secondary sketch:bg-accent-secondary/55 midnight:text-content-inverse sketch:text-content-primary' },
  { title: 'Examples', href: '/docs-home/#examples', look: 'bg-accent-tertiary sketch:bg-accent-tertiary/25 midnight:text-content-inverse sketch:text-content-primary' },
] as const;
const NAV = WAYS.map(({ title, href }) => <SiteNavItem key={title} href={href}>{title}</SiteNavItem>);

/** A front page that is one picture: the three accents wound into a spiral, too big for the page. */
export default function SpiralPage({ title }: { title?: string }) {
  return (
    <div className="overflow-x-clip bg-surface-base text-content-primary">
      <SiteHeader
        brand="Design System"
        brandHref="/spiral/"
        nav={<SiteNav label="Primary">{NAV}</SiteNav>}
        mobileNav={<MobileNav label="Primary">{NAV}</MobileNav>}
        className="border-b-2 bg-surface-base [&>[data-slot=site-header-bar]]:max-w-none sm:[&>[data-slot=site-header-bar]]:px-8 lg:[&>[data-slot=site-header-bar]]:px-14"
      />
      <main id="main-content">
        <div className="relative overflow-hidden lg:flex lg:min-h-[clamp(34rem,min(calc(100svh-6rem),55vw),62rem)]">
          <div className="pointer-events-none relative z-10 flex flex-col items-start gap-8 px-4 pt-10 sm:px-8 lg:grow lg:justify-between lg:px-14 lg:py-12">
            <Title className="w-full [--tall:64vw] lg:w-[min(36vw,56rem)] lg:[--tall:max(12rem,min(31vw,100svh-20rem))]">{title}</Title>
            <div className="pointer-events-auto">
              <p className="mt-0 mb-5 text-xl leading-snug text-balance lg:max-xl:max-w-60">React components for slate and for paper</p>
              <Button href="/docs-home/#docs" variant="primary" weight="strong" size="lg">Get started</Button>
            </div>
          </div>
          <Spiral className="mt-[14vw] -mb-[36vw] w-[125vw] lg:absolute lg:top-[58%] lg:left-[80.5%] lg:mt-0 lg:mb-0 lg:w-[min(76vw,112rem)] lg:-translate-1/2" />
        </div>
        <nav aria-label="Ways in" className="grid border-t-2 border-edge-strong sm:grid-cols-3">
          {WAYS.map(({ title, href, look }) => (
            <a
              key={title}
              href={href}
              className={cn('px-4 py-8 font-display text-3xl font-bold no-underline underline-offset-4 hover:underline focus-visible:-outline-offset-4 sm:px-8 lg:px-14 lg:py-12 lg:text-4xl xl:text-5xl not-first:border-edge-strong max-sm:not-first:border-t-2 sm:not-first:border-l-2', look)}
            >
              {title}
            </a>
          ))}
        </nav>
      </main>
    </div>
  );
}
