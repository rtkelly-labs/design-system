/**
 * This oracle owns the promise that a short number label is the value, rounded,
 * in the unit a person would say it in, checked on every label `formatMetric`
 * and `formatServiceCount` return. It owns both, in `src/lib/timeSeries.ts` and
 * `src/lib/serviceGraph.ts`.
 *
 * ```ts
 * formatMetric(1234) // → '1.23k'
 * formatMetric(999_500) // → '1M', and never '1000k'
 * formatServiceCount(34_567) // → '35k'
 * formatServiceCount(999_999) // → '1M'
 * ```
 *
 * 999,500 is under a million, so is its unit `k`? In thousands it is 999.5, and
 * the label has room for `1000`. `1000k` is a million, written so that it looks
 * smaller than the `1M` beside it.
 *
 * Two parts make a label. The *digits* say how finely the value is rounded:
 * "three significant digits" for a metric; for a count, one decimal under ten
 * and none from ten, as in `1.2k` and `34k`. The *unit* is the step of a
 * thousand the digits are counted in, and it depends on the digits: rounding
 * can carry a value over the edge of its unit.
 *
 * For every value, the label is the value rounded to its digits, without
 * trailing zeros. When this breaks, a chart states a number it was not given.
 *
 * For every value, the number in the label is under 1000 while there is a
 * larger unit: "the unit is chosen after rounding, so a value that would round
 * up to the base moves to the next unit". The top unit has nothing above it,
 * and holds whatever is left. When this breaks, two neighbours on an axis read
 * `1000k` and `1M`.
 *
 * The model works on whole numbers, digit by digit, so no fraction is lost
 * before it is rounded. Histories are digits and a power of ten, with values
 * just under each step made on purpose, since a random value is rarely there.
 *
 * Limits. A value exactly half-way between two labels may take either. Counts
 * are whole and not negative. Metrics are from a millionth to 10^14; smaller
 * ones are written with an exponent. `—` for a value that is no number is in
 * the example tests. `formatTraceTokens` is not here: it keeps a decimal above
 * ten million (`13.1M`), and nothing says which of the two is meant.
 */
import { differs, oracleProperty, pass } from '@tanstack/oracles';
import fc from 'fast-check';
import { formatServiceCount } from './serviceGraph';
import { formatMetric } from './timeSeries';

const AUTHORITY =
  'src/lib/units.ts, formatBytes: "The unit is chosen *after* rounding, so a value that would round up to the base moves to the next unit". ' +
  'That it holds for these labels too is proposed, 2026-12-28, for Ryan Kelly (GitHub rtkelly13) to confirm.';

/** What a formatter gives a value, or what it threw. */
function labelled(format: (value: number) => string, value: number): string {
  try {
    return format(value);
  } catch (error) {
    return `threw ${String(error)}`;
  }
}

/** `value / step` to the nearest whole number; both neighbours when it is half-way. */
function nearest(value: number, step: number): number[] {
  const below = Math.floor(value / step);
  const over = value - below * step;
  if (2 * over === step) return [below, below + 1];
  return [2 * over < step ? below : below + 1];
}

/** A whole number of `10^power`, in the largest unit it fills. Written through its decimal digits, never by dividing. */
function inUnit(digits: number, power: number, units: ReadonlyArray<readonly [name: string, power: number]>): string {
  if (digits === 0) return '0';
  const size = String(digits).length - 1 + power;
  const [name, unit] = units.filter(([, of]) => size >= of).at(-1) ?? units[0]!;
  return `${Number(`${digits}e${power - unit}`)}${name}`;
}

// ── A metric: three significant digits ──────────────────────────────────────

interface Metric {
  digits: number;
  power: number;
  negative: boolean;
}

function metricLabels({ digits, power, negative }: Metric): string[] {
  const spare = Math.max(0, String(digits).length - 3);
  return nearest(digits, 10 ** spare).map((rounded) => (negative && digits > 0 ? '-' : '') + inUnit(rounded, power + spare, [['', 0], ['k', 3], ['M', 6], ['G', 9]]));
}

