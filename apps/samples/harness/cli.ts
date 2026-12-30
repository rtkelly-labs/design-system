/**
 * The harness's commands.
 *
 *   node harness/cli.ts judge  <experiment.json> [--port 8130]
 *   node harness/cli.ts report <experiment.json>
 *   node harness/cli.ts serve  <dir> [--port 8132]
 *   node harness/cli.ts skeleton [--url …] [--samples a,b] [--widths desktop,phone] [--out DIR]
 */

import { readFileSync } from 'node:fs';
import path from 'node:path';
import { runCompendium } from './compendium/run.ts';
import { runEvaluation } from './compendium/evaluate.ts';
import { runSkeleton } from './compendium/skeleton-run.ts';
import { loadExperiment, ManifestError } from './experiment.ts';
import { installedLevels } from './levels.ts';
import { report } from './report.ts';
import { JUDGE_PORT, judge } from './server.ts';
import { serveStatic } from './static.ts';

const REPO = path.resolve(import.meta.dirname, '..');
const USAGE = `usage:
  pnpm judge  <experiment.json> [--port ${JUDGE_PORT}]   run a blind session
  pnpm report <experiment.json>                  summarise its verdicts
  pnpm compendium [--edition summary|detail|both] [--variant <src>...]  build A4 summary & detail compendia
  node harness/cli.ts serve <dir> [--port 8132]  serve a static export
  node harness/cli.ts skeleton [--url <server>] [--samples a,b] [--widths desktop,phone] [--level sketch] [--weight strong] [--out DIR]
                                                 skeletons and their shape findings, against a running server`;

function option(args: string[], name: string, fallback: number): number {
  const i = args.indexOf(name);
  if (i === -1) return fallback;
  const value = Number(args[i + 1]);
  if (!Number.isInteger(value)) throw new ManifestError(`${name}: expected a port number, found ${JSON.stringify(args[i + 1])}`);
  return value;
}

async function main(argv: string[]) {
  const [command, target, ...rest] = argv;
  if (command === 'compendium') {
    return runCompendium(argv.slice(1), REPO);
  }
  if (command === 'skeleton') {
    return runSkeleton(argv.slice(1));
  }
  if (command === 'compendium-eval') {
    return runEvaluation(argv.slice(1), REPO);
  }
  if (!command || !target) {
    console.error(USAGE);
    return 2;
  }
  if (command === 'serve') {
    const port = option(rest, '--port', 8132);
    await serveStatic(target, port);
    console.log(`serving ${target} at http://localhost:${port}/`);
    return undefined;
  }
  const experiment = loadExperiment(path.resolve(target), installedLevels(REPO));
  if (command === 'report') {
    console.log(report(experiment, REPO));
    return 0;
  }
  if (command === 'judge') {
    const manifest = JSON.parse(readFileSync(path.join(REPO, 'package.json'), 'utf8'));
    await judge(experiment, REPO, option(rest, '--port', JUDGE_PORT), manifest.config.designSystem);
    return undefined;
  }
  console.error(USAGE);
  return 2;
}

main(process.argv.slice(2)).then(
  (code) => {
    if (code !== undefined) process.exit(code);
  },
  (error: unknown) => {
    console.error(error instanceof ManifestError ? error.message : error);
    process.exit(1);
  },
);
