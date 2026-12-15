'use client';

import { Badge, Button, LEVELS, Progress, Tag, contrastRatio, useTheme } from '@rtkelly-labs/design-system';
import { deltaE } from './colour';
import { Metric, ProposalPage } from './Scope';

const STATUS = ['success', 'warning', 'danger'] as const;

/** What each Level decided, and where. The colours themselves are read from the Level, never restated. */
const DECIDED = {
  sketch: {
    where: 'design-system pull request 504',
    why: 'Secondary was the success green and tertiary the danger red, so a default tertiary Button read as destructive. Violet and pink are neither near green nor orange.',
    rejected: 'green + red (0.20.0), magenta + cyan (the placeholders in pull request 497), violet + teal, pink + teal.',
  },
  midnight: {
    where: 'design-system pull request 505',
    why: 'Midnight was re-authored as levelled colour on a lifted indigo: cyan, violet and magenta accents on one lightness band with the green, yellow and red intents.',
    rejected: "the interim values in pull request 497, and the charcoal dark (midnight's ground is indigo, lifted).",
  },
} as const;

function nearestStatus(level: keyof typeof LEVELS, colour: string): { name: string; distance: number } {
  const intent = LEVELS[level].intent;
  return STATUS.map((name) => ({ name, distance: deltaE(colour, intent[name]) })).sort((a, b) => a.distance - b.distance)[0];
}

export default function Accents() {
  const { level } = useTheme();
  const L = LEVELS[level];
  const decided = DECIDED[level];
  const accents = (['secondary', 'tertiary'] as const).map((role) => ({ role, colour: L.accent[role] }));
  return (
    <ProposalPage
      title="Accents"
      status="decided"
      question={
        <>
          <p className="m-0">
            Secondary and tertiary accents must not be status colours. {L.label} decided in {decided.where}. {decided.why}
          </p>
          <p className="m-0 mt-2 text-sm">Not chosen: {decided.rejected}</p>
        </>
      }
    >
      <section className="flex max-w-3xl flex-col gap-4 border-2 border-edge-strong p-4">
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
          {accents.map(({ role, colour }) => {
            const near = nearestStatus(level, colour);
            return (
              <div key={role}>
                <Metric label={`${role} on the page`} value={`${contrastRatio(colour, L.surface.base).toFixed(1)}:1`} />
                <Metric label={`${role} ↔ nearest status`} value={near.distance.toFixed(3)} note={near.name} />
              </div>
            );
          })}
          <Metric label="between the two" value={deltaE(accents[0].colour, accents[1].colour).toFixed(3)} note="ΔE" />
        </div>
      </section>
    </ProposalPage>
  );
}
