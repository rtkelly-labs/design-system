/**
 * Do the repository's own rules still hold?
 *
 * Every other gate in this repo audits the design system. This one audits the gates, because the rules that govern them
 * are written in prose and prose does not fail CI: that every action is pinned, every gate is run by a workflow, every
 * command a document names exists, a `rule N` citation resolves, and every published package is built, packed and
 * versioned the same way.
 *
 * It does not compare a written list of the gates with the ones that run. There is no such list: `--list` prints it.
 *
 * ## What this does not do
 *
 * It checks that a rule's *references* resolve — that the action is pinned, the
 * gate is wired, the script exists, the cited rule number is a rule. It cannot check that a rule's prose still describes
 * what the workflow does; that needs the sentence understood rather than
 * matched. So `--list` prints what is covered, and the boundary is inspectable
 * rather than assumed.
 *
 * Every exemption below carries a reason and is itself checked: an entry that
 * stops being needed is reported, so these cannot become a place to silence the
 * gate.
 *
 *   node scripts/check-governance.mjs           fail if a rule no longer holds
 *   node scripts/check-governance.mjs --list    show every site that was checked
 */

import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { checkManifests } from '@umbound/design-system-packaging/packages';

import { REPO_ROOT } from './repo-root.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/*
 * Workflows belong to the repository, not to this package: one `.github/`
 * drives every package under `packages/`. AGENTS.md and package.json are this package's,
 * so the two roots are both needed and are deliberately not the same constant.
 */
const GITHUB_ROOT = REPO_ROOT;

/**
 * Resolve a repo-relative path against whichever root owns it.
 *
 * One function rather than two constants at eight call sites: the rule is
 * "`.github` belongs to the repository, everything else to the package", and a
 * rule stated once cannot be applied inconsistently.
 */
const at = (rel) => path.join(rel === '.github' || rel.startsWith('.github/') ? GITHUB_ROOT : ROOT, rel);
const listing = process.argv.includes('--list');
const problems = [];
const census = [];

const read = (rel) => readFileSync(at(rel), 'utf8');
const lines = (rel) => read(rel).split('\n');
const note = (section, ok, text) => census.push({ section, ok, text });

/** Every file under `.github` that can carry a `uses:` or a job. */
function workflowFiles() {
  const found = [];
  const walk = (dir) => {
    for (const entry of readdirSync(at(dir))) {
      const rel = path.join(dir, entry);
      if (statSync(at(rel)).isDirectory()) walk(rel);
      else if (/\.ya?ml$/.test(entry)) found.push(rel);
    }
  };
  walk('.github');
  return found.sort();
}

const WORKFLOWS = workflowFiles();

/* ------------------------------------------------------------------ *
 * Rule 14 — every third-party action is pinned to a 40-character SHA.
 *
 * A mutable tag is a promise that someone else's future commit will run
 * with this repo's `GITHUB_TOKEN`. `backup-main.yml` pinned; nine other
 * files did not, which is the shape an unenforced MUST always takes.
 *
 * The trailing `# vX.Y.Z` comment is required too, not decoration: a bare
 * SHA is unreviewable, and "bump the action" becomes archaeology.
 * ------------------------------------------------------------------ */

const SHA = /^[0-9a-f]{40}$/;
/**
 * Pinned third-party action SHAs.
 * owner/repo -> expected 40-character commit SHA.
 */
const PINNED_ACTIONS = new Map([
  ['amannn/action-semantic-pull-request', 'b0fd9c20aede61f407aa35cbbc880859a51ceac5'],
]);

/** owner/repo -> the one SHA this repo pins it to. Split-brain is a finding. */
const pinnedTo = new Map();

