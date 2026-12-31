/**
 * What `score.mjs` decides with, kept apart from the repository so it can be tested.
 *
 * DS-Score is a number from 0 to 100 worked out from what the other checks already measure. Measurements go in,
 * a report comes out, and nothing else is read: no clock, no file, no environment. The same measurements give the
 * same bytes.
 *
 * It is evidence and never a gate (ADR 0009, #510). The checks it reads are the gates.
 *
 *   - Each pillar in `PILLARS` is a list of metrics, and each metric turns measurements into points.
 *   - `live` counts the points every run can measure and scales them to 100. `full` adds the mutation points and is
 *     null without a complete mutation report.
 *   - The weakest pillar drags the total when it is under 60%, so a strong pillar cannot hide a weak one.
 *   - A broken invariant in `CAPS` holds the total to 59.9 whatever the rest earns.
 */

/** Moves when a curve, a weight or a cap does. Scores from two formulas are not comparable. */
export const FORMULA = 1;
export const HARD_CAP = 59.9;
const DRAG_FLOOR = 60;
const DRAG_RATE = 0.25;

/**
 * Gzip sizes, in KB, a consumer import should stay under to earn its share of 5e. Soft: over one costs points and fails
 * nothing. Set a little above what each measured when the score was written.
 */
export const SOFT_TARGET_KB = { tokens: 2, button: 15, blog: 25, chart: 40, select: 75 };
/** An emitted module over this many KB, before compression, counts against 5e. */
export const LARGE_CHUNK_KB = 40;

export const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
/** All of `weight` at no debt, and less of it for each further unit. Never negative. */
export const decay = (weight, rate, count) => weight * Math.exp(-rate * count);
/** The share that passes. Nothing to check is nothing wrong. */
export const share = (passing, total) => (total === 0 ? 1 : clamp(passing / total, 0, 1));
export const round = (value) => Math.round((value + Number.EPSILON) * 100) / 100;

const count = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const yes = (ok) => (ok ? 'pass' : 'FAIL');
const outOf = ({ passing, total }) => `${passing}/${total}`;
const perThousand = (n, loc) => (loc === 0 ? 0 : n / (loc / 1000));

/** Coverage as one percentage. Branches count double: a line can run without its decisions being tried. */
export const weightedCoverage = ({ branches, statements, functions, lines }) => 0.4 * branches + 0.2 * (statements + functions + lines);

/** The lint debt 2a decays on. */
export const lintDebt = (l) =>
  l.prodHooks + 0.5 * l.hookDisablesWithReason + 0.25 * l.storyHooks + 0.5 * l.a11y + l.disablesWithoutReason;

/** `[id, label, points, measurements → earned, measurements → what it was worked out from]` */
const metric = ([id, label, max, earn, detail]) => ({ id, label, max, earn, detail });

