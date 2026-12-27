'use client';

import type { ReactNode } from 'react';
import { Badge, Button, Input, LEVELS, StatCard, Switch, THEME_LEVELS, contrastRatio } from '@rtkelly-labs/design-system';
import type { ThemeLevel } from '@rtkelly-labs/design-system';
import { MiniApp } from './MiniApp';
import type { CardFormat } from './formats';

export interface CardDef {
  id: string;
  statement: string;
  gloss: string;
  /** Draws its own Levels, so the page's Level does not change it. */
  fixedLevel?: boolean;
  /** The evidence draws its own grounds, so it meets the frame's edges. */
  flush?: boolean;
  render: (props: { level: ThemeLevel; format: CardFormat }) => ReactNode;
}

function Label({ children }: { children: ReactNode }) {
  return <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-content-muted">{children}</span>;
}

/** A filled block of one role's colour, with the role and the value it resolves to on this Level. */
function Chip({ name, value }: { name: string; value: string }) {
  return (
    <span className="flex min-w-0 flex-1 flex-col gap-1">
      <span className="block h-7 border-2 border-edge-strong" style={{ background: value }} />
      <span className="truncate font-mono text-[10px] leading-tight">{name}</span>
      <span className="truncate font-mono text-[9px] leading-tight text-content-muted">{value.startsWith('#') ? value : 'alpha'}</span>
    </span>
  );
}

function Row({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label>{title}</Label>
      <div className="flex gap-2">{children}</div>
    </div>
  );
}

const ratio = (foreground: string, background: string) => `${contrastRatio(foreground, background).toFixed(1)}:1`;

function PaletteCard({ level }: { level: ThemeLevel }) {
  const l = LEVELS[level];
  return (
    <div className="flex h-full flex-col justify-between gap-3">
      <Row title="Surface">
        <Chip name="sunken" value={l.surface.sunken} />
        <Chip name="base" value={l.surface.base} />
        <Chip name="raised" value={l.surface.raised} />
      </Row>
      <Row title="Text on base">
        {(['primary', 'secondary', 'muted'] as const).map((tone) => (
          <span key={tone} className="flex min-w-0 flex-1 items-baseline gap-2">
            <span className="font-display text-2xl leading-none font-bold" style={{ color: l.text[tone] }}>
              Aa
            </span>
            <span className="font-mono text-[10px] leading-tight">
              {tone}
              <br />
              <span className="text-content-muted">{ratio(l.text[tone], l.surface.base)}</span>
            </span>
          </span>
        ))}
      </Row>
      <Row title="Accent">
        <Chip name="primary" value={l.accent.primary} />
        <Chip name="secondary" value={l.accent.secondary} />
        <Chip name="tertiary" value={l.accent.tertiary} />
        <Chip name="quiet" value={l.accent.quiet} />
      </Row>
      <Row title="Status">
        <Chip name="info" value={l.intent.info} />
        <Chip name="success" value={l.intent.success} />
        <Chip name="warning" value={l.intent.warning} />
        <Chip name="danger" value={l.intent.danger} />
      </Row>
    </div>
  );
}

const SCALE = ['hero', 'display', 'title', 'lead', 'body', 'caption'] as const;
/** The type scale, shrunk to fit beside the voices in the wider and the smaller frames. */
const SCALE_ZOOM: Record<CardFormat, string> = { landscape: '[zoom:0.85]', portrait: '[zoom:1]', square: '[zoom:0.7]' };

function TypeCard({ format }: { format: CardFormat }) {
  return (
    <div className={format === 'landscape' ? 'grid h-full grid-cols-2 gap-5' : 'flex h-full flex-col gap-4'}>
      <div className="flex flex-col justify-between gap-3">
        <div>
          <Label>Display · Barlow</Label>
          <p className="m-0 font-display text-4xl leading-none font-extrabold uppercase">Says it once</p>
        </div>
        <div>
          <Label>Body · Barlow</Label>
          <p className="m-0 text-[13px] leading-snug">
            Running text is drawn a little heavier on paper than on a dark ground, so both read at the same weight.
          </p>
        </div>
        <div>
          <Label>Mono · IBM Plex Mono</Label>
          <p className="m-0 font-mono text-[12px]">pnpm add @rtkelly-labs/design-system</p>
        </div>
      </div>
      <div
        className={`flex min-h-0 flex-col justify-between overflow-hidden border-l-2 border-edge-subtle pl-4 ${SCALE_ZOOM[format]}`}
      >
        {SCALE.map((step) => (
          <div key={step} className="flex items-baseline justify-between gap-3">
            <span className="font-display leading-none font-bold whitespace-nowrap" style={{ fontSize: `var(--ds-type-${step})` }}>
              {step[0].toUpperCase() + step.slice(1)}
            </span>
            <Label>{step}</Label>
          </div>
        ))}
      </div>
    </div>
  );
}

