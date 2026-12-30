import '@fontsource/big-shoulders-display/latin-900.css';
import type { CSSProperties, ReactNode } from 'react';
import {
  Button,
  cn,
  DeltaValue,
  MobileNav,
  SiteHeader,
  SiteNav,
  SiteNavItem,
  StatusMark,
  Terminal,
} from '@rtkelly-labs/design-system';
import { AFTER, BEFORE, FILES, GROWTH, MEASUREMENTS, PERCENT, grown } from './pull-request';

const WIDTH = 'mx-auto w-full max-w-6xl px-4 md:px-6';

/**
 * The statement face: Big Shoulders at its heaviest, for one line to a page and nothing else.
 *
 * Barlow is drawn with softened corners and ships no cut above bold. Neither shows in a heading,
 * and both do at this size. Big Shoulders has the same flat-topped 3 with square corners, and is
 * narrow, so a phone can draw it larger.
 */
const STATEMENT = "[font-family:'Big_Shoulders_Display',var(--font-display)] font-black tabular-nums";

/** Thousands with a comma. Not `toLocaleString`, so the server and the browser cannot differ. */
const grouped = (value: number) => String(value).replace(/\B(?=(\d{3})+$)/g, ',');

const NAV = (
  <>
    <SiteNavItem href="#what-grew">What grew</SiteNavItem>
    <SiteNavItem href="#quiet">When it is quiet</SiteNavItem>
    <SiteNavItem href="#start">Get started</SiteNavItem>
  </>
);

function Measurements() {
  return (
    <dl className="m-0 border-t-2 border-edge-strong">
      {MEASUREMENTS.map(({ name, ...value }) => (
        <div key={name} className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 border-b border-edge-default py-3">
          <dt className="font-bold">{name}</dt>
          <dd className="m-0"><DeltaValue {...value} className="text-base" /></dd>
        </div>
      ))}
    </dl>
  );
}

/**
 * How much of the new download was there before. The first screen is drawn to it: what was added is the
 * part of the screen past this line.
 */
const SHARE = BEFORE / AFTER;

const OUTCOME = <StatusMark vocabulary="outcome" status="needs-review" label="Worth reviewing" />;

/** From the page's left margin to the line, which is `ROOM` for words. The number is sized by it. */
const ROOM = '[--room:calc(100cqw*var(--share)-max(0rem,(100cqw-72rem)/2)-1rem)] md:[--room:calc(100cqw*var(--share)-max(0rem,(100cqw-72rem)/2)-1.5rem)]';

/**
 * Sized so that the line crosses its last character on any screen. On a short window it is smaller, to
 * leave room for the words, and never so small that it stops before the line.
 */
function Statement({ className }: { className?: string }) {
  return (
    <span className={cn(STATEMENT, '-ml-[0.04em] block text-[clamp(var(--room)*0.555,125svh-36rem,var(--room)*0.623)] leading-[0.8] tracking-[-0.015em] whitespace-nowrap', className)}>
      +{PERCENT}%
    </span>
  );
}

const PICTURE = `${WIDTH} pt-8 pb-8 lg:pb-0`;
const STATEMENT_SPACE = 'mt-8';
const SIZE = 'absolute top-8 text-sm leading-6 font-bold whitespace-nowrap tabular-nums';

/**
 * The verdict is the page's title, and the screen it stands on is the picture: the whole width is the
 * new download, and what the pull request added to it is filled in. On a phone the picture ends under
 * the number, so nothing to read has to cross it.
 */
