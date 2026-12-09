'use client';

import { Badge, Button, LEVELS } from '@rtkelly-labs/design-system';
import type { ThemeLevel } from '@rtkelly-labs/design-system';
import { MiniApp } from '@/cards/MiniApp';
import { CHARCOAL } from './candidates';
import { ProposalPage, Scope } from './Scope';

/**
 * The quiet presentation, as replacements a Level could carry: the strong rule
 * drops to the default rule and raised surfaces lose their offset shadow. No new
 * colour; the two values come from the Level itself.
 */
function quiet(level: ThemeLevel): Record<string, string> {
  return {
    '--ds-border-strong': LEVELS[level].border.default,
    '--ds-shadow-color': 'transparent',
  };
}

function Brand({ level }: { level: ThemeLevel }) {
  return (
    <div className="flex flex-col gap-4">
      <Badge accent="secondary" className="self-start">
        New in 0.20
      </Badge>
      <p className="m-0 font-display text-3xl leading-none font-extrabold uppercase">Ship the report, not the spreadsheet</p>
      <p className="m-0 text-sm text-content-secondary">
        {LEVELS[level].label} drawn loud: full-contrast rules, offset shadows, upper-case display type and accent fills.
      </p>
      <div className="flex flex-wrap gap-3">
        <Button variant="primary">Start free</Button>
        <Button variant="secondary">Read the docs</Button>
      </div>
      <div className="grid grid-cols-2 gap-3">
        {['Blind trials', 'Two Levels'].map((title) => (
          <div key={title} className="border-2 border-edge-strong bg-surface-raised p-3 shadow-hard-md">
            <span className="font-display text-sm font-extrabold uppercase">{title}</span>
            <p className="m-0 mt-1 text-xs text-content-secondary">Judged side by side, by role, at every width.</p>
          </div>
        ))}
      </div>
    </div>
  );
}

function Cell({
  level,
  title,
  note,
  vars,
  children,
}: {
  level: ThemeLevel;
  title: string;
  note: string;
  vars?: Readonly<Record<string, string>>;
  children: React.ReactNode;
}) {
  return (
    <section className="flex min-w-0 flex-col">
      <h3 className="m-0 font-mono text-xs font-bold uppercase tracking-widest">{title}</h3>
      <p className="m-0 mt-1 mb-3 text-sm text-content-secondary">{note}</p>
      {/* Loud is the strong weight; the quiet cells are quiet by their replacements, so `?weight=` changes neither. */}
      <Scope level={level} vars={vars} weight="strong" className="flex-1 border-2 border-edge-strong p-5">
        {children}
      </Scope>
    </section>
  );
}

export default function Presentations() {
  return (
    <ProposalPage
      title="Presentations"
      question={
        <>
          <p className="m-0">
            Two Levels stay. What changes with the application is how loud a Level is drawn: a brand surface (a landing
            page, a post, a card) wants the full-contrast rules and hard shadows; a tool somebody reads for an hour wants
            the same roles drawn quietly.
          </p>
          <p className="m-0 mt-2">
            Loud is the package as shipped. Quiet replaces two properties per Level, and uses the quiet table and stat
            appearances the package already has. The last Midnight column also swaps the navy and pure white for a
            charcoal candidate.
          </p>
        </>
      }
    >
      {(['midnight', 'sketch'] as const).map((level) => (
        <div key={level}>
          <h2 className="m-0 mb-4 font-display text-2xl font-extrabold uppercase">{LEVELS[level].label}</h2>
          <div className="grid gap-6 lg:grid-cols-3">
            <Cell level={level} title="Loud · brand" note="As shipped.">
              <Brand level={level} />
            </Cell>
            <Cell level={level} title="Loud · tool" note="As shipped: what rig looks like today.">
              <MiniApp />
            </Cell>
            <Cell level={level} title="Quiet · tool" note="Default-weight rules, no offset shadow, quiet table and stats." vars={quiet(level)}>
              <MiniApp quiet />
            </Cell>
            {level === 'midnight' ? (
              <>
                <Cell level={level} title="Charcoal · brand" note="The candidate dark, drawn loud." vars={CHARCOAL}>
                  <Brand level={level} />
                </Cell>
                <Cell level={level} title="Charcoal · loud tool" note="Candidate colours, shipped geometry." vars={CHARCOAL}>
                  <MiniApp />
                </Cell>
                <Cell
                  level={level}
                  title="Charcoal · quiet tool"
                  note="Candidate colours and the quiet geometry together."
                  vars={{ ...CHARCOAL, '--ds-border-strong': CHARCOAL['--ds-border-default'], '--ds-shadow-color': 'transparent' }}
                >
                  <MiniApp quiet />
                </Cell>
              </>
            ) : null}
          </div>
        </div>
      ))}
    </ProposalPage>
  );
}
