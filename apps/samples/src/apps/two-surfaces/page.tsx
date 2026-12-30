import type { ReactNode } from 'react';
import {
  auditContrast,
  Badge,
  Button,
  CodeBlock,
  contrastRatio,
  Input,
  LEVELS,
  MobileNav,
  Progress,
  SiteHeader,
  SiteNav,
  SiteNavItem,
  THEME_LEVELS,
} from '@rtkelly-labs/design-system';
import type { ThemeLevel } from '@rtkelly-labs/design-system';
import { SAMPLES } from '@/samples/registry';
import { Title } from '../Title';
import { Surfaces } from './Surfaces';

const DOCS = '/docs-home/';
const WIDTH = 'max-w-[96rem] px-4 sm:px-8 lg:px-14';
const SURFACE: Record<ThemeLevel, string> = { slate: 'Slate', sketch: 'Paper' };

const NAV = (
  <>
    <SiteNavItem href={DOCS}>Docs</SiteNavItem>
    <SiteNavItem href={`${DOCS}#components`}>Components</SiteNavItem>
    <SiteNavItem href={`${DOCS}#examples`}>Examples</SiteNavItem>
  </>
);

/** The button on paper rings when its twin on slate has the focus, which may be under the paper. */
const TWIN = 'outline-offset-3 outline-accent-primary group-has-[[data-words]_a:focus-visible]/surfaces:outline-3';

/** The words of the first screen, set once on each surface. */
function Opening({ copy, title }: { copy: boolean; title?: string }) {
  const tabIndex = copy ? -1 : undefined;
  return (
    <>
      <Title as={copy ? 'p' : 'h1'} clear className="[--tall:44vw] sm:w-[52vw] sm:[--tall:30vw] lg:w-[min(34vw,48rem)] lg:[--tall:min(18vw,24rem)]">{title}</Title>
      <p className="mt-5 mb-0 max-w-[26em] text-lg leading-snug sm:text-xl">
        <span data-clear="">React components for slate and for paper</span>
      </p>
      <div className="mt-6">
        <Button data-clear="" href="#install" variant="primary" weight="strong" size="lg" tabIndex={tabIndex} className={copy ? TWIN : undefined}>Get started</Button>
      </div>
    </>
  );
}

function Heading({ id, title, children }: { id: string; title: string; children?: ReactNode }) {
  return (
    <div>
      <h2 id={id} className="m-0 max-w-[16em] font-display text-3xl leading-[1.05] font-bold tracking-tight text-balance sm:text-5xl">{title}</h2>
      {children && <p className="mt-4 mb-0 max-w-[56ch] text-lg leading-relaxed text-content-secondary">{children}</p>}
    </div>
  );
}

/** Each area of the page is on the other surface from the one above it, whatever Level the reader is on. */
const PAPER = { 'data-theme': 'sketch' } as const;
const SLATE = { 'data-theme': 'slate' } as const;
const AREA = 'bg-surface-base text-content-primary';

/** One small screen, written once and rendered on each surface. */
function Release() {
  return (
    <div className="mx-auto grid w-full max-w-md gap-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h3 className="m-0 font-display text-2xl font-bold">billing-api</h3>
          <p className="mt-1 mb-0 text-content-secondary">Retry invoices on a conflict</p>
        </div>
        <Badge accent="success">Passed</Badge>
      </div>
      <Progress label="Rolling out" value={64} showValue />
      <Input label="Release note" defaultValue="Retries instead of dropping them" />
      <div className="flex flex-wrap gap-3">
        <Button variant="primary" weight="strong">Promote</Button>
        <Button variant="danger">Roll back</Button>
      </div>
    </div>
  );
}

const JOBS = [
  { role: 'accent.primary', job: 'The one thing to press', fill: 'bg-accent-primary', of: (l: ThemeLevel) => LEVELS[l].accent.primary },
  { role: 'accent.secondary', job: 'A second voice beside it', fill: 'bg-accent-secondary', of: (l: ThemeLevel) => LEVELS[l].accent.secondary },
  { role: 'accent.tertiary', job: 'A third, for a third place', fill: 'bg-accent-tertiary', of: (l: ThemeLevel) => LEVELS[l].accent.tertiary },
  { role: 'intent.success', job: 'It worked', fill: 'bg-intent-success', of: (l: ThemeLevel) => LEVELS[l].intent.success },
  { role: 'intent.warning', job: 'It needs a look', fill: 'bg-intent-warning', of: (l: ThemeLevel) => LEVELS[l].intent.warning },
  { role: 'intent.danger', job: 'It failed', fill: 'bg-intent-danger', of: (l: ThemeLevel) => LEVELS[l].intent.danger },
];