export const PILLARS = [
  {
    id: 'correctness',
    name: 'Correctness, types and tests',
    metrics: [
      ['1a', 'Coverage', 8, (m) => 8 * clamp((weightedCoverage(m.coverage) - 60) / 38, 0, 1),
        ({ coverage: c }) => `branches ${c.branches}%, statements ${c.statements}%, functions ${c.functions}%, lines ${c.lines}%`],
      ['1b', 'Type escapes', 5, ({ types: t, source }) =>
        clamp(
          5 - 0.5 * (t.asAny + t.tsIgnore + t.tsExpectError + t.tsNocheck) - 0.25 * t.explicitAny - 0.05 * t.asUnknown -
            Math.min(1, Math.max(0, perThousand(t.nonNull, source.loc) - 4) * 0.08), 0, 5),
        ({ types: t }) => `${t.explicitAny} any, ${t.asAny} as any, ${t.asUnknown} as unknown, ${t.nonNull} non-null, ${t.tsIgnore + t.tsExpectError + t.tsNocheck} @ts-*`],
      ['1c', 'Components with a test beside them', 3, ({ tests: t }) => 3 * share(t.componentFiles - t.untestedFiles, t.componentFiles),
        ({ tests: t }) => `${t.componentFiles - t.untestedFiles}/${t.componentFiles}`],
      ['1d', 'Property and keyboard tests', 3, ({ tests: t }) => 1.5 * Math.min(1, t.propertyFiles / 15) + 1.5 * share(t.accessibilityFiles, t.componentFiles),
        ({ tests: t }) => `${t.propertyFiles} property test files, ${t.accessibilityFiles} that use a role or a key`],
    ],
  },
  {
    id: 'react',
    name: 'React and effects',
    metrics: [
      ['2a', 'Hooks, compiler and a11y lint', 7, ({ lint }) => decay(7, 0.06, lintDebt(lint)),
        ({ lint: l }) => `${l.prodHooks} hook warnings, ${l.storyHooks} in stories, ${l.a11y} a11y, ${l.disablesWithoutReason} disables without a reason`],
      ['2b', 'Effects that need not be effects', 4, ({ lint }) => decay(4, 0.05, lint.unneededEffects), ({ lint }) => count(lint.unneededEffects, 'warning')],
      ['2c', 'Effect density', 2, ({ react: r, source }) =>
        clamp(1 - Math.max(0, perThousand(r.effects, source.loc) - 1.5) / 3, 0, 1) + decay(1, 0.25, r.filesOverFiveEffects),
        ({ react: r }) => `${r.effects} effects, ${count(r.filesOverFiveEffects, 'file')} over 5`],
      ['2d', 'ref as a prop', 2, ({ react: r }) => 2 * share(r.refAsProp, r.forwardRef + r.refAsProp), ({ react: r }) => `${r.forwardRef} forwardRef, ${r.refAsProp} ref as a prop`],
      ['2e', 'Escape hatches', 2, ({ react: r }) => decay(1, 0.3, r.dangerousHtml) + clamp(1 - Math.max(0, r.layoutEffects - 5) / 10, 0, 1),
        ({ react: r }) => `${r.dangerousHtml} raw HTML, ${count(r.layoutEffects, 'layout effect')}`],
      ['2f', 'Site and samples lint', 1, ({ apps }) => (apps.site === 0 ? 0.5 : 0) + (apps.samples === 0 ? 0.5 : 0),
        ({ apps }) => `site ${apps.site}, samples ${apps.samples} errors and warnings`],
    ],
  },
  {
    id: 'contract',
    name: 'Component contract and API',
    metrics: [
      ['3a', 'Runtime conformance', 7, ({ contract: c }) => 7 * share(c.exported - c.knownGaps, c.exported), ({ contract: c }) => `${c.knownGaps} of ${c.exported} with a known gap`],
      ['3b', 'data-slot', 2, ({ contract: c }) => 2 * share(c.exported - c.slotProblems, c.exported), ({ contract: c }) => count(c.slotProblems, 'problem')],
      ['3c', 'Static clauses', 2.5, ({ contract: c }) => (2.5 * [c.ref, c.displayName, c.recipe, c.spread].reduce((sum, x) => sum + share(x.passing, x.total), 0)) / 4,
        ({ contract: c }) => `ref ${outOf(c.ref)}, displayName ${outOf(c.displayName)}, recipe ${outOf(c.recipe)}, spread ${outOf(c.spread)}`],
      ['3d', 'Style hygiene', 1.5, ({ contract: c }) => 1.5 * Math.exp(-0.08 * (c.classCalc + c.slotReach) - 0.008 * c.inlineStyle),
        ({ contract: c }) => `${c.inlineStyle} inline styles, ${c.slotReach} slot reaches, ${c.classCalc} calc in a class`],
      ['3e', 'Size of a props type', 5, ({ props: p }) => 2.5 * (1 - Math.min(1, p.overFifteen / 25)) + 2.5 * (1 - Math.min(1, p.overFourBooleans / 12)),
        ({ props: p }) => `${p.overFifteen} over 15 props, ${p.overFourBooleans} over 4 booleans, of ${p.types}`],
    ],
  },
  {
    id: 'tokens',
    name: 'Tokens, styling and accessibility',
    metrics: [
      ['4a', 'Contrast', 5, ({ contrast: c }) => (c.passes ? 4.5 : 0) + 0.5 * clamp((c.weakestApca - 30) / 15, 0, 1),
        ({ contrast: c }) => `${yes(c.passes)}, weakest text Lc ${round(c.weakestApca)}`],
      ['4b', 'Colour by role', 2.5, ({ tokens }) => decay(2.5, 0.2, tokens.violations), ({ tokens }) => count(tokens.violations, 'violation')],
      ['4c', 'Type by role', 2.5, ({ typeRoles: t }) => decay(2.5, 0.006, t.listed + 2 * t.pending), ({ typeRoles: t }) => `${t.listed} exceptions, ${t.pending} pending`],
      ['4d', 'Generated files in step', 1, ({ sync }) => 0.25 * [sync.tokens, sync.designTokens, sync.ansi, sync.fonts].filter(Boolean).length,
        ({ sync: s }) => `tokens ${yes(s.tokens)}, design tokens ${yes(s.designTokens)}, ansi ${yes(s.ansi)}, fonts ${yes(s.fonts)}`],
      ['4e', 'Styling outside components', 5, ({ css }) => 2 * (1 - Math.min(1, css.styles / 20)) + 3 * (1 - Math.min(1, css.prose / 455)),
        ({ css }) => `styles.css ${css.styles}, prose.css ${css.prose} declarations`],
    ],
  },
  {
    id: 'architecture',
    name: 'Architecture and bundles',
    metrics: [
      ['5a', 'Import graph', 5, ({ graph: g }) =>
        (g.importGraph ? 2 : 0) + (g.clientMismatches === 0 ? 1.5 : 0) + (g.valueCycles === 0 ? 1 : 0) + decay(0.5, 0.5, g.typeCycles),
        ({ graph: g }) => `consumers ${yes(g.importGraph)}, ${g.clientMismatches} client mismatches, ${count(g.valueCycles, 'value cycle')}, ${count(g.typeCycles, 'type cycle')}`],
      ['5b', 'Component size', 2, ({ components: c }) => 2 * Math.exp(-0.12 * c.overFiveHundred - (0.05 * Math.max(0, c.longest - 1000)) / 500),
        ({ components: c }) => `${c.overFiveHundred} over 500 lines, longest ${c.longest}`],
      ['5c', 'Complexity', 2, ({ complexity }) => decay(2, 0.05, complexity.overTwentyFive), ({ complexity: c }) => `${c.overTwentyFive} of ${c.functions} functions over 25`],
      ['5d', 'Dependencies and dead code', 2, ({ dead }) => (dead.dependenciesClean ? 1 : 0) + decay(1, 0.015, dead.symbols),
        ({ dead }) => `dependencies ${yes(dead.dependenciesClean)}, ${dead.symbols} unused internal exports`],
      ['5e', 'Bundle size', 2, ({ bundle: b }) => 1.5 * share(b.withinTarget, b.cases) + decay(0.5, 0.3, b.largeChunks),
        ({ bundle: b }) => `${b.withinTarget}/${b.cases} imports in target, ${count(b.largeChunks, 'module')} over ${LARGE_CHUNK_KB} KB`],
    ],
  },
  {
    id: 'docs',
    name: 'Docs, previews and governance',
    metrics: [
      ['6a', 'Component comments', 2, ({ docs: d }) => 2 * share(d.documented.passing, d.documented.total), ({ docs: d }) => outOf(d.documented)],
      ['6b', 'Story documentation', 3, ({ docs: d }) => 3 * share(d.stories.passing, d.stories.total), ({ docs: d }) => outOf(d.stories)],
      ['6c', 'Previews, references and snippets', 3, ({ docs: d }) => (d.previews ? 1.5 : 0) + (d.references ? 1 : 0) + (d.snippets ? 0.5 : 0),
        ({ docs: d }) => `previews ${yes(d.previews)}, references ${yes(d.references)}, snippets ${yes(d.snippets)}`],
      ['6d', 'Governance', 2, ({ docs: d }) => (d.governance ? 1 : 0) + [d.visualCoverage, d.skills, d.referenceMaterial].filter(Boolean).length / 3,
        ({ docs: d }) => `governance ${yes(d.governance)}, visual coverage ${yes(d.visualCoverage)}, skills ${yes(d.skills)}, reference material ${yes(d.referenceMaterial)}`],
    ],
  },
].map((pillar) => ({ ...pillar, metrics: pillar.metrics.map(metric) }));

