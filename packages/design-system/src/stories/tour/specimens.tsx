import { Fragment, useId, useState } from 'react';
import type { ReactNode } from 'react';
import { ThemeProvider } from '../../components/ThemeProvider';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { Badge } from '../../components/Badge';
import { Input } from '../../components/Input';
import { Tag } from '../../components/Tag';
import { Divider } from '../../components/Divider';
import { NoteBlock } from '../../components/NoteBlock';
import { RunTree } from '../../components/RunTree';
import { StatCard } from '../../components/StatCard';
import { StatusMark } from '../../components/review/StatusMark';
import { LEVELS, PALETTE_HUES, THEME_LEVELS } from '../../theme/levels';
import type { LevelDefinition, ThemeLevel } from '../../theme/levels';
import { auditContrast, contrastRatio, MINIMUM_RATIO } from '../../theme/contrast';
import { ANSI_SLOTS, ansiScheme } from '../../theme/ansi';
import { MEDIA, MEDIA_DEFINITIONS } from '../../theme/media';
import type { Medium } from '../../theme/media';
import { semanticTokens } from '../../lib/theme';
import type { TraceSpanInput } from '../../lib/trace';
import type { Emphasis, HueRef, Intent, Surface } from '../../lib/theme';
import { MINUTE } from '../../constants/time';

/**
 * The tour's specimens.
 *
 * Every number, name and swatch here is read from `src/theme/levels.ts` or
 * computed by `src/theme/contrast.ts` at render time. Nothing is transcribed
 * from `DESIGN.md`: a value that changes shows up as a changed specimen, and a
 * new Level or Role appears without this file being edited.
 *
 * `chapters.tsx` puts them in order. Mono here is for token names and values,
 * which are code; everything else is in the body face.
 */

const MONO = { fontFamily: semanticTokens.font.mono } as const;
const DISPLAY = { fontFamily: semanticTokens.font.display } as const;

/** A hue's real floor is the tightest of the three grounds it may sit on. */
function tightestRatio(colour: string, def: LevelDefinition): number {
  return Math.min(
    contrastRatio(colour, def.surface.base),
    contrastRatio(colour, def.surface.raised),
    contrastRatio(colour, def.surface.sunken),
  );
}

function Swatch({ value, size = '2rem' }: { value: string; size?: string }) {
  return (
    <span
      className="block flex-none border border-edge-default"
      style={{ width: size, height: size, backgroundColor: value }}
    />
  );
}

/** Column headers for the per-level specimens, so the pair is never hardcoded. */
function LevelColumns({ render }: { render: (level: ThemeLevel) => ReactNode }) {
  return (
    <div className="grid gap-6 md:grid-cols-2">
      {THEME_LEVELS.map((level) => (
        <div key={level} className="flex min-w-0 flex-col gap-3">
          <span className="text-caption font-bold text-content-secondary">
            {LEVELS[level].label} · {LEVELS[level].polarity}
          </span>
          {render(level)}
        </div>
      ))}
    </div>
  );
}

/**
 * The two levels, each rendering the same components under its own scoped
 * provider — the claim "neither is derived from the other" shown rather than
 * asserted. Nothing here names a level; both come from `THEME_LEVELS`.
 */
export function LevelDiptych() {
  return (
    <div className="grid gap-6 md:grid-cols-2">
      {THEME_LEVELS.map((level) => (
        <ThemeProvider
          key={level}
          scoped
          defaultLevel={level}
          persist={false}
          followSystem={false}
          className="flex flex-col gap-4 border border-edge-default bg-surface-base p-5 text-content-primary"
        >
          <div className="flex flex-col gap-1">
            <span className="text-title font-bold" style={DISPLAY}>
              {LEVELS[level].label}
            </span>
            <span className="text-caption text-content-secondary">{LEVELS[level].description}</span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Badge status>Draft</Badge>
            <Badge accent="warning">Needs you</Badge>
            <Tag text="tokens" />
            <Button size="sm">Publish</Button>
          </div>

          <Card title="Raised surface" description="Ground, edge and ink all follow the level." />
          <Input label="Input" placeholder="value" helperText="Sunken ground, 1px edge." />
          <Divider />
          <div className="grid grid-cols-2 gap-3">
            <StatCard title="Contrast pairs" value={AUDIT.length} change="gated" changeType="positive" />
            <StatCard title="Radius" value="0" change="everywhere" changeType="neutral" />
          </div>
        </ThemeProvider>
      ))}
    </div>
  );
}

