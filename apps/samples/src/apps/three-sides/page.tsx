import type { ReactNode } from 'react';
import { cn, CodeBlock, MobileNav, SiteHeader, SiteNav, SiteNavItem } from '@rtkelly-labs/design-system';
import { SAMPLES } from '@/samples/registry';
import { Cube, CubeMark, SIDES } from './Cube';
import { Parts } from './Parts';

const WIDTH = 'max-w-[96rem] px-4 sm:px-8 lg:px-14';
const NAV = SIDES.map(({ id, title }) => <SiteNavItem key={id} href={`#${id}`}>{title}</SiteNavItem>);

const STEPS = [
  { title: 'Add the package', lede: 'It needs React 18 or 19, and Tailwind 4.', file: 'Terminal', language: 'bash', code: 'pnpm add @rtkelly-labs/design-system' },
  { title: 'Import the stylesheet', lede: 'Once, where your own styles begin.', file: 'app/globals.css', language: 'css', code: '@import "@rtkelly-labs/design-system/styles.css";' },
  { title: 'Use a part', lede: 'It takes its colours from the theme around it.', file: 'app/page.tsx', language: 'tsx', code: '<Button variant="primary">Save changes</Button>' },
] as const;

const WHOLE = ['inbox', 'kanban', 'calendar', 'editor', 'observability', 'one-day'];

/** One side of the cube, opened out: the face it came from, then what is behind it. */
function Side({ side, title, lede, children }: { side: number; title: string; lede: string; children: ReactNode }) {
  const { id, rule } = SIDES[side]!;
  return (
    <section id={id} aria-labelledby={`${id}-title`} className={cn('border-t-8', rule)}>
      <div className={cn(WIDTH, 'py-14 lg:py-20')}>
        <div className="mb-10 flex items-center gap-5 lg:mb-14 lg:gap-8">
          <CubeMark side={side} className="w-16 shrink-0 sm:w-24" />
          <div>
            <h2 id={`${id}-title`} className="m-0 font-display text-4xl leading-none font-bold tracking-tight sm:text-6xl">{title}</h2>
            <p className="mt-2 mb-0 max-w-[48ch] text-lg text-content-secondary">{lede}</p>
          </div>
        </div>
        {children}
      </div>
    </section>
  );
}

/** A front page with exactly three ways in, and one object that holds all of them. */
export default function ThreeSidesPage() {
  return (
    <div className="overflow-x-clip bg-surface-base text-content-primary">
      <SiteHeader
        brand="Design System"
        brandHref="/three-sides/"
        nav={<SiteNav label="Primary">{NAV}</SiteNav>}
        mobileNav={<MobileNav label="Primary">{NAV}</MobileNav>}
        className="border-b-2 bg-surface-base [&>[data-slot=site-header-bar]]:max-w-none sm:[&>[data-slot=site-header-bar]]:px-8 lg:[&>[data-slot=site-header-bar]]:px-14"
      />
      <main id="main-content">
        <div className={cn('grid items-center gap-10 px-4 py-10 sm:px-8 lg:px-14 [--edge:min(46vw,16rem)] lg:min-h-[clamp(36rem,calc(100svh-8rem),54rem)] lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:[--edge:clamp(14rem,min(25vw,38svh),27rem)]')}>
          <div>
            <h1 className="m-0 font-display text-[clamp(3.5rem,9.6vw,10rem)] leading-[0.92] font-bold tracking-[-0.02em] uppercase">Design System</h1>
            <p className="mt-6 mb-0 max-w-[24em] text-xl leading-snug">React components for slate and for paper. Pick a side.</p>
          </div>
          <Cube className="justify-self-center" />
        </div>

        <Side side={0} title="Docs" lede="Three steps, and the first page is up.">
          <ol className="m-0 grid list-none gap-x-10 gap-y-12 p-0 lg:grid-cols-3">
            {STEPS.map(({ title, lede, file, language, code }) => (
              <li key={title} className="min-w-0 border-t-2 border-accent-primary pt-3">
                <h3 className="m-0 text-xl font-bold">{title}</h3>
                <p className="mt-1 mb-0 text-content-secondary">{lede}</p>
                <CodeBlock language={language} title={file}><code>{code}</code></CodeBlock>
              </li>
            ))}
          </ol>
        </Side>

        <Side side={1} title="Parts" lede="These six are the real ones. Press them.">
          <Parts />
        </Side>

        <Side side={2} title="Pages" lede="Built from the same parts, with the source there to copy.">
          <ul className="m-0 grid list-none gap-x-10 p-0 sm:grid-cols-2 lg:grid-cols-3">
            {SAMPLES.filter(({ slug }) => WHOLE.includes(slug)).map(({ slug, title, lede }) => (
              <li key={slug} className="border-t-2 border-accent-tertiary pt-3 pb-9">
                <h3 className="m-0 text-xl font-bold">
                  <a href={`/${slug}/`} className="text-content-primary decoration-accent-tertiary decoration-2 underline-offset-4 hover:underline">{title}</a>
                </h3>
                <p className="mt-2 mb-0 leading-relaxed text-content-secondary">{lede}</p>
              </li>
            ))}
          </ul>
        </Side>
      </main>
    </div>
  );
}
