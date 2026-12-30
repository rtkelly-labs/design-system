// @vitest-environment node
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
/** A small repository: `DESIGN.md` at its root, the package where the checker expects it. */
let repo: string;
let fixture: string;

/**
 * A stand-in for the built `dist/index.d.ts`, which this job does not build
 * (`unit` writes no `dist/`). The real declarations are checked by
 * `pnpm check:doc-snippets` in `package`, after the build; this pins the
 * checker's own logic: a component, its props, and a closed union.
 */
const DECLARATIONS = `type ButtonVariant = 'quiet' | 'primary' | 'secondary' | 'tertiary' | 'inverse' | 'danger' | 'default';
interface ButtonProps {
    variant?: ButtonVariant;
    children?: unknown;
}
declare function Button(props: ButtonProps): unknown;

export { Button, type ButtonProps };
`;

beforeAll(() => {
  mkdirSync(path.join(ROOT, 'temp'), { recursive: true });
  repo = mkdtempSync(path.join(ROOT, 'temp', 'doc-snippets-'));
  fixture = path.join(repo, 'packages/design-system');
  for (const directory of ['scripts', 'dist', 'src/theme']) {
    mkdirSync(path.join(fixture, directory), { recursive: true });
  }
  for (const file of ['scripts/check-doc-snippets.mjs', 'src/theme/levels.ts']) {
    copyFileSync(path.join(ROOT, file), path.join(fixture, file));
  }
  writeFileSync(path.join(fixture, 'dist', 'index.d.ts'), DECLARATIONS);
  symlinkSync(path.join(ROOT, 'node_modules'), path.join(fixture, 'node_modules'), 'dir');
  writeFileSync(path.join(repo, 'DESIGN.md'), '');
  for (const file of ['AGENTS.md', 'CONTEXT.md']) {
    writeFileSync(path.join(fixture, file), '');
  }
});

afterAll(() => {
  if (repo) rmSync(repo, { recursive: true, force: true });
});

describe('documentation literal prop validation', () => {
  it.each([
    ['single quotes', "'pink'", 1],
    ['double quotes', '"pink"', 1],
    ['valid single quotes', "'tertiary'", 0],
  ] as const)('checks %s against the public Button variant union', (_name, value, status) => {
    writeFileSync(path.join(fixture, 'README.md'), `\`\`\`tsx\n<Button variant=${value}>GO</Button>\n\`\`\`\n`);
    const result = spawnSync(process.execPath, ['scripts/check-doc-snippets.mjs'], {
      cwd: fixture,
      encoding: 'utf8',
    });
    expect(result.status, result.stderr).toBe(status);
    if (status === 1) expect(result.stderr).toContain('must be one of: quiet, primary, secondary, tertiary, inverse, danger, default');
    else expect(result.stdout).toContain('Doc snippets OK');
  }, 15000);
});