/** The one metric no pull request runs. It belongs to the first pillar, and only `full` counts it. */
export const MUTATION = metric(['1e', 'Mutants killed', 6, ({ mutation: m }) => 6 * clamp((killRate(m) - 50) / 35, 0, 1),
  ({ mutation: m }) => `${m.killed}/${m.valid}, ${round(killRate(m))}%`]);

export const killRate = ({ killed, valid }) => (valid === 0 ? 0 : (100 * killed) / valid);

/** What must hold for a score of 60 or more. */
export const CAPS = [
  { id: 'typecheck', label: 'type errors', broken: (m) => m.types.errors > 0 },
  { id: 'eslint', label: 'ESLint errors', broken: (m) => m.lint.errors > 0 },
  { id: 'contrast', label: 'contrast below its minimum', broken: (m) => !m.contrast.passes },
  { id: 'tokens', label: 'a colour not addressed by role', broken: (m) => m.tokens.violations > 0 },
  { id: 'import-graph', label: 'an import reaches what it must not', broken: (m) => !m.graph.importGraph },
  { id: 'client-boundary', label: "'use client' missing or not needed", broken: (m) => m.graph.clientMismatches > 0 },
  { id: 'value-cycles', label: 'modules import each other at run time', broken: (m) => m.graph.valueCycles > 0 },
];

