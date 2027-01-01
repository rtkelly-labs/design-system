import type { LatencyPoint, PipelineItem, TimeSeries } from '@rtkelly-labs/design-system';

/** What the three components on the cube show. Fixed, so every render draws the same. */

const END = Date.UTC(2026, 9, 22, 14, 0);
const HOUR = 60 * 60_000;
export const RANGE = { from: END - HOUR, to: END };

/** The system's own way from a drawing to a release: once for slate, once for paper. */
export const STAGES: PipelineItem[] = [
  { id: 'write', title: 'Write', state: 'done' },
  {
    id: 'themes',
    branches: [
      { id: 'slate', title: 'Slate', stages: [{ id: 'slate-draw', title: 'Draw', state: 'done' }, { id: 'slate-check', title: 'Check', state: 'done' }] },
      { id: 'paper', title: 'Paper', stages: [{ id: 'paper-draw', title: 'Draw', state: 'done' }, { id: 'paper-check', title: 'Check', state: 'done' }] },
    ],
  },
  { id: 'release', title: 'Release', state: 'waiting' },
];

/** Three bands that swell in turn. */
const band = (id: string, label: string, base: number, swell: number, start: number): TimeSeries => ({
  id,
  label,
  points: Array.from({ length: 25 }, (_, i) => {
    const turn = i / 24;
    return [RANGE.from + turn * HOUR, Math.round(base + swell * Math.sin(turn * Math.PI * 2 + start) + (swell / 2) * Math.sin(turn * 9 + start))] as const;
  }),
});
export const BANDS = [band('docs', 'Docs', 40, 14, 0), band('components', 'Components', 34, 12, 1.6), band('examples', 'Examples', 28, 14, 3.1)];

/** A skyline of requests: two busy spells, the second the taller. */
function skyline(): LatencyPoint[] {
  let seed = 77;
  const next = () => (seed = (seed * 16_807) % 2_147_483_647) / 2_147_483_647;
  return Array.from({ length: 5000 }, () => {
    const at = next();
    const spell = 3.2 * Math.exp(-(((at - 0.62) / 0.13) ** 2)) + 1.4 * Math.exp(-(((at - 0.25) / 0.09) ** 2));
    const noise = next() + next() + next() - 1.5;
    return { time: RANGE.from + at * HOUR, value: 30 * Math.exp(spell * (0.35 + 0.65 * next()) + noise * 0.7) };
  });
}
export const REQUESTS = skyline();
