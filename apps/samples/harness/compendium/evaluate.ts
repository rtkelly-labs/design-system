/**
 * Evaluating the visual-regression detectors against known answers.
 *
 * Each case is a merged pull request replayed as two package builds, its parent
 * and its merge commit, rendered with the same samples on the same machine. What
 * the PR touched is known from its diff, so each view has an expected answer:
 * it must not change, or it may. A detector flags a view when its measure is
 * above zero; a flag where nothing may change is a false alarm, and a case whose
 * change no detector flags anywhere it was expected is a miss.
 *
 * Three detectors are scored on the same renders, none chosen over the others:
 * `element` (the inventory diff), `yiq` (the rule the package's visual suite and
 * PR evidence use today) and `deltaE` (perceptual colour). Their disagreements
 * are listed too: pixels that changed visibly where no element changed (a blind
 * spot of the inventory) and elements that changed with no visible pixel.
 *
 * `node harness/cli.ts compendium-eval [--out <dir>] [--cases <id,id>]` runs the
 * cases (builds are cached by commit) and writes eval.json and eval.md.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import { buildReviewData, readReviewManifest } from './review.ts';

export interface EvalCase {
  id: string;
  title: string;
  /** The PR's parent on main, and its merge commit. Both must be on the remote. */
  base: string;
  head: string;
  /** Where change is allowed. Views outside it must read zero; null means nowhere. */
  changes: { level?: string; samples?: readonly string[] } | null;
  /** True when the PR certainly draws differently inside `changes`, so silence there is a miss. */
  mustChange: boolean;
  why: string;
}

/** A chain of consecutive main commits, so six builds cover five cases. */
export const EVAL_CASES: readonly EvalCase[] = [
  {
    id: 'pr511',
    title: '#511 evidence staging (CI only)',
    base: '71c934db',
    head: '3c2c9745',
    changes: null,
    mustChange: false,
    why: 'No package source changed: two builds of the same package must read zero.',
  },
  {
    id: 'pr503',
    title: '#503 NoteBlock warning and important colours',
    base: '3c2c9745',
    head: 'dfe82309',
    changes: { samples: ['settings', 'atomic-ladder'] },
    mustChange: false,
    why: 'Only NoteBlock.tsx changed; only these samples use NoteBlock, and maybe not in the tones that moved.',
  },
  {
    id: 'pr504',
    title: '#504 sketch accents violet and pink, warning yellow',
    base: 'dfe82309',
    head: 'c1365d16',
    changes: { level: 'sketch' },
    mustChange: true,
    why: "Sketch's secondary, tertiary and warning colours changed; the component edits are comments.",
  },
  {
    id: 'pr505',
    title: '#505 midnight re-authored',
    base: 'c1365d16',
    head: '5db9105d',
    changes: { level: 'midnight' },
    mustChange: true,
    why: "Midnight's colours changed throughout; sketch's edits are comments.",
  },
  {
    id: 'pr506',
    title: '#506 restraint checks (contrast arithmetic only)',
    base: '5db9105d',
    head: '9e8f1c9d',
    changes: null,
    mustChange: false,
    why: 'Only contrast.ts, which no component imports for drawing: must read zero.',
  },
];

export const DETECTORS = ['element', 'yiq', 'yiq01', 'deltaE', 'de2000'] as const;
export type Detector = (typeof DETECTORS)[number];

export interface ViewScore {
  view: string;
  sample: string;
  level: string;
  allowed: boolean;
  element: number;
  yiq: number;
  yiq01: number;
  deltaE: number;
  de2000: number;
  /** Share of the deltaE pixels outside every element box. */
  outside: number;
}

export interface CaseScore {
  id: string;
  title: string;
  views: number;
  /** Per detector: flags inside the allowed area, false alarms outside it, and the verdict. */
  detectors: Record<Detector, { flagged: number; falseAlarms: number; unseen: number; verdict: 'caught' | 'missed' | 'quiet' | 'false alarm' }>;
  /** Visible pixel change (deltaE) with no element change: the inventory's blind spots. */
  blindSpots: string[];
  /** Element change with no visible pixel. */
  invisible: string[];
  scores: ViewScore[];
}

const metricOf = (s: ViewScore, d: Detector) => (d === 'element' ? s.element : s[d]);

export function scoreCase(c: EvalCase, scores: readonly ViewScore[]): CaseScore {
  const detectors = Object.fromEntries(
    DETECTORS.map((d) => {
      const flagged = scores.filter((s) => s.allowed && metricOf(s, d) > 0).length;
      const falseAlarms = scores.filter((s) => !s.allowed && metricOf(s, d) > 0).length;
      // Views that visibly changed (deltaE, the colour reference) that this detector reads as zero.
      const unseen = scores.filter((s) => s.deltaE > 0 && metricOf(s, d) === 0).length;
      const verdict =
        falseAlarms > 0 ? 'false alarm' : c.mustChange ? (flagged > 0 ? 'caught' : 'missed') : flagged > 0 ? 'caught' : 'quiet';
      return [d, { flagged, falseAlarms, unseen, verdict }];
    }),
  ) as CaseScore['detectors'];
  return {
    id: c.id,
    title: c.title,
    views: scores.length,
    detectors,
    blindSpots: scores.filter((s) => s.deltaE > 0 && s.element === 0).map((s) => s.view),
    invisible: scores.filter((s) => s.element > 0 && s.deltaE === 0).map((s) => s.view),
    scores: [...scores],
  };
}