/** Just under a step of a thousand: 9995 to 9999 tenths, and the like. */
const justUnder = (digits: number) => 99_950 + (digits % 50);

oracleProperty({
  id: 'metric-label',
  owns: ['src/lib/timeSeries.ts#formatMetric'],
  law: {
    statement: 'For every value, formatMetric gives it rounded to three significant digits, in the largest unit the rounded value fills.',
    authority: `src/lib/timeSeries.ts, formatMetric: "a compact value label, three significant digits". ${AUTHORITY}`,
    limits: 'Values from 10^-6 to 10^14, either way at an exact half.',
  },
  histories: {
    arbitrary: fc.record({ digits: fc.integer({ min: 0, max: 99_999 }), power: fc.integer({ min: -6, max: 9 }), negative: fc.boolean() }),
    states: ['rounds up into k', 'rounds up into M', 'rounds up into G', 'past the last unit', 'under one', 'negative'],
    runs: 300,
    fixedSeeds: [1],
    constructed: [
      { name: 'just under 1k', enters: ['rounds up into k'], build: (base) => ({ digits: justUnder(base.digits), power: -2, negative: false }) },
      { name: 'just under 1M', enters: ['rounds up into M'], build: (base) => ({ digits: justUnder(base.digits), power: 1, negative: false }) },
      { name: 'just under 1G', enters: ['rounds up into G'], build: (base) => ({ digits: justUnder(base.digits), power: 4, negative: false }) },
      { name: 'just under -1k', enters: ['rounds up into k', 'negative'], build: (base) => ({ digits: justUnder(base.digits), power: -2, negative: true }) },
      { name: 'thousands of G', enters: ['past the last unit'], build: (base) => ({ digits: 10_000 + (base.digits % 90_000), power: 9, negative: false }) },
      { name: 'a small fraction', enters: ['under one'], build: (base) => ({ digits: 1 + (base.digits % 999), power: -5, negative: base.negative }) },
    ],
    fixed: [
      { name: 'zero', history: { digits: 0, power: 0, negative: false } },
      { name: 'exactly a thousand', history: { digits: 1000, power: 0, negative: false } },
      { name: 'exactly a million', history: { digits: 1000, power: 3, negative: false } },
      { name: 'exactly a billion', history: { digits: 1000, power: 6, negative: false } },
      { name: 'the last before 1k', history: { digits: 999, power: 0, negative: false } },
    ],
  },
  resolve: (metric) => ({ ...metric, value: Number(`${metric.negative ? '-' : ''}${metric.digits}e${metric.power}`) }),
  model: metricLabels,
  reached: function* ({ digits, power, negative }) {
    const value = digits * 10 ** power;
    for (const [unit, step] of [['k', 1e3], ['M', 1e6], ['G', 1e9]] as const) if (value < step && value >= step * 0.9995) yield `rounds up into ${unit}` as const;
    if (value >= 1e12) yield 'past the last unit';
    if (value > 0 && value < 0.1) yield 'under one';
    if (negative && digits > 0) yield 'negative';
  },
  driver: ({ value }, observe) => observe('label', labelled(formatMetric, value)),
  check: (_metric, observations, expected) => {
    const label = observations.find((o) => o.checkpoint === 'label')?.value as string;
    return expected.includes(label) ? pass : (differs('label', 'rounded, then given its unit', label, expected.join(' or ')) ?? pass);
  },
  calibrations: [
    { name: '1000k', law: 'rounded, then given its unit', history: { constructed: 'just under 1M' }, corrupt: (trace) => trace.map((o) => ({ ...o, value: '1000k' })) },
    { name: 'the sign lost', law: 'rounded, then given its unit', history: { constructed: 'just under -1k' }, corrupt: (trace) => trace.map((o) => ({ ...o, value: String(o.value).replace('-', '') })) },
  ],
});

// ── A count: one decimal under ten, none from ten ───────────────────────────

