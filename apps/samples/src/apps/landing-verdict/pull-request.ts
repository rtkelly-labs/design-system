/**
 * The one example pull request the page is about. Every figure drawn comes from
 * here, so the statement, the table and the list of files cannot disagree.
 */

import type { MetricDirection } from '@rtkelly-labs/design-system';

export interface FileSize {
  path: string;
  /** Kilobytes on the commit the pull request branched from. `null` when the file is new. */
  before: number | null;
  /** Kilobytes on the pull request. */
  after: number;
}

export const FILES: readonly FileSize[] = [
  { path: 'dist/imaging.wasm', before: null, after: 402 },
  { path: 'dist/icons.svg', before: null, after: 51 },
  { path: 'dist/app.js', before: 1121, after: 1138 },
  { path: 'dist/app.css', before: 119, after: 119 },
];

const total = (sizes: readonly number[]) => sizes.reduce((sum, size) => sum + size, 0);

export const BEFORE = total(FILES.map((file) => file.before ?? 0));
export const AFTER = total(FILES.map((file) => file.after));
export const GROWTH = AFTER - BEFORE;
/** Whole percent, which is how it is said. */
export const PERCENT = Math.round((GROWTH / BEFORE) * 100);

export const grown = (file: FileSize) => file.after - (file.before ?? 0);

export interface Measurement {
  name: string;
  before: number;
  after: number;
  unit: string;
  direction: MetricDirection;
}

export const MEASUREMENTS: readonly Measurement[] = [
  { name: 'Download size', before: BEFORE, after: AFTER, unit: 'kB', direction: 'lower-is-better' },
  { name: 'Startup time', before: 212, after: 184, unit: 'ms', direction: 'lower-is-better' },
  { name: 'Test coverage', before: 84.1, after: 83.9, unit: '%', direction: 'higher-is-better' },
];
