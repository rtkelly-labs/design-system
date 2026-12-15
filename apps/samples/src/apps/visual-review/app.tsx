'use client';

/**
 * A visual review gallery: the shape of evidence a comparison tool such as
 * Diffra needs for a UI. One root, one candidate; every view ranked by how much
 * of it changed, largest first; the gallery shows the pages as they render, and
 * the highlights wait until a view is opened.
 *
 * The thumbnails are the other samples, live (`/<slug>/?embed=1`), scaled and
 * inert. The figures are a fixed record (./data.ts), so a render is the same
 * every time.
 */
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import {
  Button,
  ButtonGroup,
  LEVELS,
  ProvenanceStrip,
  VerdictBand,
  deltaSignificance,
  useTheme,
} from '@rtkelly-labs/design-system';
import type { ThemeLevel } from '@rtkelly-labs/design-system';
import { BANDS, CANDIDATE, ROOT, VIEWS, type ReviewedView } from './data';

/** The capture width every view was measured at. */
const VIEWPORT = { width: 1280, height: 800 };

const pct = (share: number) => `${(share * 100).toFixed(share >= 0.1 ? 0 : 1)}%`;
const bandOf = (v: ReviewedView) => deltaSignificance(v.share, BANDS);

const noop = () => () => {};
/** True once hydrated: live pages mount only on the client, so the server render and the first client render agree. */
function useHydrated(): boolean {
  return useSyncExternalStore(noop, () => true, () => false);
}

/** One sample page, live, scaled to the width of its frame and unreachable by pointer or keyboard. */
function LivePage({ slug, level, weight, title, onLoad }: { slug: string; level: ThemeLevel; weight: string; title: string; onLoad?: () => void }) {
  const frame = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0);
  const hydrated = useHydrated();

  useEffect(() => {
    const el = frame.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => setScale(entry!.contentRect.width / VIEWPORT.width));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const query = new URLSearchParams({ embed: '1', level });
  if (weight !== 'default') query.set('weight', weight);

  return (
    <div ref={frame} className="relative aspect-[16/10] overflow-hidden bg-surface-sunken">
      {hydrated && scale > 0 ? (
        <iframe
          src={`/${slug}/?${query}`}
          title={title}
          tabIndex={-1}
          aria-hidden="true"
          onLoad={onLoad}
          className="pointer-events-none absolute top-0 left-0 origin-top-left border-0"
          style={{ width: VIEWPORT.width, height: VIEWPORT.height, transform: `scale(${scale})` }}
        />
      ) : null}
    </div>
  );
}

function Band({ view }: { view: ReviewedView }) {
  const band = bandOf(view);
  return (
    <span className="flex items-baseline gap-2 font-mono">
      <span className="text-lg font-bold tabular-nums text-content-primary">{pct(view.share)}</span>
      <span className={band === 'noise' ? 'text-xs text-content-muted' : 'text-xs font-bold text-content-primary'}>{band}</span>
    </span>
  );
}