function Verdict() {
  return (
    <header className={cn('@container relative', ROOM)} style={{ '--share': SHARE } as CSSProperties}>
      <span className={cn(SIZE, 'right-[calc(100%*(1-var(--share)))] pr-3 max-[22rem]:hidden')}>{grouped(BEFORE)} kB<span className="max-sm:hidden"> before</span></span>
      <div className={PICTURE}>{OUTCOME}</div>
      <div className={cn(WIDTH, 'max-lg:-mt-8 lg:pb-16')}>
        <h1 className={cn(STATEMENT_SPACE, 'mb-0')}>
          <Statement className="text-intent-danger" />
          <span className="mt-16 block font-display text-3xl leading-tight font-bold text-balance sm:text-[2rem] lg:mt-8 lg:max-w-[calc(var(--room)-2.5rem)]">
            Your download is {PERCENT}% bigger. Every test passed.
          </span>
        </h1>
        <div className="mt-6 grid items-start gap-x-10 gap-y-10 pb-20 lg:max-w-[calc(var(--room)-2.5rem)] lg:pb-0 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <div>
            <p className="m-0 max-w-[46ch] text-lg leading-relaxed text-content-secondary">
              Tests tell you whether a change works. Diffra tells you what else it did, by comparing a pull request with the
              commit it branched from.
            </p>
            <div className="mt-6"><Button href="#start" variant="primary" weight="strong" size="lg">Get started</Button></div>
          </div>
          <Measurements />
        </div>
      </div>
      {/* What was added. It holds a second copy of the number in the same place, so the first turns over as it crosses. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 bg-intent-danger text-surface-base [clip-path:inset(0_0_0_calc(100%*var(--share)))] lg:bottom-0"
      >
        <span className={cn(SIZE, 'left-[calc(100%*var(--share))] pl-3')}>+{GROWTH} kB</span>
        <div className={PICTURE}>
          <div className="invisible">{OUTCOME}</div>
          <div className={STATEMENT_SPACE}><Statement /></div>
        </div>
      </div>
    </header>
  );
}

function Section({ id, title, lede, children }: { id: string; title: string; lede: ReactNode; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-4 border-t-2 border-edge-strong">
      <div className={`${WIDTH} grid gap-x-16 gap-y-8 py-16 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:py-24`}>
        <div>
          <h2 id={`${id}-title`} className="m-0 font-display text-2xl leading-tight font-bold text-balance sm:text-3xl">{title}</h2>
          <div className="mt-4 max-w-[46ch] leading-relaxed text-content-secondary">{lede}</div>
        </div>
        <div className="min-w-0">{children}</div>
      </div>
    </section>
  );
}

/** Each file's share of the growth, on one scale: filled on `slate`, hatched in pen on `sketch`. A file that did not grow has no bar. */
function Growth() {
  return (
    <ul className="m-0 grid list-none gap-6 p-0">
      {FILES.map((file) => (
        <li key={file.path}>
          <div className="flex flex-wrap items-baseline justify-between gap-x-6">
            <span className="font-mono text-sm">{file.path}</span>
            <DeltaValue before={file.before} after={file.after} unit="kB" direction="lower-is-better" />
          </div>
          <div aria-hidden="true" className="mt-2 h-4 border border-edge-default">
            {grown(file) > 0 && <div className="h-full border-r border-intent-danger text-intent-danger slate:bg-current sketch:bg-[repeating-linear-gradient(135deg,currentColor_0_2px,transparent_2px_6px)]" style={{ width: `${(grown(file) / GROWTH) * 100}%` }} />}
          </div>
        </li>
      ))}
    </ul>
  );
}

const LEVELS = [
  { level: 'Needs action', says: 'A rule you wrote has failed.', leaves: 'A comment' },
  { level: 'Worth reviewing', says: 'A rule you wrote has raised a warning.', leaves: 'A comment' },
  { level: 'Quiet', says: 'No rule you wrote objected.', leaves: 'No comment' },
];

function Levels() {
  return (
    <dl className="m-0 border-t-2 border-edge-strong">
      {LEVELS.map(({ level, says, leaves }) => (
        <div key={level} className="grid gap-x-6 gap-y-1 border-b border-edge-default py-5 sm:grid-cols-[9rem_minmax(0,1fr)_7rem] sm:items-baseline">
          <dt className="text-lg font-bold">{level}</dt>
          <dd className="m-0 text-content-secondary">{says}</dd>
          <dd className="m-0 font-bold sm:text-right">{leaves}</dd>
        </div>
      ))}
    </dl>
  );
}

const RUNS = [
  { id: 'size', command: "diffra record --name download --from 'dist/**'", exitCode: 0 },
  { id: 'startup', command: 'diffra record --name startup --value 184 --unit ms', exitCode: 0 },
];

/**
 * A landing page that opens on a result instead of a promise: the product's own output, at poster
 * size, is the whole first screen. The rest of the page explains that one number.
 */
export default function VerdictLandingPage() {
  const largest = FILES[0]!;
  return (
    <div className="bg-surface-base text-content-primary">
      <SiteHeader
        brand="Diffra"
        brandHref="#main-content"
        nav={<SiteNav label="Primary">{NAV}</SiteNav>}
        mobileNav={<MobileNav label="Primary">{NAV}</MobileNav>}
        className="border-b-2 bg-surface-base"
      />
      <main id="main-content">
        <Verdict />
        <Section
          id="what-grew"
          title={`One new file is ${largest.after} kB of it`}
          lede={(
            <p className="m-0">
              The download went from {grouped(BEFORE)} to {grouped(AFTER)} kB. Diffra keeps the size of
              every file, so the question after “how much?” is already answered.
            </p>
          )}
        >
          <Growth />
        </Section>
        <Section
          id="quiet"
          title="When nothing is wrong, it stays quiet"
          lede={(
            <p className="m-0">
              A pull request gets one comment at most. When nothing needs you, it gets none: one line in the list of checks,
              and the full report if you want it.
            </p>
          )}
        >
          <Levels />
        </Section>
        <Section
          id="start"
          title="One line in each job"
          lede={(
            <>
              <p className="m-0">Point it at files you already build, or hand it a number.</p>
              <p className="mt-4 mb-0">It does not fail your build unless you ask it to.</p>
              <div className="mt-8">
                <Button href="https://github.com/rtkelly-labs/Diffra" variant="secondary">See it on GitHub</Button>
              </div>
            </>
          )}
        >
          <div className="border-2 border-edge-strong"><Terminal runs={RUNS} label="Recording two measurements" /></div>
        </Section>
      </main>
      <footer className="border-t-2 border-edge-strong">
        <p className={`${WIDTH} py-8 text-sm text-content-muted`}>The pull request on this page is an example, and so are its numbers.</p>
      </footer>
    </div>
  );
}