function ComponentsCard({ format }: { format: CardFormat }) {
  return (
    <div className="flex h-full flex-col justify-between gap-4">
      <div className="flex flex-wrap gap-3">
        <Button size="sm" variant="primary">
          Publish
        </Button>
        <Button size="sm" variant="secondary">
          Preview
        </Button>
        <Button size="sm" variant="quiet">
          Cancel
        </Button>
        <Button size="sm" variant="danger">
          Delete
        </Button>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Badge accent="primary">Draft</Badge>
        <Badge accent="success">Passing</Badge>
        <Badge accent="warning">Stale</Badge>
        <Badge accent="danger">Failing</Badge>
        <Badge accent="quiet">Archived</Badge>
      </div>
      <div className={format === 'landscape' ? 'grid grid-cols-2 items-end gap-4' : 'flex flex-col gap-4'}>
        <Input id="card-components-name" label="Package name" defaultValue="design-system" helperText="Lowercase, no spaces" />
        <StatCard title="Bundle" value="41 kB" change="-3.2%" changeType="positive" />
      </div>
      <Switch id="card-components-switch" label="Hard shadows on raised surfaces" defaultChecked />
    </div>
  );
}

/** Each Level's mini app, shrunk to fit its share of the frame. */
const LEVEL_ZOOM: Record<CardFormat, string> = { landscape: '[zoom:0.62]', portrait: '[zoom:0.6]', square: '[zoom:0.44]' };

function LevelsCard({ format }: { format: CardFormat }) {
  return (
    <div className={format === 'landscape' ? 'grid h-full grid-cols-2' : 'flex h-full flex-col'}>
      {THEME_LEVELS.map((level) => (
        <div key={level} data-theme={level} className="min-h-0 flex-1 overflow-hidden bg-surface-base p-4 text-content-primary">
          <div className={LEVEL_ZOOM[format]}>
            <MiniApp title={LEVELS[level].label} />
          </div>
        </div>
      ))}
    </div>
  );
}

/** An accent that resolves to the same colour as a status. `info` is the primary accent by rule, so that pair is not one. */
export function accentStatusCollisions(level: ThemeLevel): string[] {
  const l = LEVELS[level];
  const found: string[] = [];
  for (const accent of ['primary', 'secondary', 'tertiary'] as const) {
    for (const intent of ['success', 'warning', 'danger'] as const) {
      if (l.accent[accent].toLowerCase() === l.intent[intent].toLowerCase()) found.push(`${accent} = ${intent}`);
    }
  }
  return found;
}

function StatusCard({ level }: { level: ThemeLevel }) {
  const l = LEVELS[level];
  const collisions = accentStatusCollisions(level);
  return (
    <div className="flex h-full flex-col justify-between gap-3">
      <Row title="Accent: says where to look">
        <Chip name={`primary · ${l.accentHue.primary}`} value={l.accent.primary} />
        <Chip name={`secondary · ${l.accentHue.secondary}`} value={l.accent.secondary} />
        <Chip name={`tertiary · ${l.accentHue.tertiary}`} value={l.accent.tertiary} />
      </Row>
      <Row title="Status: says what happened">
        <Chip name={`success · ${l.intentHue.success}`} value={l.intent.success} />
        <Chip name={`warning · ${l.intentHue.warning}`} value={l.intent.warning} />
        <Chip name={`danger · ${l.intentHue.danger}`} value={l.intent.danger} />
      </Row>
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" variant="secondary">
          Secondary
        </Button>
        <Button size="sm" variant="tertiary">
          Tertiary
        </Button>
        <Badge accent="success">Success</Badge>
        <Badge accent="danger">Danger</Badge>
      </div>
      <p className="m-0 border-t-2 border-edge-subtle pt-2 font-mono text-[11px] leading-snug">
        {collisions.length === 0 ? (
          <span className="text-intent-success">0 collisions on this Level.</span>
        ) : (
          <span className="text-intent-danger">
            {collisions.length} on this Level: {collisions.join(', ')}.
          </span>
        )}{' '}
        <span className="text-content-muted">Info is the primary accent on purpose.</span>
      </p>
    </div>
  );
}

export const CARDS: readonly CardDef[] = [
  {
    id: 'palette',
    statement: 'Colour is addressed by role.',
    gloss: 'Nothing is called blue. A component asks for a surface, a text tone, an accent or a status, and the Level answers.',
    render: ({ level }) => <PaletteCard level={level} />,
  },
  {
    id: 'type',
    statement: 'Three voices, six sizes.',
    gloss: 'A display face that shouts, a body face that reads, a mono face for anything a machine wrote.',
    render: ({ format }) => <TypeCard format={format} />,
  },
  {
    id: 'components',
    statement: 'Hard edges, hard shadows.',
    gloss: 'No radius, no blur. A two-pixel border, and a solid offset shadow where something is raised.',
    render: ({ format }) => <ComponentsCard format={format} />,
  },
  {
    id: 'levels',
    statement: 'One system, two Levels.',
    gloss: 'Midnight and Sketch change colour and nothing else. Spacing, type and geometry stay where they are.',
    fixedLevel: true,
    flush: true,
    render: ({ format }) => <LevelsCard format={format} />,
  },
  {
    id: 'status',
    statement: 'Status never borrows an accent.',
    gloss: 'If a button can be the colour of an error, neither means anything. The card counts the overlaps on this Level.',
    render: ({ level }) => <StatusCard level={level} />,
  },
];