/**
 * Roles → Hues, as the declared lookup rather than a resemblance. Each row
 * shows the Role's own value beside the Hue it declares, and the Hue's value:
 * where the two swatches match, `check:contrast` is what holds them together.
 */
export function RoleLookup() {
  return (
    <LevelColumns
      render={(level) => {
        const def = LEVELS[level];
        const rows: readonly (readonly [string, string, HueRef])[] = [
          ...(Object.keys(def.accent) as Emphasis[]).map(
            (role) => [`accent.${role}`, def.accent[role], def.accentHue[role]] as const,
          ),
          ...(Object.keys(def.intent) as Intent[]).map(
            (role) => [`intent.${role}`, def.intent[role], def.intentHue[role]] as const,
          ),
        ];

        return (
          <div className="grid grid-cols-[1fr_max-content_max-content] items-center gap-x-3 gap-y-2" style={MONO}>
            {rows.map(([role, value, hue]) => {
              const hueValue = hue === 'neutral' ? undefined : def.palette[hue];
              return (
                <Fragment key={role}>
                  <span className="text-caption text-content-secondary">{role}</span>
                  <Swatch value={value} size="1.5rem" />
                  <span className="text-caption text-accent-primary">
                    {hue === 'neutral' ? '→ neutral' : `→ ${hue}`}
                    {hueValue && hueValue !== value ? ' ✗' : ''}
                  </span>
                </Fragment>
              );
            })}
          </div>
        );
      }}
    />
  );
}

/**
 * The Hue vocabulary, with the contrast each one actually holds against the
 * tightest ground its level offers. The floor is 5.5 for a base Hue and 4.5 for
 * a `bright` one, and both are read from `MINIMUM_RATIO` rather than typed.
 */
export function HueLadder() {
  return (
    <LevelColumns
      render={(level) => {
        const def = LEVELS[level];
        return (
          <div className="grid grid-cols-[max-content_max-content_max-content_1fr] items-center gap-x-3 gap-y-2" style={MONO}>
            {PALETTE_HUES.map((hue) => {
              const base = tightestRatio(def.palette[hue], def);
              const bright = tightestRatio(def.paletteBright[hue], def);
              return (
                <Fragment key={hue}>
                  <span className="text-caption text-content-secondary">{hue}</span>
                  <Swatch value={def.palette[hue]} size="1.5rem" />
                  <Swatch value={def.paletteBright[hue]} size="1.5rem" />
                  <span className="text-caption text-content-muted">
                    {base.toFixed(2)} / {bright.toFixed(2)}
                  </span>
                </Fragment>
              );
            })}
            <span className="col-span-4 mt-1 text-caption text-content-muted">
              floors: base {MINIMUM_RATIO.palette}, bright {MINIMUM_RATIO.paletteBright}
            </span>
          </div>
        );
      }}
    />
  );
}

/**
 * The contrast gate, run in the browser on the same ladder CI audits. The
 * counts are not quoted from `check:contrast` — this calls `auditContrast`, so
 * the page cannot claim a pass the arithmetic does not give it.
 */
const AUDIT = auditContrast(LEVELS);

/**
 * How many pairs miss a given Medium's floors. `web` clears all of them; `video`
 * and `graphic` do not, deliberately — no artifact is emitted for either, and
 * the numbers are here rather than in prose so they cannot quietly become wrong.
 */