/** A measurement that is missing or not a number would score as something. Refuse it instead. */
function assertMeasured(value, at = 'measurements') {
  if (typeof value === 'boolean') return;
  if (typeof value === 'number') {
    if (!Number.isFinite(value) || value < 0) throw new Error(`${at} is ${value}`);
    return;
  }
  if (value === null || typeof value !== 'object') throw new Error(`${at} was not measured`);
  for (const [key, inner] of Object.entries(value)) assertMeasured(inner, `${at}.${key}`);
}

/** The measurements, refusing by name a key that is not there: `undefined > 0` is false, so a cap would hold. */
function strict(value, at = 'measurements') {
  if (value === null || typeof value !== 'object') return value;
  return new Proxy(value, {
    get(target, key) {
      if (typeof key === 'string' && !Object.hasOwn(target, key)) throw new Error(`${at}.${key} was not measured`);
      return strict(target[key], `${at}.${String(key)}`);
    },
  });
}

function earn(metricOf, measurements) {
  const earned = metricOf.earn(measurements);
  if (!Number.isFinite(earned)) throw new Error(`${metricOf.id} ${metricOf.label} did not come to a number: a measurement is missing`);
  return earned;
}

/** The total from pillars of `{ id, earned, max }`: scaled to 100, dragged, then capped. */
export function total(pillars, capped) {
  const earned = pillars.reduce((sum, p) => sum + p.earned, 0);
  const max = pillars.reduce((sum, p) => sum + p.max, 0);
  const raw = (100 * earned) / max;
  const weakest = pillars.reduce((low, p) => (p.earned / p.max < low.earned / low.max ? p : low));
  const percent = (100 * weakest.earned) / weakest.max;
  const drag = DRAG_RATE * Math.max(0, DRAG_FLOOR - percent);
  const balanced = Math.max(0, raw - drag);
  return {
    score: round(capped ? Math.min(HARD_CAP, balanced) : balanced),
    raw: round(raw),
    drag: round(drag),
    earned: round(earned),
    max,
    weakest: { pillar: weakest.id, percent: round(percent) },
  };
}

/**
 * The report. `mutation` is `{ killed, valid, commit }`, or a sentence saying why there is none.
 */
