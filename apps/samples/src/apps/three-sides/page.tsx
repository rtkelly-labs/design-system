import type { ReactNode } from 'react';
import { Button, cn, CodeBlock, MobileNav, SiteHeader, SiteNav, SiteNavItem } from '@rtkelly-labs/design-system';
import { SAMPLES } from '@/samples/registry';
import { Cube, CubeMark, SIDES } from './Cube';
import { Parts } from './Parts';

const WIDTH = 'max-w-[96rem] px-4 sm:px-8 lg:px-14';
const NAV = SIDES.map(({ id, title }) => <SiteNavItem key={id} href={`#${id}`}>{title}</SiteNavItem>);

const STEPS = [
  { title: 'Install', file: 'Terminal', language: 'bash', code: 'pnpm add @rtkelly-labs/design-system' },
  { title: 'Import', file: 'app/globals.css', language: 'css', code: '@import "@rtkelly-labs/design-system/styles.css";' },
  { title: 'Use', file: 'app/page.tsx', language: 'tsx', code: '<Button variant="primary">Save changes</Button>' },
] as const;

const WHOLE = ['inbox', 'kanban', 'calendar', 'editor', 'observability', 'spiral'];

/** One side of the cube, opened out: the face it came from, then what is behind it. */
function Side({ side, title, children }: { side: number; title: string; children: ReactNode }) {
  const { id, rule } = SIDES[side]!;
  return (
    <section id={id} aria-labelledby={`${id}-title`} className={cn('border-t-8', rule)}>
      <div className={cn(WIDTH, 'py-14 lg:py-20')}>
        <div className="mb-10 flex items-center gap-5 lg:mb-14 lg:gap-8">
          <CubeMark side={side} className="w-16 shrink-0 sm:w-24" />
          <h2 id={`${id}-title`} className="m-0 font-display text-4xl leading-none font-bold tracking-tight sm:text-6xl">{title}</h2>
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
            <p className="mt-6 mb-0 max-w-[24em] text-xl leading-snug">React components for slate and for paper</p>
            <Button href="#docs" variant="primary" weight="strong" size="lg" className="mt-6">Get started</Button>
          </div>
          <Cube className="justify-self-center" />
        </div>

        <Side side={0} title="Docs">
          <ol className="m-0 grid list-none gap-x-10 gap-y-12 p-0 lg:grid-cols-3">
            {STEPS.map(({ title, file, language, code }) => (
              <li key={title} className="min-w-0 border-t-2 border-accent-primary pt-3">
                <h3 className="m-0 text-xl font-bold">{title}</h3>
                <CodeBlock language={language} title={file}><code>{code}</code></CodeBlock>
              </li>
            ))}
          </ol>
        </Side>

        <Side side={1} title="Parts">
          <Parts />
        </Side>

        <Side side={2} title="Pages">
          <ul className="m-0 grid list-none gap-x-10 p-0 sm:grid-cols-2 lg:grid-cols-3">
            {SAMPLES.filter(({ slug }) => WHOLE.includes(slug)).map(({ slug, title }) => (
              <li key={slug} className="border-t-2 border-accent-tertiary py-5">
                <h3 className="m-0 font-display text-2xl leading-tight font-bold sm:text-3xl">
                  <a href={`/${slug}/`} className="text-content-primary decoration-accent-tertiary decoration-2 underline-offset-4 hover:underline">{title}</a>
                </h3>
              </li>
            ))}
          </ul>
        </Side>
      </main>
    </div>
  );
}