for (const file of WORKFLOWS) {
  lines(file).forEach((line, i) => {
    const match = /^\s*(?:-\s+)?uses:\s*(\S+)\s*(?:#\s*(.*?)\s*)?$/.exec(line);
    if (!match) return;
    const [, spec, comment] = match;
    const at = `${file}:${i + 1}`;

    // A local composite action is this repository's own tree, already gated by
    // everything else here. There is no third party and no SHA to pin.
    if (spec.startsWith('./')) {
      note('pins', true, `${at} — ${spec} (local, no pin required)`);
      return;
    }

    const [action, ref] = [spec.slice(0, spec.lastIndexOf('@')), spec.slice(spec.lastIndexOf('@') + 1)];
    if (!SHA.test(ref)) {
      problems.push(
        `${at}: \`${spec}\` is pinned to a mutable ref. AGENTS.md rule 14 ` +
          `requires a 40-character commit SHA with the version in a trailing ` +
          `comment: \`uses: ${action}@<sha> # ${ref}\`. Resolve it with ` +
          `\`gh api repos/${action}/git/ref/tags/${ref} --jq .object.sha\`.`,
      );
      return;
    }
    if (!comment) {
      problems.push(
        `${at}: \`${action}\` is pinned but names no version. Add the tag the ` +
          `SHA came from as a trailing comment — a bare SHA cannot be reviewed ` +
          `or bumped without archaeology.`,
      );
      return;
    }

    const already = pinnedTo.get(action);
    if (already && already.ref !== ref) {
      problems.push(
        `${at}: \`${action}\` is pinned to ${ref} (${comment}) here and to ` +
          `${already.ref} (${already.comment}) at ${already.at}. One action, one ` +
          `SHA — two means a bump landed in some workflows and not the rest, ` +
          `which is how the pinned one goes stale unnoticed.`,
      );
    } else if (!already) {
      pinnedTo.set(action, { ref, comment, at });
    }

    const expectedSha = PINNED_ACTIONS.get(action);
    if (expectedSha && ref !== expectedSha) {
      problems.push(
        `${at}: \`${action}\` is pinned to ${ref} (${comment}), but PINNED_ACTIONS expects ${expectedSha}.`,
      );
    }
    note('pins', true, `${at} — ${action}@${ref.slice(0, 7)} (${comment})`);
  });
}

/* ------------------------------------------------------------------ *
 * Rule 9 — every job carries a ceiling, and no upload step uses
 * `if: always()`.
 *
 * Both halves are that rule's own words. A job with no `timeout-minutes`
 * inherits six hours and reports `cancelled` — a red mark naming no step,
 * which is how `main` went red on `dafbc1f`. And `always()` on an upload
 * fires on cancellation too, so paired with `if-no-files-found: error` it
 * turns every cancelled run into a failing step.
 * ------------------------------------------------------------------ */

/** Jobs and their steps, by indentation. No YAML dependency for eight regexes. */
function jobsOf(file) {
  const src = lines(file);
  const jobs = [];
  let inJobs = false;
  let current = null;
  src.forEach((line, i) => {
    if (/^jobs:\s*$/.test(line)) { inJobs = true; return; }
    if (!inJobs) return;
    if (/^\S/.test(line) && line.trim()) { inJobs = false; return; }
    const header = /^ {2}([A-Za-z_][\w-]*):\s*$/.exec(line);
    if (header) {
      current = { id: header[1], file, line: i + 1, body: [] };
      jobs.push(current);
      return;
    }
    if (current) current.body.push({ text: line, line: i + 1 });
  });
  return jobs;
}

const ALL_JOBS = WORKFLOWS.flatMap(jobsOf);

for (const job of ALL_JOBS) {
  // A job that calls a reusable workflow cannot carry a ceiling: GitHub rejects
  // `timeout-minutes` beside `uses:`. For a workflow in this repo the ceilings
  // are the called jobs', which this same loop holds to the rule. For one in
  // another umbound repo they are out of this loop's reach, so the call
  // has to be pinned to a SHA: read the ceilings there when the pin is added or
  // bumped. Any other owner's reusable workflow still fails.
  const calls = job.body.find(({ text }) =>
    /^\s{4}uses:\s*\.\/\.github\/workflows\/\S+\.ya?ml\s*$/.test(text) ||
    /^\s{4}uses:\s*umbound\/[\w.-]+\/\.github\/workflows\/\S+\.ya?ml@[0-9a-f]{40}\s*(?:#.*)?$/.test(text));
  const hasCeiling = Boolean(calls) || job.body.some(({ text }) => /^\s{4}timeout-minutes:\s*\d+/.test(text));
  if (!hasCeiling) {
    problems.push(
      `${job.file}:${job.line}: job \`${job.id}\` declares no \`timeout-minutes\`. ` +
        `AGENTS.md rule 9: a job without one inherits GitHub's six-hour default, ` +
        `and a run killed there reports \`cancelled\` — naming no step.`,
    );
  }
  note('ceilings', hasCeiling, `${job.file}:${job.line} — ${job.id}`);

  // An upload step is `uses: actions/upload-artifact`; its `if:` is the nearest
  // one above it within the same step, so walk back to the step boundary.
  job.body.forEach(({ text }, index) => {
    if (!/uses:\s*actions\/upload-artifact/.test(text)) return;
    let condition = null;
    for (let k = index; k >= 0; k--) {
      const line = job.body[k].text;
      const found = /^\s*(?:-\s+)?if:\s*(.+?)\s*$/.exec(line);
      if (found) { condition = found[1]; break; }
      if (/^\s{6}-\s/.test(line) && k !== index) break; // previous step
    }
    const at = `${job.file}:${job.body[index].line}`;
    if (condition && /\balways\(\)/.test(condition)) {
      problems.push(
        `${at}: upload step runs on \`${condition}\`. AGENTS.md rule 9: ` +
          `\`always()\` fires on cancellation as well as failure, so with ` +
          `\`if-no-files-found: error\` every cancelled run reports a failing ` +
          `step. Write \`if: success() || failure()\`.`,
      );
    }
    note('uploads', !(condition && /\balways\(\)/.test(condition)), `${at} — if: ${condition ?? '(none)'}`);
  });
}

/* ------------------------------------------------------------------ *
 * Every gate is run by a workflow.
 *
 * A gate that exists and is wired nowhere reads as coverage: the staleness check
 * for the DTCG export once ran in no workflow at all, so the export could go
 * stale in a published package with every check green.
 * ------------------------------------------------------------------ */

const pkg = JSON.parse(read('package.json'));
const scripts = Object.keys(pkg.scripts);

/** What each job in `ci.yml` actually runs, in order. */
const ciJobs = new Map(
  jobsOf('.github/workflows/ci.yml').map((job) => [
    job.id,
    job.body
      .map(({ text }) => /^\s*run:\s*pnpm\s+([\w:-]+)\s*$/.exec(text)?.[1])
      .filter(Boolean),
  ]),
);
const runsInCi = new Set([...ciJobs.values()].flat());
/** Anything run anywhere under `.github`, for the "is it wired at all" test. */
const runsAnywhere = new Set(
  WORKFLOWS.flatMap((file) =>
    lines(file)
      .map((line) => /^\s*run:\s*pnpm\s+([\w:-]+)\s*$/.exec(line)?.[1])
      .filter(Boolean),
  ),
);

/**
 * Gates deliberately not wired into a workflow, each with the reason. An entry
 * that becomes wired, or names a script that no longer exists, is reported —
 * which is what stops this being the place a gate goes to die.
 */
const UNGATED = {
  'check:deployed':
    'Compares the live Storybook with this build, so on a pull request it can only ' +
    'be red: the deployment cannot contain the commit under review. It runs in ' +
    'deployment-drift.yml against the `production` branch after each release train and on a ' +
    'daily schedule, which is ' +
    'where the answer exists. Making it a PR gate would make it a gate that is ' +
    'always red, and a gate that is always red gets deleted.',
};

/**
 * Infrastructure and security guards that run before design-system gates.
 * They enforce cold-build / protocol safety rather than design system
 * properties, so they are exempt from the design system gate rosters in
 * documentation — but they must run *before* the step they guard, which is
 * what the setup action's step order is checked for below.
 */
const INFRA_GUARDS = {
  'check:lockfile':
    'Fast install-free lockfile protocol guard to prevent cold build failures. ' +
    'Runs inside .github/actions/setup ahead of `pnpm install --frozen-lockfile`, ' +
    'so a lockfile the install cannot resolve still produces an actionable failure.',
};

/** A gate is a script that decides something. `:list`/`:report` only print. */
const isGate = (name) =>
  (name.startsWith('check:') || name.endsWith(':check')) &&
  !name.endsWith(':list') &&
  !name.endsWith(':report');

for (const name of scripts.filter(isGate)) {
  if (runsAnywhere.has(name)) {
    note('roster', true, `${name} — wired`);
    continue;
  }
  if (name in UNGATED) {
    note('roster', true, `${name} — exempt: ${UNGATED[name]}`);
    continue;
  }
  if (name in INFRA_GUARDS) {
    note('roster', true, `${name} — exempt: infra guard, wired by the setup action`);
    continue;
  }
  problems.push(
    `\`pnpm ${name}\` is a gate that no workflow runs. Add it to the \`gates\` ` +
      `job of ci.yml, or to \`unit\`, never ` +
      `\`visual\` — or add it to UNGATED in this script with the reason it is ` +
      `not enforced. A gate nothing runs reads as coverage and is not.`,
  );
  note('roster', false, `${name} — WIRED NOWHERE`);
}

for (const [name, why] of Object.entries(UNGATED)) {
  const script = name.split(' ')[0];
  if (!scripts.includes(script)) {
    problems.push(`UNGATED names \`${script}\`, which is not a package.json script. Remove the entry.`);
  } else if (runsAnywhere.has(script) && script === name) {
    problems.push(`UNGATED says \`${script}\` is unenforced (${why}), but a workflow runs it. Remove the entry.`);
  }
}

const setupSteps = read('.github/actions/setup/action.yml');

for (const [name, why] of Object.entries(INFRA_GUARDS)) {
  const script = name.split(' ')[0];
  if (!scripts.includes(script)) {
    problems.push(`INFRA_GUARDS names \`${script}\`, which is not a package.json script. Remove the entry.`);
    continue;
  }
  // A guard whose whole point is to precede `pnpm install` is worthless after
  // it — so the invariant is positional: the guard's script file must appear
  // in the setup action ahead of the install line, not merely somewhere.
  const file = /([\w./-]+\.mjs)/.exec(pkg.scripts[script])?.[1];
  const guardAt = file ? setupSteps.indexOf(file) : -1;
  // The actual step, not the prose: action.yml comments discuss `pnpm install`
  // too, and a first-occurrence match would land in the header.
  const installAt = /run:\s*pnpm install/.exec(setupSteps)?.index ?? -1;
  if (guardAt === -1 || installAt === -1 || guardAt > installAt) {
    problems.push(
      `INFRA_GUARDS says \`${script}\` runs before the install it guards (${why}), ` +
        `but .github/actions/setup/action.yml does not invoke ${file ?? script} ahead of \`pnpm install\`.`,
    );
  }
}

/**
 * A `:list` or `:report` flavour is the census of a gate, so it is exempt only
 * while that gate is itself enforced. Otherwise `check:x:list` becomes the way
 * `check:x` looks present without being run.
 */
for (const name of scripts.filter((n) => /:(list|report)$/.test(n))) {
  const base = name.replace(/:(list|report)$/, '');
  const gate = scripts.includes(base) ? base : null;
  if (gate && isGate(gate) && !runsAnywhere.has(gate) && !(gate in UNGATED)) {
    problems.push(
      `\`${name}\` prints the census of \`${gate}\`, which no workflow runs. ` +
        `The reporter is not the gate.`,
    );
  }
}

/* ------------------------------------------------------------------ *
 * A named script exists.
 *
 * A gate named in prose reads as a gate that runs, and one that was only ever
 * planned has been named that way before.
 * ------------------------------------------------------------------ */

/** pnpm's own verbs, which are not this package's scripts. */
const PNPM_BUILTINS = new Set([
  'install', 'add', 'remove', 'update', 'exec', 'dlx', 'run', 'link', 'unlink',
  'why', 'pack', 'publish', 'audit', 'outdated', 'approve-builds', 'ls', 'store',
  'view', 'info', 'licenses', 'dedupe', 'prune', 'rebuild', 'setup', 'patch',
]);

/**
 * The workspace root's scripts. `build:deploy` assembles the Vercel output
 * across the package and `apps/site`, so it lives at the root, and this
 * package's docs name it. A root script is as real as a package one.
 */
const ROOT_SCRIPTS = Object.keys(JSON.parse(readFileSync(path.join(REPO_ROOT, 'package.json'), 'utf8')).scripts ?? {});
const isScript = (name) => scripts.includes(name) || ROOT_SCRIPTS.includes(name);

/** The namespaces this package's scripts use, so `foo:bar` in prose is ignored. */
const NAMESPACES = new Set(scripts.map((s) => s.split(':')[0]));

function proseFiles() {
  const found = ['AGENTS.md', 'README.md', '../../DESIGN.md', 'CONTEXT.md'];
  const walk = (dir) => {
    for (const entry of readdirSync(at(dir))) {
      const rel = path.join(dir, entry);
      if (statSync(at(rel)).isDirectory()) walk(rel);
      else if (/\.md$/.test(entry)) found.push(rel);
    }
  };
  walk('docs');
  return [...found, ...WORKFLOWS].filter((file) => {
    // Always read, so a move that leaves this path behind fails here and is not skipped.
    if (file === '../../DESIGN.md') return true;
    try { statSync(at(file)); return true; } catch { return false; }
  });
}

const PROSE = proseFiles();

for (const file of PROSE) {
  lines(file).forEach((line, i) => {
    const at = `${file}:${i + 1}`;
    for (const [, name] of line.matchAll(/`pnpm ([\w:-]+)[^`]*`/g)) {
      if (PNPM_BUILTINS.has(name) || isScript(name)) continue;
      problems.push(
        `${at}: names \`pnpm ${name}\`, which is not a script in package.json. ` +
          `Either add the script or stop naming it — prose that names a gate ` +
          `reads as a gate that runs.`,
      );
    }
    for (const [, name] of line.matchAll(/`([a-z][\w-]*:[\w:-]+)`/g)) {
      if (!NAMESPACES.has(name.split(':')[0])) continue;
      if (isScript(name)) continue;
      problems.push(
        `${at}: names \`${name}\`, which looks like one of this package's ` +
          `scripts (namespace \`${name.split(':')[0]}\`) and does not exist.`,
      );
    }
  });
}

/* ------------------------------------------------------------------ *
 * Every script in `scripts/` is reachable by something.
 *
 * `capture_storybook_screenshots.mjs` sat here with a hardcoded
 * `/Users/ryankelly/.gemini/...` output path, referenced by no package
 * script, no workflow and no document, superseded by `pnpm walkthrough`.
 * knip cannot catch it: `knip.json` lists `scripts/*.mjs` as entry points,
 * which is correct — several are — and an entry point is unused by
 * definition. So the question has to be asked here, where an exemption can
 * carry a reason, exactly as `check:deps` does for packages.
 *
 * Reachable means one of three things: a package.json script runs it, a
 * sibling imports it, or a document tells a human to run it. Nothing else
 * is reachable, whatever it does.
 * ------------------------------------------------------------------ */

const ALL_MJS = readdirSync(at('scripts')).filter((f) => /\.mjs$/.test(f));

/*
 * `*.test.mjs` is a test, not a script.
 *
 * The two rules below ask of every script "is it kebab-case" and "does
 * anything reach it", and a test file answers neither the way a script does:
 * its name carries a `.test.` segment by convention, and nothing imports it
 * because the runner collects it by glob.
 *
 * Exempting it outright would create the hole this section exists to close —
 * a file nobody runs, sitting in a directory full of gates — so the exemption
 * is paid for below by asserting the runner really does collect it.
 */
const SCRIPT_TEST_FILES = ALL_MJS.filter((f) => /\.test\.mjs$/.test(f));
const SCRIPT_FILES = ALL_MJS.filter((f) => !/\.test\.mjs$/.test(f));
const scriptBodies = SCRIPT_FILES.map((f) => read(path.join('scripts', f)));
const configFiles = ['eslint.config.mjs', 'tsup.config.ts', 'vitest.config.mts', 'playwright.config.ts', 'knip.json']
  .filter((f) => { try { statSync(at(f)); return true; } catch { return false; } })
  .map((f) => read(f));
const proseBodies = PROSE.map((f) => read(f));

if (SCRIPT_TEST_FILES.length > 0) {
  const vitestConfig = read('vitest.config.mts');
  if (!vitestConfig.includes("scripts/**/*.test.mjs")) {
    problems.push(
      `scripts/ contains ${SCRIPT_TEST_FILES.join(', ')}, but vitest.config.mts ` +
        `does not include 'scripts/**/*.test.mjs'. A test the runner never ` +
        `collects is the unreachable file this section exists to catch, and it ` +
        `is worse than no test because it reads as coverage.`,
    );
  } else {
    note('scripts', true, `${SCRIPT_TEST_FILES.length} script test(s) — collected by vitest`);
  }
}

for (const file of SCRIPT_FILES) {
  if (!/^[a-z0-9]+(-[a-z0-9]+)*\.mjs$/.test(file)) {
    problems.push(
      `scripts/${file} is not kebab-case. Every other script in here is, and a ` +
        `filename is the first thing a reader matches against a pnpm script name.`,
    );
  }

  const runByScript = Object.values(pkg.scripts).some((command) => command.includes(`scripts/${file}`));
  const importedBySibling = scriptBodies.some((body, i) => SCRIPT_FILES[i] !== file && body.includes(`./${file}`));
  const usedByConfig = configFiles.some((body) => body.includes(`scripts/${file}`) || body.includes(`./${file}`));
  const documented = proseBodies.some((body) => body.includes(`scripts/${file}`));

  if (runByScript || importedBySibling || usedByConfig) {
    note('scripts', true, `scripts/${file} — invoked`);
  } else if (documented) {
    note('scripts', true, `scripts/${file} — run by hand, documented in prose`);
  } else {
    problems.push(
      `scripts/${file} is run by no package.json script, imported by nothing, ` +
        `read by no config, and named in no document. Delete it, or document ` +
        `how and why it is run by hand — an unreachable script in a repo full ` +
        `of gates reads as one of them.`,
    );
    note('scripts', false, `scripts/${file} — UNREACHABLE`);
  }
}

/* ------------------------------------------------------------------ *
 * `rule N` resolves to a rule.
 *
 * AGENTS.md numbers them, and workflows and comments cite the number. Two rules
 * with one number, or a citation of none, points a reader at the wrong thing.
 * ------------------------------------------------------------------ */

/** Numbered rules in the conventions section, as `number -> **title**`. */
function rulesOf(file, heading) {
  const src = lines(file);
  const start = src.findIndex((line) => heading.test(line));
  const rules = new Map();
  if (start === -1) return rules;
  for (let i = start + 1; i < src.length; i++) {
    if (/^##\s/.test(src[i])) break;
    const match = /^(\d+)\.\s+\*\*(.+?)\*\*/.exec(src[i]);
    if (!match) continue;
    const number = Number(match[1]);
    if (rules.has(number)) problems.push(`${file} has two rules numbered ${number}.`);
    rules.set(number, match[2].trim());
  }
  return rules;
}

const AGENT_RULES = rulesOf('AGENTS.md', /^##\s.*Repository conventions/i);
if (AGENT_RULES.size === 0) problems.push('AGENTS.md declares no numbered conventions — this gate reads that list.');

for (const [number, title] of AGENT_RULES) note('rules', true, `rule ${number} — ${title}`);

const highest = Math.max(0, ...AGENT_RULES.keys());
for (const file of PROSE) {
  lines(file).forEach((line, i) => {
    for (const [, number] of line.matchAll(/\brule (\d+)\b/gi)) {
      const cited = Number(number);
      const at = `${file}:${i + 1}`;
      // A rule number cited inside the rule lists themselves is the rule, not a
      // citation of one; and an ADR's own rule 4 is a different numbering
      // entirely, and says so on the line.
      if (/ADR|adr\//.test(line)) continue;
      if (cited > highest || !AGENT_RULES.has(cited)) {
        problems.push(
          `${at}: cites \`rule ${cited}\`, and no such rule exists ` +
            `(the conventions run 1-${highest}).`,
        );
        continue;
      }
      note('citations', true, `${at} — rule ${cited} (${AGENT_RULES.get(cited)})`);
    }
  });
}

/* ------------------------------------------------------------------ *
 * Rules 5 and 9 — the render environment is one pinned image.
 *
 * A baseline is a claim about pixels in one environment, so every job that
 * renders — the gated suites, the snapshot writer, the walkthrough — runs in
 * the same official Playwright image, named by digest, at the version the
 * lockfile pins. Nothing installs a browser at run time: the image carries it.
 * Each of those is checked, because each has been wrong somewhere before — a
 * `playwright install` outside the image is a second Chromium, a tag without
 * a digest is a render environment someone else can move, and an image a
 * version behind the lockfile fails every test with a missing executable.
 *
 * A cache key built from `render-inputs.mjs` must name the digest too: that
 * hash covers every tracked file, and the image is the one input none records.
 * ------------------------------------------------------------------ */

const RENDER_IMAGE = /^mcr\.microsoft\.com\/playwright:v(\d+\.\d+\.\d+)-noble@sha256:([0-9a-f]{64})$/;
const RENDERS = /^\s*(?:-\s+)?run:.*(?:pnpm\s+(?:test:visual|test:a11y|walkthrough|manifesto|compendium)\b|playwright\s+test)/;
const ROOT_LOCK = readFileSync(path.join(GITHUB_ROOT, 'pnpm-lock.yaml'), 'utf8');
const lockedPlaywright = /^ {2}'@playwright\/test@(\d+\.\d+\.\d+)':/m.exec(ROOT_LOCK)?.[1];
/*
 * The samples (apps/samples) drive `playwright` itself, not `@playwright/test`, and
 * `samples.yml` renders their compendium in the same image. `playwright` looks for
 * the Chromium of its own version, and the image carries one: so every `playwright`
 * the lockfile holds must be the version the image is built for.
 */
const strayPlaywright = [...ROOT_LOCK.matchAll(/^ {2}playwright@(\d+\.\d+\.\d+):/gm)]
  .map((match) => match[1])
  .filter((version) => version !== lockedPlaywright);
if (strayPlaywright.length) {
  problems.push(
    `pnpm-lock.yaml has playwright ${[...new Set(strayPlaywright)].join(', ')} beside @playwright/test ${lockedPlaywright}. ` +
      `The rendering jobs run in the image built for the second, whose one Chromium is the only one there — ` +
      `bump \`playwright\` in apps/samples and \`@playwright/test\` together.`,
  );
}
note('render', !strayPlaywright.length, `every playwright in the lockfile = @playwright/test ${lockedPlaywright}`);
const images = new Map();

for (const job of ALL_JOBS) {
  const at = `${job.file}:${job.line}`;
  const texts = job.body.map(({ text }) => text);
  if (texts.some((text) => /^\s*(?:-\s+)?(?:uses:.*install-playwright|run:.*playwright\s+install)/.test(text))) {
    problems.push(
      `${at}: job \`${job.id}\` installs a browser. Rule 9: jobs that render run in the ` +
        `pinned Playwright image, which carries Chromium; a second install is a second Chromium.`,
    );
  }
  const c = texts.findIndex((text) => /^ {4}container:\s*$/.test(text));
  const image = c < 0 ? null : /^ {6}image:\s*(\S+)\s*$/.exec(texts[c + 1] ?? '')?.[1];
  const options = c < 0 ? '' : /^ {6}options:\s*(.+)$/.exec(texts[c + 2] ?? '')?.[1] ?? '';
  const parsed = image && RENDER_IMAGE.exec(image);
  const renders = texts.some((text) => RENDERS.test(text));
  // `RENDERS` cannot know every command, so naming a Playwright image counts as well.
  if (!renders && !texts.some((text) => /^[^#]*mcr\.microsoft\.com\/playwright/.test(text))) continue;
  if (!parsed) {
    problems.push(
      `${at}: job \`${job.id}\` renders or names a Playwright image, but does not run in the pinned one. Declare ` +
        `\`container: image: mcr.microsoft.com/playwright:v<version>-noble@sha256:<digest>\` — ` +
        `rule 5: a baseline is only comparable with one written in the same environment.`,
    );
    note('render', false, `${at} — ${job.id}: ${image ?? 'no container'}`);
    continue;
  }
  if (parsed[1] !== lockedPlaywright) {
    problems.push(
      `${at}: job \`${job.id}\` runs Playwright image v${parsed[1]}, and the lockfile pins ` +
        `@playwright/test ${lockedPlaywright}. The image's Chromium is the lockfile's only at ` +
        `the same version — bump both together.`,
    );
  }
  images.set(image, [...(images.get(image) ?? []), `${job.file} ${job.id}`]);
  note('render', true, `${at} — ${job.id}: v${parsed[1]} @ ${parsed[2].slice(0, 12)}`);
  // What follows is what a job that renders needs.
  if (!renders) continue;
  if (!texts.some((text) => /^\s*run:\s*git config --global --add safe\.directory "\$GITHUB_WORKSPACE"\s*$/.test(text))) {
    problems.push(
      `${at}: job \`${job.id}\` runs in a container without marking the workspace a safe ` +
        `directory. The container is root over a runner-owned checkout, so git refuses it and ` +
        `every script that asks git for the repository root fails or falls back.`,
    );
  }
  if (!/--ipc=host/.test(options)) {
    problems.push(`${at}: job \`${job.id}\` needs \`options: --ipc=host\` — Chromium renders into /dev/shm, 64MB by default.`);
  }
  if (!texts.some((text) => /^ {8}shell:\s*bash\s*$/.test(text))) {
    problems.push(`${at}: job \`${job.id}\` needs \`defaults.run.shell: bash\` — container jobs default to sh, but the render scripts use Bash.`);
  }
  for (const text of texts) {
    if (/key=(?:visual-verdict|walkthrough-report)-|\s--image\s/.test(text) && !text.includes(parsed[2])) {
      problems.push(
        `${at}: job \`${job.id}\` names a verdict, a report or stored renders without the digest of the ` +
          `image it runs in. Tracked files are hashed; the image is the one input none records.`,
      );
    }
  }
}
if (images.size > 1) {
  problems.push(
    `Jobs render in ${images.size} different images: ` +
      [...images].map(([image, jobs]) => `${image} (${jobs.join(', ')})`).join('; ') +
      `. One image, or baselines written by one job are checked in another environment.`,
  );
}

/* ------------------------------------------------------------------ *
 * Rule 6's one exception — a reused `visual` verdict — held to its shape.
 *
 * A gate that can be skipped is a gate that can be skipped by accident, and
 * the roster above only checks that a command is *written* in a job. So the
 * exception is pinned here instead: only `visual` reads the verdict, only a
 * pull request looks it up (so the merge queue always runs in full), and the key is the
 * input hash plus the runner image — the one input no tracked file records.
 * ------------------------------------------------------------------ */

for (const job of jobsOf('.github/workflows/ci.yml')) {
  const body = job.body.map(({ text }) => text).join('\n');
  const readsVerdict = /steps\.verdict\./.test(body);
  if (readsVerdict && job.id !== 'visual') {
    problems.push(
      `ci.yml job \`${job.id}\` reads \`steps.verdict\`. Rule 6 allows a reused ` +
        `verdict for the \`visual\` job only; every other gate runs on every PR.`,
    );
  }
  if (job.id !== 'visual') continue;
  const lookup = /- name: Previous Verdict\n\s+id: verdict\n\s+if: github\.event_name == 'pull_request'\n/.test(body);
  // The hash is taken on its own line and shape-checked before the key is
  // written: inlined as `$(...)` inside `echo`, a failing script yields a key
  // with no hash, which every later pull request would match.
  const key =
    /inputs="\$\(node scripts\/render-inputs\.mjs\)"/.test(body) &&
    /\[\[ "\$\{inputs\}" =~ \^\[0-9a-f\]\{64\}\$ \]\]/.test(body) &&
    /key=visual-verdict-full-[0-9a-f]{64}-\$\{inputs\}/.test(body) &&
    /set -euo pipefail/.test(body);
  if (readsVerdict && !lookup) {
    problems.push(
      'ci.yml `visual`: the `Previous Verdict` lookup must be `if: github.event_name == ' +
        "'pull_request'`. The merge queue has to run in full — it is what checks the key.",
    );
  }
  if (readsVerdict && !key) {
    problems.push(
      'ci.yml `visual`: the verdict key must be `visual-verdict-full-<image digest>-${inputs}`, ' +
        'with `inputs` taken from `node scripts/render-inputs.mjs` on its own line under `set -euo pipefail` ' +
        'and checked to be a 64-hex hash. Without the image a new runner reuses an old verdict; without ' +
        'the check a failing script keys every PR to the same verdict.',
    );
  }
  note('verdict', !readsVerdict || (lookup && key), `ci.yml visual — ${readsVerdict ? 'reuses a verdict; PR-only lookup, keyed on inputs and image' : 'no verdict reuse'}`);
}

/*
 * The other way a suite is not run: on a push to `main`, when the merge queue
 * already passed that commit. Held to its shape for the same reason. Only a push
 * may ask, only a `merge_group` run of this exact sha may answer, only the jobs
 * below may skip on the answer, and `ci` accepts a skip from no other job.
 */
{
  // `package` skips one step on it, the report generator, and never the job.
  const REUSERS = ['unit', 'package', 'site', 'samples', 'visual', 'score', 'evidence', 'verify'];
  const jobs = jobsOf('.github/workflows/ci.yml').map((job) => ({
    id: job.id,
    body: job.body.map(({ text }) => text).join('\n'),
  }));
  const queue = jobs.find((job) => job.id === 'queue');
  const readers = jobs.filter((job) => /needs\.queue\.outputs\./.test(job.body));
  if (readers.length) {
    const wrong = [];
    if (!queue || !/^ {4}if: github\.event_name == 'push'$/m.test(queue.body)) wrong.push('`queue` must be `if: github.event_name == \'push\'`');
    if (!queue || !/runs\?event=merge_group&head_sha=\$\{GITHUB_SHA\}/.test(queue.body)) wrong.push('`queue` must look up a `merge_group` run of `${GITHUB_SHA}`');
    if (!queue || !/if \[ "\$\{ci\}" != "success" \]/.test(queue.body)) wrong.push('`queue` must require that run\'s `ci` job to be `success`');
    for (const { id } of readers) if (!REUSERS.includes(id)) wrong.push(`\`${id}\` may not read the queue's verdict: \`main\` still needs what it makes`);
    const verify = jobs.find((job) => job.id === 'verify');
    if (!verify || !/"\$\{QUEUE_PASSED\}" = "true" \] \\\n\s+&& \[\[ "\$\{job\}" =~ \^\(UNIT\|SITE\|SAMPLES\)\$ \]\]/.test(verify.body)) {
      wrong.push('`verify` must accept `skipped` only from UNIT, SITE and SAMPLES, and only when the queue passed');
    }
    for (const problem of wrong) problems.push(`ci.yml: ${problem}. See docs/operations.md.`);
    note('verdict', !wrong.length, 'ci.yml queue — a push to main reuses only a merge-queue pass of the same commit');
  }
}

/*
 * The third way: on a pull request, a suite `scope` leaves to the merge queue.
 * Only a pull request may leave one out, the queue must run what it left, and
 * `ci` accepts a skip from no job but the two `scope` can skip.
 */
{
  const jobs = jobsOf('.github/workflows/ci.yml').map((job) => ({
    id: job.id,
    body: job.body.map(({ text }) => text).join('\n'),
  }));
  const scope = jobs.find((job) => job.id === 'scope');
  const readers = jobs.filter((job) => /needs\.scope\.outputs\./.test(job.body));
  if (readers.length) {
    const wrong = [];
    if (!scope || !/^ {4}if: github\.event_name == 'pull_request'$/m.test(scope.body)) wrong.push("`scope` must be `if: github.event_name == 'pull_request'`, or the queue could skip what a pull request left to it");
    for (const { id } of readers) if (!['visual', 'site', 'samples', 'verify'].includes(id)) wrong.push(`\`${id}\` may not be left to the queue: it is what fails on pull requests`);
    const verify = jobs.find((job) => job.id === 'verify');
    if (!verify || !/"\$\{GITHUB_EVENT_NAME\}" = "pull_request" \] \\\n\s+&& \{ \[ "\$\{job\}=\$\{DEFER_SITE\}" = "SITE=true" \] \|\| \[ "\$\{job\}=\$\{DEFER_SAMPLES\}" = "SAMPLES=true" \]; \}/.test(verify.body)) {
      wrong.push('`verify` must accept a skip `scope` asked for only on a pull request, and only from SITE and SAMPLES');
    }
    for (const problem of wrong) problems.push(`ci.yml: ${problem}. See docs/operations.md.`);
    note('verdict', !wrong.length, 'ci.yml scope — only a pull request leaves a suite out, and the merge queue runs it');
  }
}

/*
 * Who may *record* the verdict. `visual` is sharded, so a leg reaching its
 * last step means only that its own slice passed — a marker saved there would
 * claim a verdict the other legs had not reached. So `visual` must not save
 * it; the job that does must `need` it and run only on its success, which for
 * a matrix is every leg succeeding. And if `visual` reuses a verdict, some job
 * has to record one, or the reuse is dead code that reads as a feature.
 */
{
  /*
   * The lines of each step in a job body, split at `      - ` — a linear scan.
   * These used to be one regex per question with a nested lazy quantifier over
   * whitespace-and-line, which backtracked catastrophically: a download step
   * whose `pattern:` did not match spun `check:governance` at 100% CPU for
   * sixteen minutes. A gate that can hang on malformed input is a gate that
   * waits out its job ceiling and reports `cancelled`.
   */
  const stepsOf = (body) => {
    const out = [];
    for (const line of body.split('\n')) {
      if (/^ {6}- /.test(line)) out.push([]);
      if (out.length) out.at(-1).push(line.trim());
    }
    return out;
  };
  const stepUses = (step, action) => step.some((l) => l.replace(/^- /, '').startsWith(`uses: ${action}@`));
  const stepHas = (step, re) => step.some((l) => re.test(l));
  const ciJobsFull = jobsOf('.github/workflows/ci.yml').map((job) => ({
    id: job.id,
    body: job.body.map(({ text }) => text).join('\n'),
  }));
  // A job saves the verdict when it has a cache-save step keyed on the
  // verdict key: `visual`'s own step output, or the one it exports.
  const saves = (body) =>
    stepsOf(body).some(
      (step) =>
        stepUses(step, 'actions/cache/save') &&
        stepHas(step, /^key:\s*\$\{\{\s*(?:needs\.visual\.outputs\.key|steps\.inputs\.outputs\.key)\s*\}\}$/),
    );
  const visual = ciJobsFull.find((job) => job.id === 'visual');
  const recorders = ciJobsFull.filter((job) => job.id !== 'visual' && saves(job.body));
  if (visual && saves(visual.body)) {
    problems.push(
      'ci.yml `visual` saves the verdict itself. It is sharded, so one leg finishing says ' +
        'nothing about the others — record it in a job that `needs: [visual]`.',
    );
  }
  const imageOf = (body) => /^ {4}container:\n {6}image:\s*(\S+)\s*$/m.exec(body)?.[1];
  for (const job of recorders) {
    // A cache is matched on its compression as well as its key, and the image
    // and the runner compress differently. A verdict saved outside the image it
    // is looked up in is never found, and nothing reports it: every run is green
    // and every run does the work again.
    const sameImage = Boolean(visual) && imageOf(job.body) === imageOf(visual.body);
    if (!sameImage) {
      problems.push(
        `ci.yml \`${job.id}\` saves the visual verdict in ${imageOf(job.body) ?? 'no container'}, and ` +
          `\`visual\` looks it up in ${imageOf(visual?.body ?? '') ?? 'no container'}. The two compress caches ` +
          'differently, so the lookup never finds it. Run both in the same image.',
      );
    }
    const needs = /^\s{4}needs:\s*\[?[^\n]*\bvisual\b/m.test(job.body);
    const gated = /^\s{4}if:[^\n]*needs\.visual\.result == 'success'/m.test(job.body);
    // A pull request leaves most of the browser suites to the merge queue. The key means "the full matrix passed", so no
    // pull-request run may write it.
    const fullOnly = /^\s{4}if:[^\n|]* && github\.event_name != 'pull_request'$/m.test(job.body);
    if (!fullOnly) {
      problems.push(
        `ci.yml \`${job.id}\` saves the visual verdict on smoke runs. Gate it on ` +
          "`&& github.event_name != 'pull_request'`, or a later run reuses a scan nothing made.",
      );
    }
    if (!needs || !gated) {
      problems.push(
        `ci.yml \`${job.id}\` saves the visual verdict but ${!needs ? 'does not `need` visual' : ''}` +
          `${!needs && !gated ? ' and ' : ''}${!gated ? "is not gated on `needs.visual.result == 'success'`" : ''}. ` +
          'A verdict recorded before every shard passed is a verdict nobody earned.',
      );
    }
    // The job's outputs carry one leg's key. During an image rollout the legs
    // can compute different keys, or one can hit while another misses, so the
    // recorder must compare every leg's decision and save only on agreement.
    const collects = stepsOf(job.body).some(
      (step) => stepUses(step, 'actions/download-artifact') && stepHas(step, /^pattern:\s*verdict-key-\*$/),
    );
    const compares = /- name: Agreed Key\n\s+id: agreed\n/.test(job.body);
    const saveGated = /- name: Save Verdict\n\s+if: steps\.agreed\.outputs\.ok == 'true'\n/.test(job.body);
    const published = visual && /name:\s*verdict-key-\$\{\{\s*matrix\.shard\s*\}\}/.test(visual.body);
    if (!collects || !compares || !saveGated || !published) {
      problems.push(
        `ci.yml \`${job.id}\` saves the visual verdict without confirming every shard agreed on it ` +
          `(${[!published && 'visual uploads no `verdict-key-${{ matrix.shard }}`', !collects && 'no download of `verdict-key-*`',
            !compares && 'no `Agreed Key` step (id: agreed)', !saveGated && "`Save Verdict` not gated on `steps.agreed.outputs.ok == 'true'`"]
            .filter(Boolean).join('; ')}). A job output holds one leg's key; legs on different runner images disagree.`,
      );
    }
    note('verdict', sameImage && fullOnly && needs && gated && collects && compares && saveGated && published, `ci.yml ${job.id} — records the verdict off pull requests only, after every visual shard, when all legs agree`);
  }
  if (visual && /steps\.verdict\./.test(visual.body) && !recorders.length) {
    problems.push(
      'ci.yml `visual` looks a verdict up, but no job records one — the reuse can never hit.',
    );
  }
}

/* ------------------------------------------------------------------ *
 * Rule 4 — the published packages are one release.
 *
 * Which packages those are, and what each manifest must hold for the one
 * build, the one packed check and the one staging run to work on it, is
 * `manifestProblems` in the packaging package, which has the tests. This is
 * where it fails a pull request: a second package with a version or a build of
 * its own is otherwise found when its release is staged.
 * ------------------------------------------------------------------ */

{
  const published = checkManifests(REPO_ROOT);
  for (const problem of published.problems) problems.push(`${problem} See docs/adr/0022-what-the-package-ships.md.`);
  for (const one of published.packages) {
    note('packages', !published.problems.some((problem) => problem.includes(one.name)), `${one.directory} — ${one.name}@${one.manifest.version}`);
  }
}

/* ------------------------------------------------------------------ */

if (listing) {
  const sections = ['pins', 'ceilings', 'uploads', 'roster', 'names', 'scripts', 'rules', 'citations', 'render', 'verdict', 'packages'];
  for (const section of sections) {
    const rows = census.filter((row) => row.section === section);
    if (!rows.length) continue;
    console.log(`\n${section.toUpperCase()} — ${rows.length} site${rows.length === 1 ? '' : 's'}`);
    for (const row of rows) console.log(`  ${row.ok ? '[ OK ]' : '[FAIL]'} ${row.text}`);
  }
  console.log('');
}

if (problems.length) {
  console.error(`\nGovernance problems (${problems.length}):\n`);
  for (const problem of problems) console.error(`  - ${problem}\n`);
  process.exit(1);
}

console.log(
  `Governance OK — ${pinnedTo.size} actions pinned across ${WORKFLOWS.length} workflow files, ` +
    `${ALL_JOBS.length} jobs with ceilings, ${runsInCi.size} gates wired, ` +
    `${SCRIPT_FILES.length} scripts reachable, ` +
    `${AGENT_RULES.size} numbered rules.`,
);