export function score(measurements, mutation = 'no mutation report') {
  assertMeasured(measurements);
  const measured = strict(measurements);
  const caps = CAPS.map(({ id, label, broken }) => ({ id, label, broken: broken(measured) }));
  const capped = caps.some((cap) => cap.broken);

  const exact = PILLARS.map(({ id, name, metrics }) => {
    const rows = metrics.map((m) => ({ id: m.id, label: m.label, earned: earn(m, measured), max: m.max, detail: m.detail(measured) }));
    return { id, name, earned: rows.reduce((sum, r) => sum + r.earned, 0), max: rows.reduce((sum, r) => sum + r.max, 0), metrics: rows };
  });

  let full = null;
  if (typeof mutation !== 'string') {
    assertMeasured({ killed: mutation.killed, valid: mutation.valid }, 'mutation');
    const earned = earn(MUTATION, { mutation });
    const withMutation = exact.map((p) => (p.id === 'correctness' ? { ...p, earned: p.earned + earned, max: p.max + MUTATION.max } : p));
    full = {
      ...total(withMutation, capped),
      mutation: { id: MUTATION.id, label: MUTATION.label, earned: round(earned), max: MUTATION.max, detail: MUTATION.detail({ mutation }), commit: mutation.commit ?? null },
    };
  }

  return {
    formula: FORMULA,
    live: total(exact, capped),
    full,
    fullMissing: full ? null : mutation,
    caps,
    pillars: exact.map((p) => ({
      ...p,
      earned: round(p.earned),
      percent: round((100 * p.earned) / p.max),
      metrics: p.metrics.map((r) => ({ ...r, earned: round(r.earned) })),
    })),
    measurements,
  };
}

/** Keys sorted at every depth, so the order a collector happened to finish in is not in the bytes. */
export function serialise(report) {
  const sorted = (value) => {
    if (Array.isArray(value)) return value.map(sorted);
    if (value === null || typeof value !== 'object') return value;
    return Object.fromEntries(Object.keys(value).sort().map((key) => [key, sorted(value[key])]));
  };
  return `${JSON.stringify(sorted(report), null, 2)}\n`;
}

/**
 * Mutants killed across Stryker's reports, or a sentence saying why they cannot be used. A run over one module is a
 * complete report of that module only, so every module in `expected` has to be there. The first report to have a file
 * is the one that counts for it.
 */
export function mutationFrom(reports, expected, commit = null) {
  const byFile = new Map();
  for (const report of reports) {
    for (const [file, { mutants }] of Object.entries(report.files)) if (!byFile.has(file)) byFile.set(file, mutants);
  }
  if (byFile.size === 0) return 'no mutation report';
  const missing = expected.filter((file) => !byFile.has(file));
  if (missing.length) return `the mutation report covers ${expected.length - missing.length} of ${expected.length} modules`;
  const statuses = expected.flatMap((file) => byFile.get(file).map((mutant) => mutant.status));
  const killed = statuses.filter((s) => s === 'Killed' || s === 'Timeout').length;
  const valid = killed + statuses.filter((s) => s === 'Survived' || s === 'NoCoverage').length;
  return valid === 0 ? 'the mutation report has no mutants that count' : { killed, valid, commit };
}

/** What moved between two reports: the totals, every pillar, and only the metrics that changed. */
export function compare(base, head) {
  const change = (before, after) => ({ before, after, delta: round(after - before) });
  const basePillars = new Map(base.pillars.map((p) => [p.id, p]));
  // Mutants killed are in `full` alone, so they are compared only when both reports have it.
  const metricsOf = (report) => [...report.pillars.flatMap((p) => p.metrics), ...(base.full && head.full ? [report.full.mutation] : [])];
  const baseMetrics = new Map(metricsOf(base).map((m) => [m.id, m]));
  const brokenIn = (report) => new Set(report.caps.filter((c) => c.broken).map((c) => c.id));
  const [before, after] = [brokenIn(base), brokenIn(head)];
  return {
    comparable: base.formula === head.formula,
    live: change(base.live.score, head.live.score),
    full: base.full && head.full ? change(base.full.score, head.full.score) : null,
    pillars: head.pillars
      .filter((p) => basePillars.has(p.id))
      .map((p) => ({ id: p.id, name: p.name, max: p.max, ...change(basePillars.get(p.id).earned, p.earned) })),
    // By what was measured as well as by points: a change too small to move the second decimal is still a change.
    metrics: metricsOf(head)
      .filter((m) => baseMetrics.has(m.id) && (baseMetrics.get(m.id).earned !== m.earned || baseMetrics.get(m.id).detail !== m.detail))
      .map((m) => ({ id: m.id, label: m.label, ...change(baseMetrics.get(m.id).earned, m.earned), detailBefore: baseMetrics.get(m.id).detail, detailAfter: m.detail })),
    capsBroken: [...after].filter((id) => !before.has(id)),
    capsMended: [...before].filter((id) => !after.has(id)),
  };
}

