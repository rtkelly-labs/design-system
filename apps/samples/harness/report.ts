/**
 * `pnpm report <experiment.json>`: what the verdicts say so far.
 */

import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import type { Experiment } from './experiment.ts';
import { summarise } from './stats.ts';
import type { Interval, Verdict } from './stats.ts';

const pct = (x: number) => `${Math.round(x * 100)}%`;
const interval = (i: Interval) => (i.n === 0 ? 'no trials' : `${pct(i.rate)}  [${pct(i.low)}–${pct(i.high)}]  n=${i.n}`);

export function readVerdicts(file: string): Verdict[] {
  if (!existsSync(file)) return [];
  return readFileSync(file, 'utf8')
    .split('\n')
    .filter((line) => line.trim() !== '')
    .map((line, i) => {
      try {
        return JSON.parse(line) as Verdict;
      } catch {
        throw new Error(`${file}:${i + 1}: not a JSON line`);
      }
    });
}

export function report(experiment: Experiment, repo: string): string {
  const file = path.join(repo, 'results', `${experiment.id}.jsonl`);
  const all = readVerdicts(file);
  const ids = experiment.variants.map((v) => v.id);
  const known = all.filter((v) => ids.includes(v.left.variant) && ids.includes(v.right.variant));
  const s = summarise(known, ids);
  const lines = [
    `${experiment.id}: ${experiment.question}`,
    `${s.trials} verdicts (${s.paired} paired, ${s.controls} controls) from ${path.relative(repo, file)}`,
  ];
  if (known.length < all.length) {
    lines.push(`${all.length - known.length} verdicts name variants no longer in the manifest and are left out`);
  }
  lines.push('', 'Win rate, paired trials (95% Wilson interval)');
  for (const id of ids) lines.push(`  ${id.padEnd(16)} ${interval(s.winRate[id]!)}`);
  if (ids.length > 2) {
    lines.push('', 'Bradley–Terry strength (1 = average)');
    for (const id of [...ids].sort((a, b) => s.strength[b]! - s.strength[a]!)) {
      lines.push(`  ${id.padEnd(16)} ${s.strength[id]!.toFixed(2)}`);
    }
  }
  lines.push('', 'Head to head');
  for (const p of s.pairwise) lines.push(`  ${`${p.a} over ${p.b}`.padEnd(32)} ${interval(p.aWins)}`);
  lines.push('', 'Position');
  lines.push(`  left chosen, paired    ${interval(s.leftPaired)}`);
  lines.push(`  left chosen, controls  ${interval(s.leftControls)}  (same variant both sides: should be near 50%)`);
  const samples = Object.keys(s.bySample);
  if (samples.length > 1) {
    lines.push('', 'By sample');
    for (const sample of samples) {
      lines.push(`  ${sample}`);
      for (const id of ids) lines.push(`    ${id.padEnd(14)} ${interval(s.bySample[sample]![id]!)}`);
    }
  }
  return lines.join('\n');
}
