import type { ReactNode } from 'react';
import { Button, cn, CodeBlock, MobileNav, SiteHeader, SiteNav, SiteNavItem } from '@rtkelly-labs/design-system';
import { SAMPLES } from '@/samples/registry';
import { Title } from '../Title';
import { Cube, CubeMark, SIDES } from './Cube';
import { Parts } from './Parts';
import { WORKS } from './Works';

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
export default function ThreeSidesPage({ title }: { title?: string }) {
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
        <div className="relative overflow-hidden lg:flex lg:min-h-[clamp(34rem,min(calc(100svh-5.75rem),55vw),64rem)]">
          <div className="pointer-events-none relative z-10 flex flex-col items-start gap-8 px-4 pt-10 sm:px-8 lg:grow lg:justify-between lg:px-14 lg:py-12">
            <Title className="w-full [--tall:64vw] lg:w-[33vw] lg:[--tall:max(12rem,min(31vw,100svh-20rem))]">{title}</Title>
            <div className="pointer-events-auto">
              <p className="mt-0 mb-5 text-xl leading-snug text-balance lg:max-xl:max-w-60">React components for slate and for paper</p>
              <Button href="#docs" variant="primary" weight="strong" size="lg">Get started</Button>
            </div>
          </div>
          <Cube className="mt-[6vw] ml-4 h-[128vw] [--vw:680px] sm:ml-8 lg:absolute lg:top-0 lg:left-[39.5vw] lg:mt-[-12.5vw] lg:ml-0 lg:h-auto lg:[--vw:1290px]">
            {WORKS}
          </Cube>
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

        <Side side={1} title="Components">
          <Parts />
        </Side>

        <Side side={2} title="Examples">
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
