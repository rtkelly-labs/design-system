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

import { buildReviewData, causesOf, readReviewManifest } from './review.ts';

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
  /**
   * What attribution should say inside the allowed area: colour changes are token
   * values changing (no switches, nothing off-token), and, where the PR names them,
   * only these tokens.
   */
  attribution?: {
    tokens?: readonly string[];
    /** Samples where a switch is the right answer, and why. */
    switches?: { samples: readonly string[]; why: string };
  };
}

/** card-status counts colour collisions on the page's own Level: when a theme change clears them, the count's text switches from danger to success. */
const CARD_STATUS_SWITCH = { samples: ['card-status'], why: 'card-status recounts its collisions on the new colours' } as const;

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
    attribution: { tokens: ['accent-secondary', 'accent-tertiary', 'intent-warning'], switches: CARD_STATUS_SWITCH },
  },
  {
    id: 'pr505',
    title: '#505 midnight re-authored',
    base: 'c1365d16',
    head: '5db9105d',
    changes: { level: 'midnight' },
    mustChange: true,
    why: "Midnight's colours changed throughout; sketch's edits are comments.",
    attribution: { switches: CARD_STATUS_SWITCH },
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
  /** False when either side has no pixel capture: the pixel detectors did not compare this view. */
  pixels: boolean;
}

export interface Attribution {
  values: [string, number][];
  switches: [string, number][];
  /** Switches in samples the case expects them in. */
  expected: [string, number][];
  offToken: number;
  derived: number;
  verdict: 'right' | 'wrong' | 'unchecked';
  why: string;
}

export interface CaseScore {
  id: string;
  title: string;
  views: number;
  /** Per detector: flags inside the allowed area, false alarms outside it, and the verdict. */
  detectors: Record<Detector, { flagged: number; falseAlarms: number; unseen: number; verdict: 'caught' | 'missed' | 'quiet' | 'false alarm' | 'not compared' }>;
  /** Visible pixel change (deltaE) with no element change: the inventory's blind spots. */
  blindSpots: string[];
  /** Element change with no visible pixel. */
  invisible: string[];
  /** Views the pixel detectors could not compare (no capture on a side). */
  notCompared: string[];
  /** Views with no comparison at all: a capture failed, or the view exists on one side only. Not detector observations. */
  failed: string[];
  oneSided: string[];
  attribution?: Attribution;
  scores: ViewScore[];
}

const metricOf = (s: ViewScore, d: Detector) => (d === 'element' ? s.element : s[d]);

export function scoreCase(c: EvalCase, scores: readonly ViewScore[], uncovered: { failed?: readonly string[]; oneSided?: readonly string[] } = {}): CaseScore {
  const detectors = Object.fromEntries(
    DETECTORS.map((d) => {
      // A pixel detector reads nothing where it had no pixels: those views are not compared, not quiet.
      const seen = d === 'element' ? scores : scores.filter((s) => s.pixels);
      const flagged = seen.filter((s) => s.allowed && metricOf(s, d) > 0).length;
      const falseAlarms = seen.filter((s) => !s.allowed && metricOf(s, d) > 0).length;
      // Views that visibly changed (deltaE, the colour reference) that this detector reads as zero.
      const unseen = seen.filter((s) => s.deltaE > 0 && metricOf(s, d) === 0).length;
      // No observations is no verdict: measured zero and unavailable input stay apart.
      const verdict =
        seen.length === 0 ? 'not compared'
          : falseAlarms > 0 ? 'false alarm' : c.mustChange ? (flagged > 0 ? 'caught' : 'missed') : flagged > 0 ? 'caught' : 'quiet';
      return [d, { flagged, falseAlarms, unseen, verdict }];
    }),
  ) as CaseScore['detectors'];
  return {
    id: c.id,
    title: c.title,
    views: scores.length,
    detectors,
    blindSpots: scores.filter((s) => s.deltaE > 0 && s.element === 0).map((s) => s.view),
    invisible: scores.filter((s) => s.pixels && s.element > 0 && s.deltaE === 0).map((s) => s.view),
    notCompared: scores.filter((s) => !s.pixels).map((s) => s.view),
    failed: [...(uncovered.failed ?? [])],
    oneSided: [...(uncovered.oneSided ?? [])],
    scores: [...scores],
  };
}

/**
 * Samples that draw a Level of their own inside the page (`data-theme` scopes):
 * the levels card sets sketch and midnight side by side, so a change to one
 * Level shows on it under either page Level. Found by the first evaluation run,
 * where all three detectors flagged it on the "wrong" Level and cards.tsx
 * confirmed why. An open proposal that scopes its candidates the same way
 * belongs here while it exists.
 */
export const PINS_OWN_LEVELS: ReadonlySet<string> = new Set(['card-levels']);

export function allowedIn(c: EvalCase, sample: string, level: string): boolean {
  if (!c.changes) return false;
  if (c.changes.level && c.changes.level !== level && !PINS_OWN_LEVELS.has(sample)) return false;
  if (c.changes.samples && !c.changes.samples.includes(sample)) return false;
  return true;
}

