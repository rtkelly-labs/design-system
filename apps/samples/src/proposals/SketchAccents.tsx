'use client';

import { Badge, Button, LEVELS, Progress, Tag, contrastRatio } from '@rtkelly-labs/design-system';
import { deltaE } from './colour';
import { Metric, ProposalPage, Scope } from './Scope';

const sketch = LEVELS.sketch;
type Hue = keyof typeof sketch.palette;

/** Pairs are named by palette hue, so every colour here is one the Level already holds. */
const PAIRS: readonly { secondary: Hue; tertiary: Hue; note: string }[] = [
  { secondary: 'green', tertiary: 'red', note: 'design-system 0.20.0. Both are status colours.' },
  { secondary: 'magenta', tertiary: 'cyan', note: 'The placeholders in design-system pull request 497.' },
  { secondary: 'violet', tertiary: 'teal', note: 'Cool pair: both sit near the blue primary.' },
  { secondary: 'pink', tertiary: 'teal', note: 'One warm, one cool, neither a status hue.' },
  { secondary: 'violet', tertiary: 'pink', note: 'Neither is near green or orange; pink is the one closer to danger.' },
];

const STATUS = ['success', 'warning', 'danger'] as const;

function nearestStatus(colour: string): { name: string; distance: number } {
  return STATUS.map((name) => ({ name, distance: deltaE(colour, sketch.intent[name]) })).sort((a, b) => a.distance - b.distance)[0];
}

function Pair({ secondary, tertiary, note }: (typeof PAIRS)[number]) {
  const s = sketch.palette[secondary];
  const t = sketch.palette[tertiary];
  const near = [nearestStatus(s), nearestStatus(t)];
  return (
    <Scope
      level="sketch"
      vars={{ '--ds-accent-secondary': s, '--ds-accent-tertiary': t }}
      className="flex flex-col gap-4 border-2 border-edge-strong p-4"
    >
      <div>
        <h2 className="m-0 font-display text-xl font-extrabold uppercase">
          {secondary} + {tertiary}
        </h2>
        <p className="m-0 mt-1 text-sm text-content-secondary">{note}</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="primary">
          Primary
        </Button>
        <Button size="sm" variant="secondary">
          Secondary
        </Button>
        <Button size="sm" variant="tertiary">
          Tertiary
        </Button>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Badge accent="primary">Draft</Badge>
        <Badge accent="secondary">Public</Badge>
        <Badge accent="tertiary">Secret</Badge>
        <Tag text="release" accent="secondary" />
        <Tag text="infra" accent="tertiary" />
      </div>
      <div className="flex flex-col gap-2">
        <Progress label="Primary series" value={72} accent="primary" />
        <Progress label="Secondary series" value={48} accent="secondary" />
        <Progress label="Tertiary series" value={31} accent="tertiary" />
      </div>
      <div className="flex flex-wrap items-center gap-2 border-t-2 border-edge-subtle pt-3">
        <span className="font-mono text-xs text-content-muted">beside status</span>
        <Badge accent="success">Passing</Badge>
        <Badge accent="warning">Stale</Badge>
        <Badge accent="danger">Failing</Badge>
        <Button size="sm" variant="danger">
          Delete
        </Button>
      </div>
      <div>
        <Metric label={`${secondary} on paper`} value={`${contrastRatio(s, sketch.surface.base).toFixed(1)}:1`} />
        <Metric label={`${tertiary} on paper`} value={`${contrastRatio(t, sketch.surface.base).toFixed(1)}:1`} />
        <Metric label={`${secondary} ↔ nearest status`} value={near[0].distance.toFixed(3)} note={near[0].name} />
        <Metric label={`${tertiary} ↔ nearest status`} value={near[1].distance.toFixed(3)} note={near[1].name} />
        <Metric label="between the pair" value={deltaE(s, t).toFixed(3)} note="ΔE" />
        <Metric
          label="nearest to primary"
          value={Math.min(deltaE(s, sketch.accent.primary), deltaE(t, sketch.accent.primary)).toFixed(3)}
          note="ΔE"
        />
      </div>
    </Scope>
  );
}

export default function SketchAccents() {
  return (
    <ProposalPage
      title="Sketch accent pairs"
      question={
        <p className="m-0">
          Sketch needs a secondary and a tertiary accent that are not status colours. Each pair below comes from the
          Sketch palette and is drawn on Sketch whatever Level the page is on. A distance of zero to a status colour means
          the accent is that status colour.
        </p>
      }
    >
      <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
        {PAIRS.map((pair) => (
          <Pair key={`${pair.secondary}-${pair.tertiary}`} {...pair} />
        ))}
      </div>
    </ProposalPage>
  );
}
