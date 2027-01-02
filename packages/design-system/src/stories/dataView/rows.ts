import type { Field, Row } from './query';
import { MINUTE } from '../../constants/time';

/** The clock of the sample. Fixed, so "last week" is the same week on every visit. */
export const NOW = Date.UTC(2026, 11, 23, 15, 40);

export const duration = (seconds: number) => {
  const s = Math.round(seconds);
  if (s < 60) return `${s}s`;
  if (s < 3600) return `${Math.floor(s / 60)}m ${String(s % 60).padStart(2, '0')}s`;
  return `${Math.floor(s / 3600)}h ${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}m`;
};
/** On a chip: `5m`, not `5m 00s`. */
const limit = (seconds: number) => duration(seconds).replace(/ 00[sm]$/, '');
export const money = (dollars: number) => `$${dollars.toFixed(2)}`;

const names = (values: string[]) => values.map((value) => ({ value }));

export const FIELDS: readonly Field[] = [
  {
    key: 'status', label: 'Status', type: 'choice', words: ['state'],
    choices: [
      { value: 'passed', words: ['green', 'successful', 'succeeded', 'passing'] },
      { value: 'failed', words: ['red', 'broken', 'failing', 'failures'] },
      { value: 'running', words: ['in progress', 'live'] },
      { value: 'needs-you', label: 'needs you', words: ['waiting', 'blocked', 'needs review'] },
      { value: 'cancelled', words: ['canceled', 'stopped'] },
    ],
  },
  { key: 'repo', label: 'Repo', type: 'choice', words: ['repository', 'project'], choices: names(['oxbow', 'rig', 'diffra', 'docs', 'blog', 'hearth']) },
  {
    key: 'workflow', label: 'Workflow', type: 'choice', words: ['job'],
    choices: [{ value: 'smoke' }, { value: 'regression' }, { value: 'release', words: ['releases'] }, { value: 'evidence' }, { value: 'docs' }],
  },
  { key: 'branch', label: 'Branch', type: 'text', words: ['ref'] },
  { key: 'author', label: 'Author', type: 'choice', words: ['started by', 'person'], choices: names(['mara', 'jonah', 'priya', 'theo', 'release-bot']) },
  {
    key: 'duration', label: 'Duration', type: 'number', words: ['took', 'time'], format: limit, steps: [1, 5, 15, 30, 60, 120, 300, 600, 1800, 3600],
    units: [{ text: 'm', factor: 60 }, { text: 'min', factor: 60 }, { text: 'mins', factor: 60 }, { text: 'minutes', factor: 60 }, { text: 's', factor: 1 }, { text: 'seconds', factor: 1 }, { text: 'h', factor: 3600 }, { text: 'hour', factor: 3600 }, { text: 'hours', factor: 3600 }],
    compare: { longer: 'gt', slower: 'gt', shorter: 'lt', faster: 'lt', quicker: 'lt' },
    order: { slowest: 'desc', longest: 'desc', fastest: 'asc', quickest: 'asc', shortest: 'asc' },
  },
  {
    key: 'cost', label: 'Cost', type: 'number', words: ['costing', 'price', 'spend'], format: money,
    units: [{ text: '$', factor: 1, before: true }, { text: 'dollars', factor: 1 }],
    compare: { cheaper: 'lt', dearer: 'gt' },
    order: { 'most expensive': 'desc', dearest: 'desc', cheapest: 'asc' },
  },
  { key: 'started', label: 'Started', type: 'date', words: ['date', 'when'], order: { newest: 'desc', latest: 'desc', recent: 'desc', oldest: 'asc' } },
];

export interface Run extends Row {
  id: string; status: string; repo: string; workflow: string; branch: string; author: string;
  duration: number; cost: number; started: number;
}

const TOPICS = ['icons', 'pager', 'query-box', 'trace-view', 'pdf-export', 'theme-tokens', 'flaky-focus-test', 'cache-keys', 'node-24', 'slots', 'text-sizes', 'retry-uploads', 'print-css', 'search-index'];
const KINDS = ['feat', 'fix', 'chore', 'docs'];

/** A fixed sequence, so the sample is the same every time. */
function sequence(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const RUNS: readonly Run[] = (() => {
  const next = sequence(23);
  const pick = <T,>(list: readonly T[]) => list[Math.floor(next() * list.length)]!;
  const base: Record<string, number> = { smoke: 190, regression: 1100, release: 420, evidence: 610, docs: 75 };
  let time = NOW - 40_000;
  return Array.from({ length: 1284 }, (_, i): Run => {
    const workflow = pick(['smoke', 'smoke', 'smoke', 'regression', 'regression', 'release', 'evidence', 'docs']);
    const roll = next();
    const status = i < 5 ? (['running', 'needs-you', 'running', 'failed', 'passed'] as const)[i]! : roll < 0.71 ? 'passed' : roll < 0.89 ? 'failed' : roll < 0.97 ? 'cancelled' : 'needs-you';
    const seconds = Math.max(8, Math.round(base[workflow]! * (0.55 + next() * next() * 2.6) * (status === 'cancelled' ? 0.4 : 1)));
    time -= Math.round((next() * next() * 130 + 2) * MINUTE);
    const made: Run = {
      id: `R-${48213 - i}`, status, repo: pick(['oxbow', 'oxbow', 'rig', 'rig', 'diffra', 'docs', 'blog', 'hearth']), workflow,
      branch: workflow === 'release' ? 'main' : next() < 0.12 ? 'main' : `${pick(KINDS)}/${pick(TOPICS)}`,
      author: workflow === 'release' ? 'release-bot' : pick(['mara', 'mara', 'jonah', 'priya', 'theo']),
      duration: seconds, cost: Math.round(seconds * (0.0009 + next() * 0.0011) * 100) / 100, started: time,
    };
    // Five bad days, so there is something to find: every smoke run that would have passed fails.
    const bad = workflow === 'smoke' && status === 'passed' && time >= Date.UTC(2026, 11, 8) && time < Date.UTC(2026, 11, 13);
    return bad ? { ...made, status: 'failed' } : made;
  });
})();