/** Sum the design-system causes over the allowed views, and check them against what the PR changed. */
export function judgeAttribution(c: EvalCase, views: ReadonlyArray<{ sample: string; causes: ReturnType<typeof causesOf> }>): Attribution | undefined {
  if (!c.attribution) return undefined;
  const add = (into: Map<string, number>, from: [string, number][]) => from.forEach(([k, n]) => into.set(k, (into.get(k) ?? 0) + n));
  const values = new Map<string, number>();
  const switches = new Map<string, number>();
  const expected = new Map<string, number>();
  let offToken = 0;
  let derived = 0;
  for (const { sample, causes: k } of views) {
    add(values, k.values);
    add(c.attribution.switches?.samples.includes(sample) ? expected : switches, k.switches);
    offToken += k.offToken;
    derived += k.derived;
  }
  const sorted = (m: Map<string, number>) => [...m].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
  const wrong: string[] = [];
  if (values.size === 0) wrong.push('no token value change found');
  if (switches.size) wrong.push(`${switches.size} token switch(es) where only values changed`);
  if (offToken) wrong.push(`${offToken} off-token colour change(s)`);
  const allowed = c.attribution.tokens;
  if (allowed) {
    // A mix (`a 16% b`) or an alpha (`a/25`) is the PR's when any token in it is.
    const tokensOf = (role: string) => role.split(/ \d+% /).map((t) => t.replace(/\/\d+$/, ''));
    const stray = [...values.keys()].filter((t) => !tokensOf(t).some((x) => allowed.includes(x)));
    if (stray.length) wrong.push(`tokens the PR did not change: ${stray.join(', ')}`);
  }
  return {
    values: sorted(values),
    switches: sorted(switches),
    expected: sorted(expected),
    offToken,
    derived,
    verdict: wrong.length ? 'wrong' : 'right',
    why: wrong.join('; ') || 'colour changes are token values changing, on the tokens the PR changed',
  };
}

/** Score one finished capture: its root is `base`, its candidate `head`. */
export function scoreCapture(c: EvalCase, outDir: string): CaseScore {
  const manifest = readReviewManifest(outDir);
  const data = buildReviewData(outDir, manifest);
  const [base, head] = data.variants.map((v) => v.id);
  const pair = data.comparisons[`${base}>${head}`] ?? {};
  const cover = data.coverage[`${base}>${head}`];
  const label = (key: string) => {
    const v = data.views.find((x) => x.key === key);
    return v ? `${v.sample} · ${v.level}` : key;
  };
  const scores: ViewScore[] = [];
  const causes: Array<{ sample: string; causes: ReturnType<typeof causesOf> }> = [];
  for (const v of data.views) {
    const cmp = pair[v.key];
    if (!cmp) continue;
    if (allowedIn(c, v.sample, v.level)) causes.push({ sample: v.sample, causes: cmp.causes });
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
      pixels: Boolean(cmp.px),
    });
  }
  scores.sort((a, b) => a.view.localeCompare(b.view));
  const result = scoreCase(c, scores, {
    failed: (cover?.failed ?? []).map(label).sort(),
    oneSided: [...(cover?.rootOnly ?? []).map((k) => `${label(k)} (base only)`), ...(cover?.candidateOnly ?? []).map((k) => `${label(k)} (head only)`)].sort(),
  });
  const attribution = judgeAttribution(c, causes);
  return attribution ? { ...result, attribution } : result;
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
  const judged = results.filter((r) => r.attribution);
  if (judged.length) {
    lines.push('', '## Attribution: does the diff name the right cause?', '', '| Case | Verdict | Token values changed | Switches | Expected switches | Off-token | Derived | Why |', '|---|---|---|---|---|---|---|---|');
    for (const r of judged) {
      const a = r.attribution!;
      lines.push(`| ${r.title} | ${a.verdict} | ${a.values.slice(0, 6).map(([t, n]) => `${t} ×${n}`).join(', ')}${a.values.length > 6 ? ` (+${a.values.length - 6})` : ''} | ${a.switches.map(([t, n]) => `${t} ×${n}`).join(', ') || 0} | ${a.expected.map(([t, n]) => `${t} ×${n}`).join(', ') || 0} | ${a.offToken} | ${a.derived} | ${a.why} |`);
    }
  }
  const uncompared = results.filter((r) => r.notCompared.length);
  for (const r of uncompared) lines.push('', `**${r.title}:** ${r.notCompared.length} view(s) had no pixel capture and were not compared by the pixel detectors.`);
  for (const r of results) {
    if (r.failed.length) lines.push('', `**${r.title}:** ${r.failed.length} view(s) failed to capture and were not compared: ${r.failed.join(', ')}.`);
    if (r.oneSided.length) lines.push('', `**${r.title}:** ${r.oneSided.length} view(s) exist on one side only: ${r.oneSided.join(', ')}.`);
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
    // A capture from before the current attribution (schema < 3) has no roles to score: capture again.
    const manifestFile = path.join(dir, 'review', 'manifest.json');
    const stale = existsSync(manifestFile) && readReviewManifest(dir).schemaVersion !== 4;
    if (!existsSync(manifestFile) || stale) {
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