function mediumFailures(medium: Medium): number {
  return auditContrast(LEVELS, MEDIA_DEFINITIONS[medium].contrastFloor).filter(
    (check) => !check.passes,
  ).length;
}

export function ContrastGate() {
  const failures = AUDIT.filter((check) => !check.passes);
  const tightest = AUDIT.reduce((worst, check) =>
    check.ratio - check.minimum < worst.ratio - worst.minimum ? check : worst,
  );

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <StatCard title="Pairs audited" value={AUDIT.length} subtitle="both levels" accent="primary" />
        <StatCard
          title="Failing"
          value={failures.length}
          change={failures.length === 0 ? 'all pass' : 'check fails'}
          changeType={failures.length === 0 ? 'positive' : 'negative'}
          accent={failures.length === 0 ? 'success' : 'danger'}
        />
        <StatCard
          title="Tightest margin"
          value={`${(tightest.ratio - tightest.minimum).toFixed(2)}`}
          subtitle={`${tightest.pair} · ${tightest.level}`}
          accent="secondary"
        />
      </div>
    </div>
  );
}

/** The four grounds, each with what sits on it, per level. */
const SURFACE_JOBS: Readonly<Record<Surface, string>> = {
  base: 'the page itself',
  raised: 'panels, cards, menus: above the page',
  sunken: 'wells, code blocks, inputs: recessed into it',
  overlay: 'the modal scrim; the only value carrying alpha',
};

export function SurfaceRamp() {
  return (
    <LevelColumns
      render={(level) => {
        const def = LEVELS[level];
        return (
          <div className="flex flex-col gap-2">
            {(Object.keys(SURFACE_JOBS) as Surface[]).map((surface) => (
              <div key={surface} className="flex items-center gap-3">
                <Swatch value={def.surface[surface]} size="1.75rem" />
                <span className="text-caption text-content-secondary" style={MONO}>
                  surface.{surface}
                </span>
                <span className="text-caption text-content-muted">{SURFACE_JOBS[surface]}</span>
              </div>
            ))}
          </div>
        );
      }}
    />
  );
}

/**
 * Form: zero radius, hard offset shadows, 2px edges. The three shadow steps are
 * the `web` Medium's own offsets, read from `MEDIA_DEFINITIONS`.
 */
export function FormSpecimen() {
  const offsets = MEDIA_DEFINITIONS.web.shadowOffset;
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end gap-6">
        <div className="flex flex-col gap-2">
          <span className="text-caption text-content-muted" style={MONO}>
            {offsets.sm}px {offsets.sm}px 0
          </span>
          <div className="h-16 w-24 border-2 border-edge-strong bg-surface-sunken shadow-hard-sm" />
        </div>
        <div className="flex flex-col gap-2">
          <span className="text-caption text-content-muted" style={MONO}>
            {offsets.md}px {offsets.md}px 0
          </span>
          <div className="h-16 w-24 border-2 border-edge-strong bg-surface-sunken shadow-hard-md" />
        </div>
        <div className="flex flex-col gap-2">
          <span className="text-caption text-content-muted" style={MONO}>
            {offsets.lg}px {offsets.lg}px 0
          </span>
          <div className="h-16 w-24 border-2 border-edge-strong bg-surface-sunken shadow-hard-lg" />
        </div>
        <div className="flex flex-col gap-2">
          <span className="text-caption text-content-muted" style={MONO}>
            radius {MEDIA_DEFINITIONS.web.radius.none} · rounded-lg
          </span>
          <div className="h-16 w-24 rounded-lg border-2 border-edge-strong bg-surface-sunken" />
        </div>
      </div>
    </div>
  );
}

/**
 * One page fragment, drawn as the weight rules ask: everything quiet but the card that needs
 * someone and the one primary action. The strong card declares its weight; nothing else does.
 */