/** What a component asks for, what for, and what each surface answers with. */
function Jobs() {
  return (
    <ul className="m-0 mt-12 list-none border-t-2 border-edge-strong p-0">
      {JOBS.map(({ role, job, fill, of }) => (
        <li key={role} className="grid border-b border-edge-default lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
          <div className="py-5 pr-6">
            <p className="m-0 text-xl font-bold">{job}</p>
            <code className="text-content-secondary">{role}</code>
          </div>
          <div className="grid grid-cols-2">
            {THEME_LEVELS.map((level) => (
              <div key={level} data-theme={level} className="flex items-stretch bg-surface-base text-content-primary">
                <span aria-hidden="true" className={`min-h-16 flex-1 ${fill}`} />
                <span className="self-center px-3 text-right text-sm tabular-nums sm:px-5 sm:text-base">
                  <span className="block text-xs text-content-secondary sm:text-sm">{SURFACE[level]}</span>
                  {contrastRatio(of(level), LEVELS[level].surface.base).toFixed(1)}:1
                </span>
              </div>
            ))}
          </div>
        </li>
      ))}
    </ul>
  );
}

const WHOLE = ['inbox', 'editor', 'calendar', 'observability', 'pull-request', 'kanban'].map((slug) => SAMPLES.find((s) => s.slug === slug)!);

/**
 * The design system's own front page. It opens on the idea the system is named for, its two
 * surfaces, and the reader moves the line between them.
 */
export default function TwoSurfacesPage({ title }: { title?: string }) {
  return (
    <div className="bg-surface-base text-content-primary">
      <SiteHeader
        brand="Design System"
        brandHref="#main-content"
        nav={<SiteNav label="Primary">{NAV}</SiteNav>}
        mobileNav={<MobileNav label="Primary">{NAV}</MobileNav>}
        className="border-b-2 bg-surface-base [&>[data-slot=site-header-bar]]:max-w-none sm:[&>[data-slot=site-header-bar]]:px-8 lg:[&>[data-slot=site-header-bar]]:px-14"
      />
      <main id="main-content">
        <Surfaces>{(copy) => <Opening copy={copy} title={title} />}</Surfaces>

        <section aria-labelledby="twice" {...PAPER} className={AREA}>
          <div className={`${WIDTH} py-14 lg:py-20`}>
            <Heading id="twice" title="Written once, drawn twice" />
          </div>
          {/* The other way round from the first screen, so each surface stands under the other. */}
          <div className="grid border-t-2 border-edge-strong md:grid-cols-2">
            {[...THEME_LEVELS].reverse().map((level) => (
              <div key={level} data-theme={level} className="bg-surface-base px-4 py-14 text-content-primary sm:px-8 lg:py-20">
                <Release />
              </div>
            ))}
          </div>
        </section>

        <section aria-labelledby="jobs" {...SLATE} className={`border-t-2 border-edge-strong ${AREA}`}>
          <div className={`${WIDTH} py-16 lg:py-24`}>
            <Heading id="jobs" title="Ask for a job, not a colour">
              Contrast is measured on every build, for all {auditContrast(LEVELS).length} pairs.
            </Heading>
            <Jobs />
          </div>
        </section>

        <section aria-labelledby="whole" {...PAPER} className={AREA}>
          <div className={`${WIDTH} py-16 lg:py-24`}>
            <Heading id="whole" title="Start from a whole page" />
            <ul className="m-0 mt-12 grid list-none gap-x-14 p-0 md:grid-cols-2">
              {WHOLE.map(({ slug, title }) => (
                <li key={slug} className="border-t border-edge-default py-6">
                  <h3 className="m-0 text-2xl font-bold">
                    <a href={`/${slug}/`} className="text-content-primary underline decoration-accent-primary decoration-2 underline-offset-4 hover:text-accent-primary">{title}</a>
                  </h3>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section id="install" aria-labelledby="install-title" {...SLATE} className={`scroll-mt-4 ${AREA}`}>
          <div className={`${WIDTH} grid grid-cols-[minmax(0,1fr)] items-start gap-x-16 gap-y-10 py-16 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:py-24`}>
            <div>
              <Heading id="install-title" title="One package, one stylesheet">
                For React 18 or 19, with Tailwind 4.
              </Heading>
              <div className="mt-8"><Button href={DOCS} variant="primary" weight="strong" size="lg">Read the docs</Button></div>
            </div>
            <div>
              <CodeBlock language="bash" title="Terminal"><code>pnpm add @rtkelly-labs/design-system</code></CodeBlock>
              <CodeBlock language="css" title="app/globals.css"><code>{'@import "@rtkelly-labs/design-system/styles.css";'}</code></CodeBlock>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
