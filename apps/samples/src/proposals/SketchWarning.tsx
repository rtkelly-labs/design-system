'use client';

import { Badge, LEVELS, contrastRatio } from '@rtkelly-labs/design-system';
import { WARNING_FILLS } from './candidates';
import { deltaE } from './colour';
import { Metric, ProposalPage, Scope } from './Scope';

const sketch = LEVELS.sketch;
type Hue = keyof typeof sketch.palette;

/** The installed warning, named by the palette hue it is, so the baseline is whatever the package renders. */
const shipped = sketch.intent.warning;
const shippedHue = (Object.keys(sketch.palette) as Hue[]).find((hue) => sketch.palette[hue] === shipped);

interface Candidate {
  id: string;
  title: string;
  why: string;
  /** Warning as text, icon and border. */
  ink: string;
  /** Warning as a ground, where the candidate has one. */
  fill?: string;
}

const CANDIDATES: readonly Candidate[] = [
  {
    id: 'current',
    title: `Shipped: ${shippedHue ?? 'warning'} ink`,
    why: "The installed package's warning role, read from the Level, not restated here.",
    ink: shipped,
  },
  {
    id: 'orange-ink',
    title: 'Before: orange ink',
    why: 'The palette orange, warning until design-system pull request 504. Dark enough to read on paper, which is what turns it brown.',
    ink: sketch.palette.orange,
  },
  {
    id: 'highlighter',
    title: 'Highlighter',
    why: 'Warning becomes a ground. Body text sits on a highlighter stroke; the ink is kept only for icons and rules.',
    ink: shipped,
    fill: WARNING_FILLS.highlighter,
  },
  {
    id: 'marker',
    title: 'Orange marker',
    why: 'The same idea in the hue the role had before: an orange ground, with the orange ink kept for icons and rules.',
    ink: sketch.palette.orange,
    fill: WARNING_FILLS.marker,
  },
];

const fixed = (n: number) => n.toFixed(3);
const ratio = (a: string, b: string) => `${contrastRatio(a, b).toFixed(1)}:1`;

function Specimen({ candidate }: { candidate: Candidate }) {
  const { ink, fill } = candidate;
  return (
    <Scope level="sketch" vars={{ '--ds-intent-warning': ink }} className="flex flex-col gap-4 border-2 border-edge-strong p-4">
      <div>
        <h2 className="m-0 font-display text-xl font-extrabold uppercase">{candidate.title}</h2>
        <p className="m-0 mt-1 text-sm text-content-secondary">{candidate.why}</p>
      </div>

      <p className="m-0 font-mono text-sm">
        <span className="text-intent-warning">3 warnings</span> · <span className="text-intent-danger">1 error</span> ·{' '}
        <span className="text-content-muted">12 skipped</span>
      </p>

      <div className="flex flex-wrap items-center gap-2">
        <Badge accent="warning">Stale</Badge>
        <Badge accent="danger">Failing</Badge>
        <Badge accent="success">Passing</Badge>
        <Badge accent="quiet">Skipped</Badge>
      </div>

      <div className="border-2 border-intent-warning bg-surface-raised p-3 text-sm">
        <strong className="font-display uppercase text-intent-warning">Lockfile out of date.</strong> The lockfile was written
        by an older pnpm. Install once to rewrite it.
      </div>

      {fill ? (
        <div className="flex flex-col gap-2">
          <span className="font-mono text-xs font-bold uppercase tracking-widest text-content-muted">As a ground</span>
          <div className="flex flex-wrap items-center gap-2">
            <span
              className="border-2 border-edge-strong px-2 py-0.5 font-mono text-xs font-bold uppercase tracking-wider text-content-primary"
              style={{ background: fill }}
            >
              Stale
            </span>
            <span className="text-sm">
              Deploys are <mark className="px-1 text-content-primary" style={{ background: fill }}>paused for 2 services</mark> until the lockfile is fixed.
            </span>
          </div>
          <div className="border-2 border-edge-strong p-3 text-sm text-content-primary" style={{ background: fill }}>
            <strong className="font-display uppercase">Lockfile out of date.</strong> Install once to rewrite it.
          </div>
        </div>
      ) : null}

      <div>
        <Metric label="ink on paper" value={ratio(ink, sketch.surface.base)} note="needs 4.5" />
        <Metric label="ink ↔ danger" value={fixed(deltaE(ink, sketch.intent.danger))} note="ΔE, higher is clearer" />
        <Metric label="ink ↔ muted text" value={fixed(deltaE(ink, sketch.text.muted))} note="ΔE" />
        {fill ? (
          <>
            <Metric label="text on ground" value={ratio(sketch.text.primary, fill)} note="needs 4.5" />
            <Metric label="ground on paper" value={ratio(fill, sketch.surface.base)} note="the border carries the edge" />
            <Metric label="ground ↔ danger" value={fixed(deltaE(fill, sketch.intent.danger))} note="ΔE" />
          </>
        ) : null}
      </div>
    </Scope>
  );
}

export default function SketchWarning() {
  return (
    <ProposalPage
      title="Sketch warning"
      question={
        <>
          <p className="m-0">
            On paper, an orange dark enough to read as text is brown. It then sits close to danger and close to muted text,
            so a warning reads as a quiet error. The shipped specimen is the installed warning; the others are the orange
            it replaced and two grounds. Every specimen below is drawn on Sketch whatever Level the page is on, and every
            number is measured from the values shown.
          </p>
        </>
      }
    >
      <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-4">
        {CANDIDATES.map((candidate) => (
          <Specimen key={candidate.id} candidate={candidate} />
        ))}
      </div>
    </ProposalPage>
  );
}