function Changes({ view, limit }: { view: ReviewedView; limit?: number }) {
  const shown = limit ? view.changes.slice(0, limit) : view.changes;
  if (shown.length === 0) return <span className="text-content-muted">no change</span>;
  return (
    <ul className="m-0 flex list-none flex-col gap-0.5 p-0">
      {shown.map((c) => (
        <li key={`${c.kind}:${c.text}`} className="flex gap-2">
          <span className="w-16 shrink-0 text-content-muted">{c.kind}</span>
          <span className="min-w-0">
            {c.text} <span className="tabular-nums text-content-muted">×{c.count}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

export default function VisualReview() {
  const theme = useTheme();
  const [open, setOpen] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(0);
  const views = [...VIEWS].sort((a, b) => b.share - a.share || a.slug.localeCompare(b.slug));
  const notable = views.filter((v) => bandOf(v) !== 'noise').length;
  const major = views.filter((v) => bandOf(v) === 'major').length;
  const opened = views.find((v) => v.slug === open) ?? null;

  return (
    <main
      id="main-content"
      // The compendium waits for this before it captures, so every live page is drawn.
      data-gallery-ready={loaded >= views.length ? '' : undefined}
      className="mx-auto flex max-w-[1400px] flex-col gap-5 bg-surface-base p-4 text-content-primary sm:p-6"
    >
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex max-w-2xl flex-col gap-1">
          <h1 className="m-0 font-display text-2xl font-bold">Visual review</h1>
          <p className="m-0 text-sm text-content-secondary">
            Every page drawn at the default weight, against the same page drawn strong. Ranked by how much of
            the screen changed; moving because something else moved counts zero. Open a page to see both.
          </p>
        </div>
        <ButtonGroup role="group" aria-label="Level">
          {theme.levels.map((level) => (
            <Button
              key={level}
              size="sm"
              variant={theme.level === level ? 'primary' : 'quiet'}
              aria-pressed={theme.level === level}
              onClick={() => theme.setLevel(level)}
            >
              {LEVELS[level].label}
            </Button>
          ))}
        </ButtonGroup>
      </header>

      <ProvenanceStrip
        label="Comparison"
        items={[
          { label: 'Root', value: ROOT.label, note: ROOT.note },
          { label: 'Candidate', value: CANDIDATE.label, note: CANDIDATE.note },
          { label: 'Width', value: `desktop ${VIEWPORT.width}` },
          { label: 'Bands', value: `noise < ${BANDS.noise * 100}%`, note: `major ≥ ${BANDS.major * 100}%` },
        ]}
      />

      <VerdictBand
        outcome={notable > 0 ? 'needs-review' : 'pass'}
        title={`${notable} of ${views.length} pages notable, ${major} major`}
      >
        Largest change first. The pages below are live; nothing on them is marked.
      </VerdictBand>

      {opened ? (
        <section aria-labelledby="opened-title" className="flex flex-col gap-3 border-y border-edge-default py-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="opened-title" className="m-0 font-display text-lg font-bold">
              {opened.title}
            </h2>
            <Button size="sm" variant="quiet" onClick={() => setOpen(null)}>
              Close
            </Button>
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <figure className="m-0 flex min-w-0 flex-col gap-1">
              <figcaption className="font-mono text-xs text-content-secondary">Root · {ROOT.label}</figcaption>
              <LivePage slug={opened.slug} level={theme.level} weight={ROOT.weight} title={`${opened.title}, root`} />
            </figure>
            <figure className="m-0 flex min-w-0 flex-col gap-1">
              <figcaption className="font-mono text-xs text-content-secondary">Candidate · {CANDIDATE.label}</figcaption>
              <LivePage slug={opened.slug} level={theme.level} weight={CANDIDATE.weight} title={`${opened.title}, candidate`} />
            </figure>
          </div>
          <div className="flex flex-wrap items-start gap-6 font-mono text-xs">
            <Band view={opened} />
            <Changes view={opened} />
          </div>
        </section>
      ) : null}

      <ol className="m-0 grid list-none grid-cols-[repeat(auto-fill,minmax(min(100%,300px),1fr))] gap-4 p-0">
        {views.map((view, i) => (
          <li key={view.slug} className="min-w-0">
            <button
              type="button"
              aria-pressed={open === view.slug}
              aria-label={`${i + 1}. ${view.title}, ${pct(view.share)} changed, ${bandOf(view)}`}
              onClick={() => setOpen(open === view.slug ? null : view.slug)}
              className="flex w-full cursor-pointer flex-col border border-edge-default bg-surface-raised p-0 text-left text-content-primary hover:border-accent-primary aria-pressed:border-accent-primary"
            >
              <LivePage
                slug={view.slug}
                level={theme.level}
                weight={CANDIDATE.weight}
                title={view.title}
                onLoad={() => setLoaded((n) => n + 1)}
              />
              <span className="flex flex-col gap-1.5 border-t border-edge-default px-3 py-2.5">
                <span className="flex items-baseline justify-between gap-2">
                  <span className="truncate text-sm font-bold">
                    <span className="mr-2 font-mono text-xs text-content-muted tabular-nums">{i + 1}</span>
                    {view.title}
                  </span>
                  <Band view={view} />
                </span>
                <span className="min-h-[2.5rem] font-mono text-xs text-content-secondary">
                  <Changes view={view} limit={2} />
                </span>
              </span>
            </button>
          </li>
        ))}
      </ol>
    </main>
  );
}
