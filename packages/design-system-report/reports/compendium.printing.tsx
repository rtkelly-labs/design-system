/**
 * Printing: the last sheet before the plates, on how this document was made.
 *
 * The compendium is a report. `ds-report` renders it from `compendium.tsx`, as it renders any report,
 * so the sheet shows the command that printed this copy and the tool's own help. Nothing here is
 * typed twice: the command is the `compendium` script in package.json, the help is the text
 * `ds-report --help` prints (src/usage.ts), and the rules are the ones the lint runs (src/lint.ts).
 * compendium.test.ts checks that every option in the command is one the help describes.
 */

import type { ReactNode } from 'react';
import { TOKEN_RULES } from '@umbound/design-system';
import manifest from '../package.json' with { type: 'json' };
import { STATIC_RULES } from '../src/lint';
import { USAGE } from '../src/usage';

/** `pnpm compendium`, as a consumer would type it: the script runs the same CLI from `src/` (scripts/report.mjs). */
function commandOf(script: string | undefined): string {
  const args = script?.split('scripts/report.mjs ')[1];
  if (!args) throw new Error('package.json must have a `compendium` script that runs scripts/report.mjs');
  return `ds-report ${args}`;
}

export const COMMAND = commandOf(manifest.scripts.compendium);

/** What `renderReports` and `--pdf` do to a report, in the order they do it (src/render.ts, src/cli.ts). */
const STEPS: readonly { name: string; does: string }[] = [
  { name: 'Lint', does: 'The source is read against the rules below. An error stops here.' },
  { name: 'Typecheck', does: 'Runs by default with the report\u2019s own TypeScript; skipped here by --no-typecheck.' },
  { name: 'Render', does: 'esbuild bundles the report, and React renders it once to static markup.' },
  { name: 'Style', does: 'Tailwind compiles the classes that are in the markup, and no others.' },
  { name: 'Embed', does: 'The stylesheet and the fonts the text uses go inside the one HTML file.' },
  { name: 'Print', does: 'When a PDF is asked for, Chromium prints that file. A sheet too tall for the paper is an overflow.' },
];

/** By name only: the lint prints the fix with each finding. */
const RULES: readonly { severity: string; label: string }[] = [
  ...TOKEN_RULES.map((rule) => ({ severity: 'Error', label: rule.label })),
  ...STATIC_RULES.map((rule) => ({ severity: 'Warning', label: rule.label })),
];

function Label({ children }: { children: ReactNode }) {
  return <p className="m-0 font-sans text-caption font-medium text-content-muted">{children}</p>;
}

function Code({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <pre className={`m-0 whitespace-pre-wrap border-2 border-edge-strong bg-surface-raised px-3 py-2 font-mono ${className}`}>{children}</pre>;
}

export function PrintingSheet() {
  return (
    <div data-specimen="printing" className="flex flex-1 flex-col justify-between gap-4">
      <div className="flex flex-col gap-2">
        <h2 className="m-0 font-display text-display font-bold leading-none tracking-tight">Printing</h2>
        <p className="m-0 font-sans text-sm leading-snug text-content-secondary">
          This document is a report: one TSX file, rendered by <span className="font-mono text-[0.9em]">ds-report</span> {manifest.version} from {manifest.name}. The same command renders any report written with these components.
        </p>
      </div>
      <section className="flex flex-col gap-1">
        <Label>The command that printed this copy</Label>
        <Code className="text-[0.8125rem] font-medium">{COMMAND}</Code>
      </section>
      <section className="flex flex-col gap-1">
        <Label>What it does, in order</Label>
        <ol className="m-0 grid list-none grid-cols-3 gap-x-5 gap-y-2 p-0">
          {STEPS.map((step, i) => (
            <li key={step.name} className="border-t border-edge-default pt-1">
              <p className="m-0 font-display text-base font-bold leading-tight">
                <span className="tabular-nums text-content-muted">{i + 1}</span> {step.name}
              </p>
              <p className="type-note m-0 text-content-secondary">{step.does}</p>
            </li>
          ))}
        </ol>
      </section>
      <section className="flex flex-col gap-1">
        <Label>
          What the lint looks for. <span className="font-mono text-[0.9em]">--strict</span> makes a warning an error
        </Label>
        <ul className="m-0 grid list-none grid-cols-3 gap-x-5 p-0">
          {RULES.map((rule) => (
            <li key={rule.label} className="flex items-baseline gap-2 border-t border-edge-default py-0.5">
              <span className="type-label w-14 shrink-0 text-content-muted">{rule.severity}</span>
              <span className="font-sans text-caption font-bold">{rule.label}</span>
            </li>
          ))}
        </ul>
      </section>
      <section className="flex flex-col gap-1">
        <Label>
          <span className="font-mono text-[0.9em]">ds-report --help</span>
        </Label>
        <Code className="text-[0.6875rem] leading-[1.35]">{USAGE.trimEnd()}</Code>
      </section>
    </div>
  );
}