const points = (n) => n.toFixed(2);
const signed = (n) => (n === 0 ? '0.00' : `${n > 0 ? '+' : '−'}${Math.abs(n).toFixed(2)}`);

/** A Markdown table, padded so it also reads as text in a terminal. Columns in `right` are right-aligned. */
function table(head, rows, right = []) {
  const all = [head, ...rows].map((row) => row.map((cell) => String(cell).replaceAll('|', '\\|')));
  const widths = head.map((_, i) => Math.max(3, ...all.map((row) => row[i].length)));
  const line = (cells) => `| ${cells.map((c, i) => (right.includes(i) ? c.padStart(widths[i]) : c.padEnd(widths[i]))).join(' | ')} |`;
  const rule = `| ${widths.map((w, i) => (right.includes(i) ? `${'-'.repeat(w - 1)}:` : '-'.repeat(w))).join(' | ')} |`;
  return [line(all[0]), rule, ...all.slice(1).map(line)].join('\n');
}

export function renderReport(report) {
  const { live, full, caps, pillars } = report;
  const nameOf = (id) => pillars.find((p) => p.id === id).name;
  const broken = caps.filter((c) => c.broken);
  const workings = (t) =>
    `${points(t.earned)} of ${t.max} points is ${points(t.raw)}` +
    (t.drag ? `, less ${points(t.drag)} because ${nameOf(t.weakest.pillar)} is at ${points(t.weakest.percent)}%` : '') +
    (broken.length ? `, held to ${HARD_CAP}` : '');
  return [
    `## DS-Score ${points(live.score)} / 100`,
    '',
    `Live: ${workings(live)}. Evidence, not a gate.`,
    full
      ? `Full, with mutation testing: **${points(full.score)}**. ${workings(full)}. ${full.mutation.detail} mutants killed, measured at ${full.mutation.commit?.slice(0, 12) ?? 'a commit the report does not name'}.`
      : `Full, with mutation testing: not scored, ${report.fullMissing}.`,
    broken.length ? `\n**${count(broken.length, 'integrity cap')} broken:** ${broken.map((c) => `${c.id} (${c.label})`).join(', ')}.` : `Integrity caps: all ${caps.length} hold.`,
    '',
    table(['Pillar', 'Points', 'Of', '%'], pillars.map((p) => [p.name, points(p.earned), p.max, points(p.percent)]), [1, 2, 3]),
    '',
    table(
      ['', 'Metric', 'Points', 'Of', 'Measured'],
      pillars.flatMap((p) => p.metrics.map((m) => [m.id, m.label, points(m.earned), m.max, m.detail])),
      [2, 3],
    ),
    '',
  ].join('\n');
}

export function renderComparison(delta) {
  const row = (d) => [points(d.before), points(d.after), signed(d.delta)];
  const lines = [`### Against the base: ${points(delta.live.before)} → ${points(delta.live.after)} (${signed(delta.live.delta)})`, ''];
  if (!delta.comparable) lines.push('The formula changed between the two, so the difference is not only the code.', '');
  if (delta.capsBroken.length) lines.push(`**Newly broken caps:** ${delta.capsBroken.join(', ')}.`, '');
  if (delta.capsMended.length) lines.push(`Caps that hold again: ${delta.capsMended.join(', ')}.`, '');
  if (delta.full) lines.push(`Full: ${row(delta.full).slice(0, 2).join(' → ')} (${signed(delta.full.delta)}).`, '');
  lines.push(table(['Pillar', 'Base', 'Head', 'Change'], delta.pillars.map((p) => [p.name, ...row(p)]), [1, 2, 3]), '');
  if (delta.metrics.length) {
    const moved = (m) => (m.detailBefore === m.detailAfter ? m.detailAfter : `${m.detailBefore} → ${m.detailAfter}`);
    lines.push(table(['', 'Metric', 'Base', 'Head', 'Change', 'Measured'], delta.metrics.map((m) => [m.id, m.label, ...row(m), moved(m)]), [2, 3, 4]), '');
  } else {
    lines.push('No metric changed.', '');
  }
  return lines.join('\n');
}
