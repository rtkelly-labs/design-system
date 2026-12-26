/**
 * The judging session: two panes, a hidden mapping, a verdict, then the reveal.
 *
 * The server holds the mapping. The page is told only which URL goes in which
 * pane; which variant is behind each one comes back after the verdict is
 * written. Ref variants are served on ports drawn in a fresh shuffled order each
 * session, so a port is not a stable tell between sessions.
 *
 * Everything listens on 127.0.0.1 only.
 */

import { randomUUID } from 'node:crypto';
import { appendFileSync, createReadStream, mkdirSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import type { IncomingMessage, Server, ServerResponse } from 'node:http';
import path from 'node:path';
import type { Experiment, VariantSpec } from './experiment.ts';
import { schedule, shuffle, cryptoRandom } from './schedule.ts';
import type { Trial } from './schedule.ts';
import { serveStatic } from './static.ts';
import { tailwind, WITH_DESIGN_SYSTEM } from './tailwind.ts';
import { builtInfo, fetchInfo, prepare, treeState } from './variants.ts';
import type { BuildInfo } from './variants.ts';

/** The repo's port block is 8130–8139: 8130 the judge, 8131 `pnpm dev`, 8132 `pnpm start`, 8133–8138 ref variants, 8139 the harness tests. */
export const JUDGE_PORT = 8130;
const VARIANT_PORTS = [8133, 8134, 8135, 8136, 8137, 8138];

const PUBLIC = path.join(import.meta.dirname, 'public');

interface Live {
  spec: VariantSpec;
  origin: string;
  info: () => Promise<BuildInfo | { error: string }>;
}

export interface VerdictBody {
  trial: number;
  choice: 'left' | 'right';
  criteria: Record<string, 'left' | 'right' | 'same'>;
  reason: string;
  ms: number;
}

/** Checks a posted verdict strictly; returns the error to send, or the verdict. */
export function readVerdict(body: unknown, criteria: readonly string[]): VerdictBody | string {
  if (typeof body !== 'object' || body === null) return 'expected a JSON object';
  const b = body as Record<string, unknown>;
  if (!Number.isInteger(b.trial)) return 'trial: expected an integer';
  if (b.choice !== 'left' && b.choice !== 'right') return 'choice: expected "left" or "right"';
  if (typeof b.criteria !== 'object' || b.criteria === null) return 'criteria: expected an object';
  const marks = b.criteria as Record<string, unknown>;
  const stray = Object.keys(marks).find((k) => !criteria.includes(k));
  if (stray) return `criteria.${stray}: not a criterion of this experiment`;
  const bad = Object.entries(marks).find(([, v]) => v !== 'left' && v !== 'right' && v !== 'same');
  if (bad) return `criteria.${bad[0]}: expected "left", "right" or "same"`;
  if (typeof b.reason !== 'string' || b.reason.length > 2000) return 'reason: expected a string of at most 2000 characters';
  if (typeof b.ms !== 'number' || b.ms < 0) return 'ms: expected a non-negative number';
  return b as unknown as VerdictBody;
}

async function body(req: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(chunk as Buffer);
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    return undefined;
  }
}

const json = (res: ServerResponse, status: number, value: unknown) =>
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }).end(JSON.stringify(value));

const file = (res: ServerResponse, target: string, type: string) => {
  res.writeHead(200, { 'content-type': type, 'cache-control': 'no-store' });
  createReadStream(target).pipe(res);
};

/**
 * The judging page's stylesheet: Tailwind compiled from the utilities on
 * `judge.html` and in `judge.js`, against the installed design system's theme,
 * so the page sits on the same roles as what it judges. Built when the session
 * starts and held in memory; there is no stylesheet in the checkout.
 */
export function judgeStylesheet(): Promise<string> {
  const page = ['judge.html', 'judge.js'].map((name) => readFileSync(path.join(PUBLIC, name), 'utf8'));
  return tailwind(WITH_DESIGN_SYSTEM, page);
}

