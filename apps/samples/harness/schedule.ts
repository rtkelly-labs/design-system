/**
 * The trial queue for one session.
 *
 * Every unordered pair of variants is shown for every sample × level × width,
 * `repeats` times, each time with the sides drawn afresh; then `controls` adds
 * trials that show one variant on both sides. The whole queue is shuffled.
 *
 * Randomness is the harness's, never the page's (the samples render from fixed
 * seeds and must stay deterministic), and it is injected so tests can fix it.
 */

import { randomInt } from 'node:crypto';
import type { Experiment } from './experiment.ts';

export interface Trial {
  id: number;
  sample: string;
  level: string;
  width: number;
  left: string;
  right: string;
  control: boolean;
}

/** An integer in [0, n). */
export type Random = (n: number) => number;

export const cryptoRandom: Random = (n) => randomInt(n);

export function shuffle<T>(items: readonly T[], random: Random): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = random(i + 1);
    [out[i], out[j]] = [out[j] as T, out[i] as T];
  }
  return out;
}

export function schedule(experiment: Experiment, random: Random = cryptoRandom): Trial[] {
  const ids = experiment.variants.map((v) => v.id);
  const pairs = ids.flatMap((a, i) => ids.slice(i + 1).map((b) => [a, b] as const));
  const views = experiment.samples.flatMap((sample) =>
    experiment.levels.flatMap((level) => experiment.widths.map((width) => ({ sample, level, width }))),
  );
  const paired = views.flatMap((view) =>
    pairs.flatMap(([a, b]) =>
      Array.from({ length: experiment.repeats }, () => {
        const [left, right] = random(2) === 0 ? [a, b] : [b, a];
        return { ...view, left, right, control: false };
      }),
    ),
  );
  const controlCount = Math.round(paired.length * experiment.controls);
  const controls = Array.from({ length: controlCount }, () => {
    const view = views[random(views.length)]!;
    const id = ids[random(ids.length)]!;
    return { ...view, left: id, right: id, control: true };
  });
  return shuffle([...paired, ...controls], random).map((trial, id) => ({ id, ...trial }));
}