export function EmphasisSpecimen() {
  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-5 md:grid-cols-3">
        <Card variant="panel" weight="strong">
          <div className="flex flex-col items-start gap-2">
            <Badge accent="warning">Needs you</Badge>
            <span className="text-lead font-bold">Release 0.21</span>
            <span className="text-caption text-content-secondary">Waiting for an approval since 09:40.</span>
          </div>
        </Card>
        {(
          [
            ['Nightly build', 'Passed in 6 minutes.'],
            ['Docs site', 'Published at 08:00.'],
          ] as const
        ).map(([name, state]) => (
          <Card key={name} variant="panel">
            <div className="flex flex-col items-start gap-2">
              <Badge status>Done</Badge>
              <span className="text-lead font-bold">{name}</span>
              <span className="text-caption text-content-secondary">{state}</span>
            </div>
          </Card>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-4">
        <Button variant="primary" weight="strong">
          Approve release
        </Button>
        <Button variant="secondary">View changes</Button>
        <Button variant="quiet">Dismiss</Button>
      </div>
    </div>
  );
}

/** The same markup on a page that is read and on one that is worked in. Only `data-type-set` differs. */
export function CapitalsSpecimen() {
  return (
    <div className="grid gap-5 md:grid-cols-2">
      {(
        [
          ['page', 'A page you read'],
          ['dense', 'A page you work in'],
        ] as const
      ).map(([set, name]) => (
        <figure key={set} className="m-0 flex flex-col gap-2">
          <figcaption className="text-caption text-content-secondary">{name}</figcaption>
          <div data-type-set={set} className="flex flex-col items-start gap-3 border border-edge-default p-5">
            <span className="type-heading-1">Payouts</span>
            <Badge accent="danger">Failed</Badge>
            <span className="type-group text-content-secondary">Bank account</span>
            <span className="type-body">Paid to the account ending 4207.</span>
          </div>
        </figure>
      ))}
    </div>
  );
}

const agent = (name: string) => ({ 'gen_ai.operation.name': 'invoke_agent', 'gen_ai.agent.name': name });

/** One release, caught with an agent in each of the four states. */
const RELEASE: TraceSpanInput[] = [
  { id: 'release', name: 'Publish release 0.21', start: 0, attributes: agent('release') },
  { id: 'build', parentId: 'release', name: 'Build the package', start: 300, end: 42_000, attributes: agent('builder') },
  { id: 'docs', parentId: 'release', name: 'Check the links', start: 500, end: 18_000, status: 'error', attributes: agent('links') },
  { id: 'notes', parentId: 'release', name: 'Write the release notes', start: 43_000, attributes: agent('writer') },
  { id: 'approve', parentId: 'release', name: 'Approve the release', start: 44_000, attributes: agent('gate') },
  { id: 'ask', parentId: 'approve', name: 'Publish 0.21?', start: 44_500, agentKind: 'decision' },
];

/** State as a word and a shape: an agent run, in the component that ships. */
export function StateSpecimen() {
  return <RunTree spans={RELEASE} now={MINUTE} />;
}

/** What no setting may take away: the same outcomes with their colours, and with none. */
export function ReaderSpecimen() {
  return (
    <div className="grid gap-6 md:grid-cols-2">
      {([['The standard look', undefined], ['Seen with no colour', 'grayscale(1)']] as const).map(([name, filter]) => (
        <div key={name} className="flex flex-col gap-3">
          <span className="text-caption font-bold text-content-secondary">{name}</span>
          <div className="flex flex-wrap items-center gap-3 border border-edge-default bg-surface-raised p-5" style={{ filter }}>
            {(['pass', 'warn', 'fail', 'needs-review'] as const).map((status) => (
              <StatusMark key={status} vocabulary="outcome" status={status} />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

/** The three type roles, each set in its own stack. */
const TYPE_ROLES = [
  ['display', 'Barlow → symbols → sans-serif', 'Chalk on slate, ink on paper', 'text-title font-bold'],
  ['body', 'Barlow → symbols → system sans', 'Everything people read or scan is set in this.', 'text-body'],
  ['mono', 'JetBrains Mono → symbols → Courier New', '1,284 ms', 'text-display font-bold'],
] as const;

export function TypeSpecimen() {
  return (
    <div className="flex flex-col gap-6">
      {TYPE_ROLES.map(([role, stack, sample, size]) => (
        <div key={role} className="grid items-baseline gap-x-6 gap-y-1 sm:grid-cols-[7rem_1fr]">
          <span className="text-caption font-bold text-content-secondary">{role}</span>
          <div className="flex flex-col gap-1">
            <span className={size} style={{ fontFamily: semanticTokens.font[role] }}>
              {sample}
            </span>
            <span className="text-caption text-content-muted">{stack}</span>
          </div>
        </div>
      ))}
    </div>
  );
}

/**
 * The second axis. A Level varies colour and is picked at runtime; a Medium
 * varies geometry and time and is picked at build time by which artifact is
 * being emitted. No token varies on both.
 */
export function MediumTable() {
  return (
    <div className="grid gap-4 md:grid-cols-3">
      {MEDIA.map((medium) => {
        const def = MEDIA_DEFINITIONS[medium];
        const isCss = medium === 'web';
        return (
          <div
            key={medium}
            className="flex flex-col gap-2 border border-edge-default bg-surface-sunken p-4"
          >
            <span className="text-lead font-bold" style={DISPLAY}>
              {def.label}
            </span>
            <span className="text-caption text-content-secondary">{def.description}</span>
            <dl className="mt-2 flex flex-col gap-1 text-caption text-content-muted">
              <div className="flex justify-between gap-2">
                <dt>unit</dt>
                <dd>{def.unit}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt>body</dt>
                <dd>
                  {def.type.body.size}
                  {def.unit} / {def.type.body.lineHeight}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt>quick</dt>
                <dd>{def.motion.quick === 0 ? 'no time base' : `${def.motion.quick}`}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt>hue floor</dt>
                <dd>{def.contrastFloor.hue}:1</dd>
              </div>
            </dl>
            <span className="mt-1 text-caption text-accent-secondary">
              {isCss ? 'carried by theme.css' : 'declared, not emitted'}
            </span>
            {/* The asymmetry ADR 0004 calls the one most likely to be got wrong
                later: colour values do not vary by Medium, but the floors they
                must clear do. Measured here, per Medium, on the same ladder. */}
            <span
              className={
                mediumFailures(medium) === 0 ? 'text-caption text-intent-success' : 'text-caption text-intent-warning'
              }
            >
              {mediumFailures(medium) === 0
                ? `${AUDIT.length}/${AUDIT.length} pairs clear`
                : `${mediumFailures(medium)}/${AUDIT.length} pairs below floor`}
            </span>
          </div>
        );
      })}
    </div>
  );
}

/**
 * A Target with no notion of jobs. A terminal has sixteen positions named by
 * colour and no concept of a keyword, so it addresses the Hue vocabulary
 * directly — which is the whole reason Hues are declared beneath the Roles.
 * Rendered from `ansiScheme`, the same function that writes the four committed
 * terminal config files.
 */
export function AnsiTarget() {
  return (
    <LevelColumns
      render={(level) => {
        const scheme = ansiScheme(level);
        return (
          <div
            className="flex min-w-0 flex-col gap-3 border border-edge-default p-4"
            style={{ backgroundColor: scheme.chrome.background, ...MONO }}
          >
            <div className="grid grid-cols-8 gap-1">
              {ANSI_SLOTS.map((slot) => (
                <span
                  key={slot}
                  title={`${slot} ${scheme.slots[slot]}`}
                  className="block h-5 w-full border border-edge-subtle"
                  style={{ backgroundColor: scheme.slots[slot] }}
                />
              ))}
            </div>
            <pre className="overflow-x-auto text-caption" style={{ color: scheme.chrome.foreground }}>
              <span style={{ color: scheme.slots.green }}>ryan@slate</span>
              <span style={{ color: scheme.chrome.foreground }}>:</span>
              <span style={{ color: scheme.slots.blue }}>~/design-system</span>
              <span style={{ color: scheme.slots.cyan }}>$ </span>pnpm ansi:check{'\n'}
              <span style={{ color: scheme.slots.brightGreen }}>✓</span>{/* ds-allow-form: a terminal's own output */} 16/16 slots resolved{'\n'}
              <span style={{ color: scheme.slots.yellow }}>!</span> fixture diff clean
            </pre>
          </div>
        );
      }}
    />
  );
}

/**
 * The `graphic` Medium, drawn.
 *
 * A palette card in a fixed `viewBox`, laid out entirely in
 * `MEDIA_DEFINITIONS.graphic` units — its `borderWidth`, its `shadowOffset`, its
 * type steps. Nothing here is a CSS pixel, which is the point: this Medium has
 * no reflow and no time base, so the same drawing is the full-width card and the
 * thumbnail beside it with no second layout.
 *
 * It also shows why the Medium's contrast floor is its own. A diagram is
 * reproduced in print and at thumbnail size and cannot use motion to carry
 * meaning, so `graphic` demands 7:1 of a Hue where `web` demands 5.5 — and the
 * chips that do not clear it are marked from the live measurement rather than
 * from a claim.
 */
const G = MEDIA_DEFINITIONS.graphic;

/*
 * Card geometry, entirely in this Medium's units.
 *
 * The width is solved rather than picked: a label is up to nine mono characters
 * (`magenta !`) at the caption step, and a mono glyph is ~0.6em, so a chip needs
 * ~9 * 0.6 * caption.size units or the labels collide — which they did at 200
 * wide. The head block is laid out line by line for the same reason: folding it
 * into one expression is what put the title's descenders through the subtitle.
 */
const COLS = 5;
const PAD = G.spacing[6]!;
const GAP = G.spacing[2]!;
const LONGEST_LABEL = Math.max(...PALETTE_HUES.map((hue) => hue.length)) + 2;
const CHIP_W = Math.ceil(LONGEST_LABEL * 0.6 * G.type.caption.size);
const CHIP_H = G.spacing[6]!;
const CARD_W = PAD * 2 + COLS * CHIP_W + GAP * (COLS - 1);
const TITLE_BASE = PAD + G.type.title.size;
const SUB_BASE = TITLE_BASE + G.type.caption.size + GAP;
const HEAD_H = SUB_BASE + G.spacing[4]!;
const ROW_H = CHIP_H + G.type.caption.size + GAP;

function PaletteCard({ level, width }: { level: ThemeLevel; width: number | string }) {
  const def = LEVELS[level];
  const rows = Math.ceil(PALETTE_HUES.length / COLS);
  const cardH = HEAD_H + rows * ROW_H + PAD;

  return (
    <svg
      viewBox={`0 0 ${CARD_W + G.shadowOffset.lg} ${cardH + G.shadowOffset.lg}`}
      width={width}
      role="img"
      aria-label={`${def.label} palette card, ${PALETTE_HUES.length} hues`}
      style={{ display: 'block', maxWidth: '100%' }}
    >
      {/* The offset shadow is a second rect, not a filter — the mark is hard-edged
          in every Medium, and a blur is the first thing to look wrong here. */}
      <rect
        x={G.shadowOffset.lg}
        y={G.shadowOffset.lg}
        width={CARD_W}
        height={cardH}
        fill={def.border.strong}
      />
      <rect
        x={0}
        y={0}
        width={CARD_W}
        height={cardH}
        fill={def.surface.base}
        stroke={def.border.strong}
        strokeWidth={G.borderWidth.heavy}
      />

      <text
        x={PAD}
        y={TITLE_BASE}
        fill={def.accent.primary}
        style={{
          fontFamily: semanticTokens.font.display,
          fontSize: G.type.title.size,
          fontWeight: G.weight.black,
        }}
      >
        Palette
      </text>
      <text
        x={PAD}
        y={SUB_BASE}
        fill={def.text.muted}
        style={{ fontFamily: semanticTokens.font.mono, fontSize: G.type.caption.size }}
      >
        {def.label} · {G.unit} units
      </text>

      {PALETTE_HUES.map((hue, index) => {
        const x = PAD + (index % COLS) * (CHIP_W + GAP);
        const y = HEAD_H + Math.floor(index / COLS) * ROW_H;
        const clears = tightestRatio(def.palette[hue], def) >= G.contrastFloor.hue;
        return (
          <g key={hue}>
            <rect
              x={x}
              y={y}
              width={CHIP_W}
              height={CHIP_H}
              fill={def.palette[hue]}
              stroke={def.border.strong}
              strokeWidth={G.borderWidth.edge}
            />
            <text
              x={x}
              y={y + CHIP_H + G.type.caption.size}
              fill={clears ? def.text.secondary : def.intent.warning}
              style={{ fontFamily: semanticTokens.font.mono, fontSize: G.type.caption.size }}
            >
              {hue}
              {clears ? '' : ' !'}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

export function GraphicTarget() {
  return (
    <LevelColumns
      render={(level) => (
        <div className="flex flex-col gap-4">
          <PaletteCard level={level} width="100%" />
          <div className="flex items-end gap-3">
            <PaletteCard level={level} width={112} />
            <span className="text-caption text-content-muted">
              The same drawing at 112px: no reflow, no second layout.
              <br />! marks a hue below this Medium&apos;s {G.contrastFloor.hue}:1 floor.
            </span>
          </div>
        </div>
      )}
    />
  );
}

/**
 * Motion, which is the other half of what a Medium varies.
 *
 * User-triggered rather than looping: a specimen that animates on its own is a
 * specimen the screenshot walkthrough catches mid-transition. The durations are
 * the shipped custom properties, not numbers copied out of `media.ts` — if the
 * emitted token and the declared Medium ever disagree, this stops matching the
 * figure printed beside it.
 */
const MOTION_STEPS = [
  ['instant', 'var(--ds-duration-instant)'],
  ['quick', 'var(--ds-duration-quick)'],
  ['considered', 'var(--ds-duration-considered)'],
] as const;

const FRAME_RATE = 30;

export function MotionSpecimen() {
  const [shifted, setShifted] = useState(false);
  const web = MEDIA_DEFINITIONS.web.motion;
  const video = MEDIA_DEFINITIONS.video.motion;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-3">
        {MOTION_STEPS.map(([step, duration]) => (
          <div key={step} className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="w-28 flex-none text-caption font-bold text-content-secondary">
              {step}
            </span>
            <div className="relative h-8 flex-1 border-2 border-edge-subtle bg-surface-sunken">
              <div
                className="absolute top-0 h-full w-8 border-2 border-edge-strong bg-accent-primary"
                /*
                 * An inset rather than a transform: the travel has to be the
                 * track's width minus the chip's, and a transform's percentages
                 * resolve against the chip — `translateX(100%)` moves it one
                 * chip width and the specimen showed almost no motion at all.
                 */
                style={{
                  insetInlineStart: shifted ? 'calc(100% - 2rem)' : '0',
                  transitionProperty: 'inset-inline-start',
                  transitionDuration: duration,
                  transitionTimingFunction: 'var(--ds-ease)',
                }}
              />
            </div>
            <span className="w-40 flex-none text-caption text-content-muted" style={MONO}>
              {web[step]}ms · {video[step]} {video[step] === 1 ? 'frame' : 'frames'}
            </span>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-4">
        <Button size="sm" onClick={() => setShifted((previous) => !previous)}>
          {shifted ? 'Return' : 'Run'}
        </Button>
        <span className="text-caption text-content-secondary">
          web easing {web.easing} · video easing {video.easing}
        </span>
      </div>

      <NoteBlock type="note" title="Why video counts frames">
        A fractional frame lands a render mid-transition and the still is a smear, so the video
        Medium&apos;s durations are whole frames — {video.quick} and {video.considered}, which at{' '}
        {FRAME_RATE}fps is {Math.round((video.quick / FRAME_RATE) * 1000)}ms and{' '}
        {Math.round((video.considered / FRAME_RATE) * 1000)}ms. Close to the web&apos;s numbers,
        and deliberately not derived from them.
      </NoteBlock>
    </div>
  );
}

/**
 * The quadrant, as four still frames per Level: what `DESIGN.md` §8 calls one
 * clock and two drawings.
 *
 * Drawn as stills on purpose. The claim is about the steps, and a looping
 * specimen is one the screenshot walkthrough catches mid-step. The step length
 * is read from `MEDIA_DEFINITIONS.web` at render time, so the labels cannot
 * drift from the Medium.
 *
 * Slate fills the quarter solid; sketch hatches it in pen over the square's
 * construction line, the variation ADR 0007 permits. The drawing is passed per
 * Level here because the specimen sets both Levels side by side; a component
 * takes it from the `sketch:` variant instead. Box, strokes and steps are
 * identical on both.
 */
const QUARTERS = [
  [1, 1],
  [8, 1],
  [8, 8],
  [1, 8],
] as const;

export function QuadrantFrame({ step, drawing, size = 40 }: { step: 0 | 1 | 2 | 3; drawing: 'cell' | 'hatch'; size?: number }) {
  const hatch = useId();
  const [x, y] = QUARTERS[step];
  return (
    <svg viewBox="0 0 16 16" width={size} height={size} aria-hidden="true" className="text-accent-primary">
      <defs>
        <pattern id={hatch} width="3" height="3" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <line x1="0" y1="0" x2="0" y2="3" stroke="currentColor" strokeWidth="1.1" />
        </pattern>
      </defs>
      <rect x="1" y="1" width="14" height="14" className="fill-none stroke-edge-subtle" strokeWidth="2" />
      {drawing === 'cell' ? (
        <rect x={x} y={y} width="7" height="7" className="fill-current" />
      ) : (
        <rect x={x + 0.5} y={y + 0.5} width="6" height="6" fill={`url(#${hatch})`} stroke="currentColor" strokeWidth="1" />
      )}
    </svg>
  );
}

export function StepSpecimen() {
  const step = MEDIA_DEFINITIONS.web.motion.considered;
  return (
    <div className="grid gap-6 md:grid-cols-2">
      {THEME_LEVELS.map((level) => (
        <ThemeProvider
          key={level}
          scoped
          defaultLevel={level}
          persist={false}
          followSystem={false}
          className="flex flex-col gap-4 border border-edge-default bg-surface-base p-5 text-content-primary"
        >
          <div className="flex items-baseline justify-between gap-3">
            <span className="text-title font-bold" style={DISPLAY}>
              {LEVELS[level].label}
            </span>
            <span className="text-caption text-content-muted">
              {level === 'sketch' ? 'hatched in pen over a pencil square' : 'filled solid, in chalk'}
            </span>
          </div>
          <div className="grid grid-cols-4 gap-3">
            {QUARTERS.map((_, i) => (
              <div key={i} className="flex flex-col items-start gap-2">
                <QuadrantFrame step={i as 0 | 1 | 2 | 3} drawing={level === 'sketch' ? 'hatch' : 'cell'} />
                <span className="text-caption text-content-secondary">
                  step {i + 1} · {i * step}ms
                </span>
              </div>
            ))}
          </div>
          <span className="text-caption text-content-muted">
            One loop is four steps of considered: {4 * step}ms, the same on every Level.
          </span>
        </ThemeProvider>
      ))}
    </div>
  );
}
