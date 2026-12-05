/**
 * The package's own colour rules, held against these samples at budget zero.
 *
 * `scanTokenRules` is published so that a consumer can hold itself to the
 * rule the package holds itself to: no hex literals, no raw palette (hue)
 * classes, no legacy aliases, no `dark:` variant standing in for a level. The
 * samples are held to it at budget zero. Colour here is
 * addressed by role or it fails the build.
 *
 *   node scripts/check-tokens.mjs
 */

import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { TOKEN_RULES, scanTokenRules } from '@rtkelly-labs/design-system';

const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../src');
// The one exemption: candidate colours that are not in the package yet (see the file's header and AGENTS.md rule 5).
const SKIP = new Set(['proposals/candidates.ts']);

function walk(dir, found = []) {
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry);
    if (SKIP.has(path.relative(SRC, full).split(path.sep).join('/'))) continue;
    if (statSync(full).isDirectory()) walk(full, found);
    else if (/\.(tsx?|css|mdx)$/.test(entry)) found.push(full);
  }
  return found;
}

const files = walk(SRC);
const findings = files.flatMap((file) =>
  scanTokenRules(readFileSync(file, 'utf8')).map((f) => ({ ...f, file: path.relative(SRC, file) })),
);

if (findings.length) {
  const fixes = Object.fromEntries(TOKEN_RULES.map((r) => [r.id, r.fix]));
  console.error(`\nColour addressed by something other than a role (${findings.length}):\n`);
  for (const f of findings) console.error(`  src/${f.file}:${f.line}  ${f.match}  → ${fixes[f.ruleId]}`);
  process.exit(1);
}
console.log(`Tokens OK: ${files.length} files, 0 colour call sites outside the role vocabulary.`);
