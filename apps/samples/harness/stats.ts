/**
 * What a set of verdicts says, and how sure it can be.
 *
 * - Win rate per variant over paired trials, with a Wilson 95% interval, which
 *   behaves at small counts where the normal approximation does not.
 * - Side bias: how often the left pane was chosen. Over paired trials it should
 *   sit near a half; over control trials (one variant on both sides) anything
 *   but a half is preference for a position, not a design.
 * - Bradley–Terry strengths when there are more than two variants, so a ranking
 *   can come from pairwise trials without every pair being decisive.
 */

export interface Side {
  variant: string;
}

export interface Verdict {
  sample: string;
  level: string;
  width: number;
  control: boolean;
  left: Side;
  right: Side;
  choice: 'left' | 'right';
  criteria?: Record<string, 'left' | 'right' | 'same'>;
}

export interface Interval {
  rate: number;
  low: number;
  high: number;
  n: number;
}

export function wilson(successes: number, n: number, z = 1.96): Interval {
  if (n === 0) return { rate: 0, low: 0, high: 1, n };
  const p = successes / n;
  const denom = 1 + (z * z) / n;
  const centre = (p + (z * z) / (2 * n)) / denom;
  const half = (z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / denom;
  return { rate: p, low: Math.max(0, centre - half), high: Math.min(1, centre + half), n };
}

export const winner = (v: Verdict) => (v.choice === 'left' ? v.left.variant : v.right.variant);

/**
 * Bradley–Terry strengths by the minorisation–maximisation iteration (Hunter
 * 2004), normalised to sum to the number of variants. A variant that never wins
 * or never loses has no finite strength; a small prior (half a win against
 * every other variant) keeps every strength finite and positive.
 */
export function bradleyTerry(verdicts: readonly Verdict[], variants: readonly string[], iterations = 200): Record<string, number> {
  const games = new Map<string, number>();
  const key = (a: string, b: string) => (a < b ? `${a}\u0000${b}` : `${b}\u0000${a}`);
  const wins = new Map<string, number>(variants.map((v) => [v, (variants.length - 1) * 0.5]));
  for (const a of variants) for (const b of variants) if (a < b) games.set(key(a, b), 1);
  for (const v of verdicts.filter((x) => !x.control)) {
    const w = winner(v);
    wins.set(w, (wins.get(w) ?? 0) + 1);
    const k = key(v.left.variant, v.right.variant);
    games.set(k, (games.get(k) ?? 0) + 1);
  }
  let strength = Object.fromEntries(variants.map((v) => [v, 1])) as Record<string, number>;
  for (let i = 0; i < iterations; i++) {
    const next = Object.fromEntries(
      variants.map((a) => {
        const denom = variants
          .filter((b) => b !== a)
          .reduce((sum, b) => sum + (games.get(key(a, b)) ?? 0) / (strength[a]! + strength[b]!), 0);
        return [a, (wins.get(a) ?? 0) / denom];
      }),
    ) as Record<string, number>;
    const total = Object.values(next).reduce((s, x) => s + x, 0);
    strength = Object.fromEntries(variants.map((v) => [v, (next[v]! * variants.length) / total]));
  }
  return strength;
}

export interface Summary {
  trials: number;
  paired: number;
  controls: number;
  winRate: Record<string, Interval>;
  pairwise: { a: string; b: string; aWins: Interval }[];
  leftPaired: Interval;
  leftControls: Interval;
  strength: Record<string, number>;
  bySample: Record<string, Record<string, Interval>>;
}

function winRates(verdicts: readonly Verdict[], variants: readonly string[]): Record<string, Interval> {
  return Object.fromEntries(
    variants.map((id) => {
      const shown = verdicts.filter((v) => v.left.variant === id || v.right.variant === id);
      return [id, wilson(shown.filter((v) => winner(v) === id).length, shown.length)];
    }),
  );
}

export function summarise(verdicts: readonly Verdict[], variants: readonly string[]): Summary {
  const paired = verdicts.filter((v) => !v.control);
  const controls = verdicts.filter((v) => v.control);
  const pairs = variants.flatMap((a, i) => variants.slice(i + 1).map((b) => [a, b] as const));
  const samples = [...new Set(paired.map((v) => v.sample))];
  return {
    trials: verdicts.length,
    paired: paired.length,
    controls: controls.length,
    winRate: winRates(paired, variants),
    pairwise: pairs.map(([a, b]) => {
      const games = paired.filter((v) => [v.left.variant, v.right.variant].sort().join() === [a, b].sort().join());
      return { a, b, aWins: wilson(games.filter((v) => winner(v) === a).length, games.length) };
    }),
    leftPaired: wilson(paired.filter((v) => v.choice === 'left').length, paired.length),
    leftControls: wilson(controls.filter((v) => v.choice === 'left').length, controls.length),
    strength: bradleyTerry(paired, variants),
    bySample: Object.fromEntries(samples.map((s) => [s, winRates(paired.filter((v) => v.sample === s), variants)])),
  };
}