export async function judge(experiment: Experiment, repo: string, port = JUDGE_PORT, defaultDesignSystem: string): Promise<Server> {
  const stylesheet = await judgeStylesheet();
  const prepared = experiment.variants.map((spec) => prepare(spec, repo, defaultDesignSystem));
  const ports = shuffle(VARIANT_PORTS, cryptoRandom);
  const live: Record<string, Live> = {};
  for (const [i, p] of prepared.entries()) {
    if (p.dir) {
      const dir = p.dir;
      await serveStatic(dir, ports[i]!);
      const info = builtInfo(dir);
      live[p.spec.id] = { spec: p.spec, origin: `http://localhost:${ports[i]}`, info: async () => info };
    } else {
      const origin = p.spec.url!.replace(/\/$/, '');
      live[p.spec.id] = { spec: p.spec, origin, info: () => fetchInfo(origin) };
    }
  }

  const session = randomUUID();
  const queue = schedule(experiment);
  let next = 0;
  let current: Trial | undefined;
  let shownAt = 0;
  /** What each pane's server reported when the trial was served: the build the judge is looking at. */
  let shown: Record<string, BuildInfo | { error: string }> = {};
  /**
   * A verdict is being recorded. Set before the first await and cleared after
   * the append, so a second verdict or a skip for the same trial cannot slip
   * into the gap and double-record it or move the queue under it.
   */
  let recording = false;
  const results = path.join(repo, 'results');
  mkdirSync(results, { recursive: true });
  const out = path.join(results, `${experiment.id}.jsonl`);

  const infoOf = async (ids: readonly string[]) =>
    Object.fromEntries(await Promise.all([...new Set(ids)].map(async (id) => [id, await live[id]!.info()] as const)));

  const runId = (info: BuildInfo | { error: string } | undefined) => (info && 'id' in info ? info.id : null);

  /**
   * One side of a record. `build` is what the pane was served from; for a live
   * variant `tree` is its checkout at verdict time, because hot reload serves
   * edits made after `pnpm dev` started and `build.dirty` cannot see them.
   */
  const side = (id: string) => {
    const v = live[id]!;
    const build = shown[id] ?? { error: 'not captured' };
    const tree = v.spec.url && 'root' in build ? treeState(build.root) : null;
    return { variant: id, ref: v.spec.ref ?? null, url: v.spec.url ?? null, build, tree };
  };

  const server = createServer(async (req, res) => {
    const url = (req.url ?? '/').split('?')[0];
    if (req.method === 'GET' && url === '/') return file(res, path.join(PUBLIC, 'judge.html'), 'text/html; charset=utf-8');
    if (req.method === 'GET' && url === '/judge.js') return file(res, path.join(PUBLIC, 'judge.js'), 'text/javascript; charset=utf-8');
    if (req.method === 'GET' && url === '/judge.css') {
      return res.writeHead(200, { 'content-type': 'text/css; charset=utf-8', 'cache-control': 'no-store' }).end(stylesheet);
    }
    if (req.method === 'GET' && url === '/api/session') {
      return json(res, 200, { question: experiment.question, criteria: experiment.criteria, total: queue.length, done: next });
    }
    if (req.method === 'POST' && url === '/api/next') {
      if (recording) return json(res, 409, { error: 'a verdict is being recorded' });
      // The same trial again until it is judged or skipped, so a reload does not lose one.
      current ??= queue[next];
      if (!current) return json(res, 200, { done: true, total: queue.length });
      const trial = current;
      // Into a local first: a slow answer for a trial since skipped, or one that
      // lands while a verdict is being recorded, must not replace the builds the
      // current trial (or that verdict) was judged against.
      const info = await infoOf([trial.left, trial.right]);
      if (current !== trial) return json(res, 409, { error: 'the trial changed; reload' });
      if (recording) return json(res, 409, { error: 'a verdict is being recorded' });
      shown = info;
      shownAt = Date.now();
      const pane = (id: string) => `${live[id]!.origin}/${current!.sample}/?level=${current!.level}&embed=1`;
      return json(res, 200, {
        trial: current.id,
        index: next + 1,
        total: queue.length,
        width: current.width,
        left: pane(current.left),
        right: pane(current.right),
      });
    }
    if (req.method === 'POST' && url === '/api/skip') {
      if (recording) return json(res, 409, { error: 'a verdict is being recorded' });
      if (current) next++;
      current = undefined;
      return json(res, 200, { ok: true });
    }
    if (req.method === 'POST' && url === '/api/verdict') {
      const verdict = readVerdict(await body(req), experiment.criteria);
      if (typeof verdict === 'string') return json(res, 400, { error: verdict });
      if (recording || !current || verdict.trial !== current.id) return json(res, 409, { error: 'not the trial on screen; reload' });
      const trial = current;
      recording = true;
      try {
        // A live server restarted since the trial was served may now be on
        // another build than the pane showed: refuse rather than record the
        // vote against a build the judge did not see. The trial is served again.
        const now = await infoOf([trial.left, trial.right]);
        const restarted = [trial.left, trial.right].find((id) => live[id]!.spec.url && runId(now[id]) !== runId(shown[id]));
        if (restarted) {
          return json(res, 409, { error: `${restarted === trial.left ? 'the left' : 'the right'} pane's server restarted since this trial loaded; it will load again` });
        }
        const record = {
          v: 1,
          experiment: experiment.id,
          session,
          trial: trial.id,
          at: new Date().toISOString(),
          sample: trial.sample,
          level: trial.level,
          width: trial.width,
          control: trial.control,
          left: side(trial.left),
          right: side(trial.right),
          choice: verdict.choice,
          winner: verdict.choice === 'left' ? trial.left : trial.right,
          criteria: verdict.criteria,
          reason: verdict.reason.trim(),
          ms: Math.round(verdict.ms),
          serverMs: Date.now() - shownAt,
        };
        appendFileSync(out, JSON.stringify(record) + '\n');
        next++;
        current = undefined;
        const reveal = (id: string) => ({ variant: id, note: live[id]!.spec.note ?? null, ref: live[id]!.spec.ref ?? live[id]!.spec.url });
        return json(res, 200, { left: reveal(trial.left), right: reveal(trial.right), control: trial.control });
      } finally {
        recording = false;
      }
    }
    json(res, 404, { error: 'not found' });
  });

  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', () => resolve());
  });
  console.log(`\n${experiment.id}: ${queue.length} trials. Judge at http://localhost:${port}/`);
  console.log(`verdicts -> ${path.relative(repo, out)}`);
  return server;
}