/**
 * Samples that draw a Level of their own inside the page (`data-theme` scopes):
 * the levels card and the proposals, which set sketch and midnight side by side.
 * A change to one Level shows on these under either page Level. Found by the
 * first evaluation run, where all three detectors flagged them on the "wrong"
 * Level and the sources (cards.tsx, proposals/Scope.tsx) confirmed why.
 */
export const PINS_OWN_LEVELS: ReadonlySet<string> = new Set([
  'card-levels',
  'proposal-presentations',
  'proposal-sketch-accents',
  'proposal-sketch-warning',
]);

export function allowedIn(c: EvalCase, sample: string, level: string): boolean {
  if (!c.changes) return false;
  if (c.changes.level && c.changes.level !== level && !PINS_OWN_LEVELS.has(sample)) return false;
  if (c.changes.samples && !c.changes.samples.includes(sample)) return false;
  return true;
}

/** Score one finished capture: its root is `base`, its candidate `head`. */
export function scoreCapture(c: EvalCase, outDir: string): CaseScore {
  const manifest = readReviewManifest(outDir);
  const data = buildReviewData(outDir, manifest);
  const [base, head] = data.variants.map((v) => v.id);
  const pair = data.comparisons[`${base}>${head}`] ?? {};
  const scores: ViewScore[] = [];
  for (const v of data.views) {
    const cmp = pair[v.key];
    if (!cmp) continue;
    scores.push({
      view: `${v.sample} · ${v.level}`,
      sample: v.sample,
      level: v.level,
      allowed: allowedIn(c, v.sample, v.level),
      element: cmp.share,
      yiq: cmp.px?.yiq ?? 0,
      yiq01: cmp.px?.yiq01 ?? 0,
      deltaE: cmp.px?.deltaE ?? 0,
      de2000: cmp.px?.de2000 ?? 0,
      outside: cmp.px?.outside ?? 0,
    });
  }
  scores.sort((a, b) => a.view.localeCompare(b.view));
  return scoreCase(c, scores);
}

const pct = (x: number) => `${(x * 100).toFixed(x > 0 && x < 0.001 ? 3 : 1)}%`;

export function renderMarkdown(results: readonly CaseScore[]): string {
  const lines = [
    '# Visual detectors against known answers',
    '',
    '| Case | Views | element | YIQ 0.2 (today) | YIQ 0.1 | ΔE76 > 2.3 | ΔE2000 > 2.3 | Visible, no element | Element, nothing visible |',
    '|---|---|---|---|---|---|---|---|---|',
  ];
  const cell = (d: CaseScore['detectors'][Detector]) =>
    `${d.verdict}${d.falseAlarms ? ` (${d.falseAlarms})` : d.flagged ? ` (${d.flagged})` : ''}${d.unseen ? `, ${d.unseen} visible unseen` : ''}`;
  for (const r of results) {
    lines.push(
      `| ${r.title} | ${r.views} | ${cell(r.detectors.element)} | ${cell(r.detectors.yiq)} | ${cell(r.detectors.yiq01)} | ${cell(r.detectors.deltaE)} | ${cell(r.detectors.de2000)} | ${r.blindSpots.length} | ${r.invisible.length} |`,
    );
  }
  for (const r of results) {
    const moved = r.scores.filter((s) => s.element > 0 || s.yiq > 0 || s.deltaE > 0);
    if (moved.length === 0) continue;
    lines.push('', `## ${r.title}`, '', '| View | Allowed | element | YIQ | ΔE | ΔE outside elements |', '|---|---|---|---|---|---|');
    for (const s of moved) {
      lines.push(`| ${s.view} | ${s.allowed ? 'yes' : '**no**'} | ${pct(s.element)} | ${pct(s.yiq)} | ${pct(s.deltaE)} | ${pct(s.outside)} |`);
    }
  }
  return `${lines.join('\n')}\n`;
}

export async function runEvaluation(argv: readonly string[], repo: string): Promise<number> {
  const outIndex = argv.indexOf('--out');
  const out = path.resolve(outIndex === -1 ? path.join(repo, 'compendium', 'eval') : argv[outIndex + 1]!);
  const casesIndex = argv.indexOf('--cases');
  const wanted = casesIndex === -1 ? null : new Set(argv[casesIndex + 1]!.split(','));
  const cases = EVAL_CASES.filter((c) => !wanted || wanted.has(c.id));
  mkdirSync(out, { recursive: true });

  const results: CaseScore[] = [];
  for (const c of cases) {
    const dir = path.join(out, c.id);
    if (!existsSync(path.join(dir, 'review', 'manifest.json'))) {
      console.log(`eval ${c.id}: capturing ${c.base} → ${c.head}`);
      execFileSync(
        process.execPath,
        [
          path.join(repo, 'harness', 'cli.ts'),
          'compendium',
          '--edition', 'review',
          '--variant', `base=git:${c.base}`,
          '--variant', `head=git:${c.head}`,
          '--widths', 'desktop',
          '--weights', 'default',
          '--out', dir,
        ],
        { cwd: repo, stdio: 'inherit' },
      );
    }
    results.push(scoreCapture(c, dir));
  }

  writeFileSync(path.join(out, 'eval.json'), `${JSON.stringify(results, null, 1)}\n`);
  const md = renderMarkdown(results);
  writeFileSync(path.join(out, 'eval.md'), md);
  console.log(md);
  return 0;
}