/** Every label a count may have: in the first unit whose rounded number is under 1000, or the last. */
function countLabels(count: number): string[] {
  const units = [['', 1], ['k', 1e3], ['M', 1e6]] as const;
  const inEach = units.map(([name, unit]) => {
    const tenths = unit === 1 ? [count * 10] : nearest(count * 10, unit);
    return tenths.flatMap((tenth) => (tenth < 100 ? [tenth] : nearest(count, unit).map((whole) => whole * 10))).map((tenth) => ({ under: tenth < 10_000, label: `${tenth / 10}${name}` }));
  });
  // Half-way, one rounding may stay in the unit and the other leave it for the next.
  const labels: string[] = [];
  for (const [at, options] of inEach.entries()) {
    const last = at === inEach.length - 1;
    labels.push(...options.filter(({ under }) => under || last).map(({ label }) => label));
    if (last || options.every(({ under }) => under)) break;
  }
  return [...new Set(labels)];
}

oracleProperty({
  id: 'count-label',
  owns: ['src/lib/serviceGraph.ts#formatServiceCount'],
  law: {
    statement: 'For every whole count, formatServiceCount gives it to one decimal under ten and none from ten, in the first unit in which the rounded number is under 1000, or in M.',
    authority: `src/lib/serviceGraph.ts: "\`950\`, \`1.2k\`, \`34k\`, \`1.5M\`". ${AUTHORITY}`,
    limits: 'Whole counts up to 10^9, either way at an exact half.',
  },
  histories: {
    arbitrary: fc.record({ digits: fc.integer({ min: 0, max: 99_999 }), power: fc.integer({ min: 0, max: 4 }) }),
    states: ['rounds up to ten', 'rounds up into M', 'a decimal in M'],
    runs: 300,
    fixedSeeds: [1],
    constructed: [
      { name: 'just under 10k', enters: ['rounds up to ten'], build: (base) => ({ digits: 9_951 + (base.digits % 49), power: 0 }) },
      { name: 'just under 1M', enters: ['rounds up into M'], build: (base) => ({ digits: 99_951 + (base.digits % 49), power: 1 }) },
      { name: 'a few million', enters: ['a decimal in M'], build: (base) => ({ digits: 110 + (base.digits % 870), power: 4 }) },
      { name: 'just under 10M', enters: ['rounds up to ten'], build: (base) => ({ digits: 9_951 + (base.digits % 49), power: 3 }) },
    ],
    fixed: [
      { name: 'zero', history: { digits: 0, power: 0 } },
      { name: 'the last without a unit', history: { digits: 999, power: 0 } },
      { name: 'the first with one', history: { digits: 1000, power: 0 } },
      { name: 'the last of the k', history: { digits: 99_949, power: 1 } },
    ],
  },
  resolve: ({ digits, power }) => digits * 10 ** power,
  model: countLabels,
  reached: function* (count) {
    if ((count > 9_950 && count < 10_000) || (count > 9_950_000 && count < 10_000_000)) yield 'rounds up to ten';
    if (count > 999_500 && count < 1_000_000) yield 'rounds up into M';
    if (count >= 1_050_000 && count < 9_950_000) yield 'a decimal in M';
  },
  driver: (count, observe) => observe('label', labelled(formatServiceCount, count)),
  check: (_count, observations, expected) => {
    const label = observations.find((o) => o.checkpoint === 'label')?.value as string;
    return expected.includes(label) ? pass : (differs('label', 'rounded, then given its unit', label, expected.join(' or ')) ?? pass);
  },
  calibrations: [
    { name: '1000k', law: 'rounded, then given its unit', history: { constructed: 'just under 1M' }, corrupt: (trace) => trace.map((o) => ({ ...o, value: '1000k' })) },
    { name: 'the wrong unit', law: 'rounded, then given its unit', history: { constructed: 'a few million' }, corrupt: (trace) => trace.map((o) => ({ ...o, value: String(o.value).replace('M', 'k') })) },
  ],
});
