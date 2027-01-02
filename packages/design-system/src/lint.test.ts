import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ESLint } from 'eslint';
import { beforeAll, describe, expect, it } from 'vitest';

import { authoredClasses } from '../scripts/authored-classes.mjs';

/**
 * Tests for the lint rules themselves.
 *
 * These are the only enforcement of two rules — address a colour by its role,
 * and do not name a class that does not exist — since the counting ratchet they
 * replaced is gone. A lint rule with no test is one you find out about on the
 * day it quietly stops matching, and both of these have already surprised me
 * once: my first probe of the classname rule injected a fake class into
 * `className={x.trim()}`, saw silence, and I read it as passing. It was a code
 * shape the rule cannot traverse.
 *
 * Deliberately run through the real `ESLint` API against the repo's own
 * `eslint.config.mjs` rather than against a hand-built config. Most of what can
 * break here is configuration, not rule logic: the file globs that keep
 * `levels.ts` out of scope, `cssConfigPath` pointing at the plural filename,
 * `recipe` being in the traversed function list, and the whitelist being derived
 * rather than typed. A synthetic config would test none of that.
 */

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

let eslint: ESLint;

/*
 * Warm the linter here rather than inside the first test.
 *
 * `new ESLint()` is cheap; the first `lintText()` is not — it resolves the flat
 * config, loads `typescript-eslint` and both local plugins, and builds the
 * stylesheet index `no-custom-classname` reads. That cost used to land inside
 * whichever test ran first, which took ~2.3s alone and over 9s under full-suite
 * parallel load, against a 5s default timeout. The test failed on four separate
 * branches and passed in isolation every time (#173).
 *
 * Paying it in a hook with its own generous timeout makes the tests measure the
 * rules rather than the machine's spare capacity.
 */
beforeAll(async () => {
  eslint = new ESLint({ cwd: ROOT });
  await eslint.lintText('export const _warm = 1;\n', {
    filePath: path.join(ROOT, 'src/components/__lint_warmup__.tsx'),
    warnIgnored: false,
  });
}, 180_000);

/** Lint a fragment as if it were a component, which is what the config scopes to. */
async function lintComponent(code: string): Promise<string[]> {
  const [result] = await eslint.lintText(code, {
    filePath: path.join(ROOT, 'src/components/__lint_fixture__.tsx'),
    warnIgnored: false,
  });
  return (result?.messages ?? []).map((m) => `${m.ruleId}: ${m.message}`);
}

const wrap = (body: string) => `export const C = () => (${body});\n`;

describe('no-colour-literals', () => {
  it.each([
    ['hex literal', `<div style={{ color: '#ff0000' }} />`, 'Hex literals'],
    ['raw palette utility', `<div className="bg-zinc-900" />`, 'Literal Tailwind palette utilities'],
    ['legacy alias', `<div className="text-brutalist-cyan" />`, 'Legacy brutalist-* colour aliases'],
    ['dark: colour variant', `<div className="dark:bg-surface-base" />`, 'dark: colour variants'],
  ])('rejects a %s', async (_name, body, label) => {
    const messages = await lintComponent(wrap(body));
    expect(messages.join('\n')).toContain(label);
  });

  it('accepts a role', async () => {
    expect(await lintComponent(wrap(`<div className="bg-surface-raised text-content-muted" />`))).toEqual([]);
  });

  it('reads inside a template literal, where composed class strings live', async () => {
    const messages = await lintComponent(
      `const x = 'a';\nexport const C = () => <div className={\`bg-zinc-900 \${x}\`} />;\n`,
    );
    expect(messages.join('\n')).toContain('Literal Tailwind palette utilities');
  });

  /**
   * The counting ratchet this replaced flagged `text-white` inside
   * `const FORBIDDEN = /…text-white…/` — the regex in `Input.test.tsx` that
   * asserts a component emits no palette class. It counted the test that
   * enforces the rule as breaking it. Six of its 200 were this.
   */
  it('does not mistake a regex literal for a class', async () => {
    expect(
      await lintComponent(`export const FORBIDDEN = /brutalist-|text-white|bg-zinc-900|#000000/;\n`),
    ).toEqual([]);
  });

  it('reports every occurrence in one string, not just the first', async () => {
    const messages = await lintComponent(wrap(`<div className="bg-zinc-900 text-zinc-400" />`));
    expect(messages).toHaveLength(2);
  });
}, 30_000);

describe('no-custom-classname', () => {
  it('rejects a utility that exists in no namespace', async () => {
    const messages = await lintComponent(wrap(`<div className="bg-totallyfake-500" />`));
    expect(messages.join('\n')).toContain('bg-totallyfake-500');
  });

  it('rejects an authored-looking class that no stylesheet defines', async () => {
    const messages = await lintComponent(wrap(`<div className="docs-imaginary" />`));
    expect(messages.join('\n')).toContain('docs-imaginary');
  });

  /**
   * The whitelist is derived from the stylesheets. Without that this rule flags
   * every real docs-chrome class as loudly as a dead one — 51 of them — which is
   * what made it look unusable here.
   */
  it('accepts a class the stylesheets really define', async () => {
    const real = authoredClasses().find((c) => c.startsWith('docs-'));
    expect(real).toBeDefined();
    expect(await lintComponent(wrap(`<div className="${real}" />`))).toEqual([]);
  });

  /**
   * `recipe` is this repo's own builder, and it is not in the plugin's default
   * function list. Without it configured the rule never looks inside a recipe —
   * which is where most class strings in this package live, so the rule would
   * appear to pass while checking almost nothing.
   */
  it('looks inside a recipe(), not only at JSX attributes', async () => {
    const messages = await lintComponent(
      `import { recipe } from '../lib/recipe';\nexport const s = recipe({ base: 'docs-imaginary' });\n`,
    );
    expect(messages.join('\n')).toContain('docs-imaginary');
  });

  /**
   * `cn` is traversed where a bare method call is not, which is the reason
   * `Card.tsx` composes with `cn(className)` rather than `className.trim()`.
   */
  it('looks inside cn()', async () => {
    const messages = await lintComponent(
      `import { cn } from '../lib/recipe';\nexport const C = () => <div className={cn('docs-imaginary')} />;\n`,
    );
    expect(messages.join('\n')).toContain('docs-imaginary');
  });
}, 30_000);

describe('stable-subscribe', () => {
  const store = (body: string, outside = '') => `import { useCallback, useSyncExternalStore } from 'react';
const read = () => 1;
${outside}
export function useStore(one: string) {
  ${body}
}
`;

  it.each([
    ['written in the call', `return useSyncExternalStore(() => () => {}, read);`],
    ['declared in the hook', `const subscribe = () => () => {};\n  return useSyncExternalStore(subscribe, read);`],
    ['a function statement in the hook', `function subscribe() { return () => {}; }\n  return useSyncExternalStore(subscribe, read);`],
    ['on one side of a condition', `return useSyncExternalStore(one ? () => () => {} : read, read);`],
  ])('rejects a subscribe function %s', async (_name, body) => {
    expect((await lintComponent(store(body))).join('\n')).toContain('design-system/stable-subscribe');
  });

  it.each([
    ['declared in the module', `return useSyncExternalStore(subscribe, read);`, `const subscribe = () => () => {};`],
    ['from useCallback', `const subscribe = useCallback(() => () => {}, [one]);\n  return useSyncExternalStore(subscribe, read);`, ''],
  ])('accepts one %s', async (_name, body, outside) => {
    expect((await lintComponent(store(body, outside))).join('\n')).not.toContain('design-system/stable-subscribe');
  });

  it('accepts one it is given', async () => {
    const messages = await lintComponent(
      `import { useSyncExternalStore } from 'react';\nexport const useStore = (subscribe: () => () => void) => useSyncExternalStore(subscribe, () => 1);\n`,
    );
    expect(messages.join('\n')).not.toContain('design-system/stable-subscribe');
  });
}, 30_000);

describe('awaited-properties', () => {
  const lintTest = async (body: string) => {
    const [result] = await eslint.lintText(`import * as fc from 'fast-check';\nit('holds', async () => { ${body} });\n`, {
      filePath: path.join(ROOT, 'src/lib/__lint_fixture__.test.ts'),
      warnIgnored: false,
    });
    return (result?.messages ?? []).map((m) => m.ruleId);
  };

  it('rejects a property nothing waits for', async () => {
    expect(await lintTest('fc.assert(fc.property(fc.nat(), () => true));')).toEqual(['no-restricted-syntax']);
  });

  it.each(['await fc.assert(fc.property(fc.nat(), () => true));', 'return fc.assert(fc.property(fc.nat(), () => true));'])('accepts %s', async (body) => {
    expect(await lintTest(body)).toEqual([]);
  });
});

describe('scope', () => {
  /**
   * `src/theme/levels.ts` is all hex by design: ladder rule 4 makes every level
   * colour a literal so `check:contrast` can audit 200 role pairs without a
   * browser. If the config ever widens to cover it, the rule reports the design
   * as the bug and the obvious way to quieten it deletes what makes the ladder
   * auditable.
   */
  it('does not lint the theme definition', async () => {
    const [result] = await eslint.lintText(`export const L = { ground: '#0a0a1a' };\n`, {
      filePath: path.join(ROOT, 'src/theme/levels.ts'),
      warnIgnored: false,
    });
    expect(result?.messages ?? []).toEqual([]);
  });
}, 30_000);

describe('once-a-page', () => {
  const second = async (jsx: string) => (await lintComponent(`import { Button } from './Button';\nimport { Button as Action } from './Button';\nimport { PageHeader } from './PageHeader';\nimport { Card } from './Card';\n${wrap(jsx)}`)).filter((m) => m.startsWith('design-system/once-a-page'));

  it.each([
    ['two strong buttons', '<div><Button weight="strong">Publish</Button><p><Button weight="strong">Save</Button></p></div>'],
    ['two under a fragment', '<><Card weight="strong" /><Card weight="strong" /></>'],
    ['two titles', '<main><h1>Runs</h1><h1>Jobs</h1></main>'],
    ['two cards, one in the first of two branches', '<main>{Math.random() > 0.5 ? <Card weight="strong" /> : <Button weight="strong">Stop</Button>}<Card weight="strong" /></main>'],
    ['two cards, one in the second of two branches', '<main>{Math.random() > 0.5 ? <Button weight="strong">Stop</Button> : <Card weight="strong" />}<Card weight="strong" /></main>'],
    ['one for each item, in the second of two branches', '<div>{Math.random() > 0.5 ? <Card weight="strong" /> : [1, 2].map((n) => <Card key={n} weight="strong" />)}</div>'],
    ['two in one tab', `<div>{tab === 'runs' && <h1>Runs</h1>}{tab === 'runs' && <h1>Jobs</h1>}</div>`],
    ['two on different conditions', `<div>{tab === 'runs' && <h1>Runs</h1>}{size === 'lg' && <h1>Jobs</h1>}</div>`],
    ['a tab and what is beside it', `<div><h1>Team</h1>{tab === 'runs' && <h1>Runs</h1>}{tab === 'jobs' && <p>None</p>}</div>`],
    ['two page headers', '<><PageHeader title="Runs" /><PageHeader title="Jobs" /></>'],
    ['two under another name', '<div><Action weight="strong">Publish</Action><Action weight="strong">Save</Action></div>'],
    ['one for each item, with nothing round them', '[1, 2].map((n) => <Card key={n} weight="strong" />)'],
    ['one for each item, chosen in a block', '[1, 2].map((n) => { if (n > 1) return null; return <Card key={n} weight="strong" />; })'],
    ['one for each item', '<ul>{[1, 2].map((n) => <Card key={n} weight="strong" />)}</ul>'],
  ])('reports %s once', async (_name, jsx) => { expect(await second(jsx)).toHaveLength(1); });

  it.each([
    ['one of each kind', '<main><h1>Runs</h1><Card weight="strong"><Button weight="strong">Publish</Button></Card></main>'],
    ['two that are never on screen together', '<div>{Math.random() > 0.5 ? <Button weight="strong">Stop</Button> : <Button weight="strong">Go</Button>}</div>'],
    ['a fallback', '<main>{Math.random() > 0.5 && <h1>Runs</h1> || <h1>Jobs</h1>}</main>'],
    ['one for each tab', `<div>{tab === 'runs' && <PageHeader title="Runs" />}{tab === 'jobs' && <PageHeader title="Jobs" />}</div>`],
    ['one for each tab, under a fragment', `<>{page.tab === 'runs' && <h1>Runs</h1>}{page.tab === 'jobs' && <h1>Jobs</h1>}</>`],
    ['the item that was chosen', '<ul>{[1, 2].map((n) => <Card key={n} weight={n === 1 ? "strong" : "quiet"} />)}</ul>'],
  ])('leaves %s', async (_name, jsx) => { expect(await second(jsx)).toEqual([]); });
}, 30_000);

describe('one-constant', () => {
  const at = async (file: string, code: string) => {
    const [result] = await eslint.lintText(code, { filePath: path.join(ROOT, 'src', file), warnIgnored: false });
    return (result?.messages ?? []).filter((m) => m.ruleId === 'design-system/one-constant').map((m) => m.message);
  };
  const SEVERITIES = "['critical', 'warning', 'info']";

  it.each([
    ['a number another module has under the same name', 'const DIMMED = 0.25;', 'This is also `DIMMED` in src/constants/drawing.ts'],
    ['a list another module has under any name', `const WORST: readonly string[] = ${SEVERITIES};`, 'This is also `SEVERITY_ORDER`'],
    ['the same date', 'const now = Date.UTC(2026, 9, 22, 14, 0);', 'This is also `EXAMPLE_NOW`'],
    ['a long number that has a name', 'export const later = (time: number) => time + 86_400_000;', 'This is `DAY` from src/constants/time.ts.'],
    ['one written as a sum', 'export const later = (time: number) => time + 24 * 60 * 60 * 1000;', 'This is `DAY`'],
    ['one that is a part of a sum', 'export const later = (time: number) => time + 5 * 60_000;', 'This is `MINUTE`'],
  ])('reports %s once', async (_name, code, message) => {
    expect(await at('components/__lint_fixture__.tsx', code)).toEqual([expect.stringContaining(message)]);
  });

  it.each([
    ['a number that is only equal', 'const FADED = 0.25;'],
    ['a short number in the middle of something', 'export const half = (width: number) => width * 0.25;'],
    ['a constant that is imported', "import { DAY } from '../constants/time';\nexport const week = 7 * DAY;"],
    ['a list with something in it that is not written out', `export const all = (own: string) => [...${SEVERITIES}, own];`],
  ])('leaves %s', async (_name, code) => { expect(await at('components/__lint_fixture__.tsx', code)).toEqual([]); });

  it('leaves a test to say what it expects by hand', async () => {
    expect(await at('components/__lint_fixture__.test.tsx', 'const DAY = 86_400_000;')).toEqual([]);
  });

  it.each([
    ['a function', 'export const twice = (n: number) => n * 2;'],
    ['something that runs', "console.log('here');"],
    ['an enum, which runs too', 'export enum Depth { Near = Math.random() }'],
    ['a constant nothing else can have', 'const HIDDEN_DEPTH = 3;'],
    ['an import of what is not a constant', "import { cn } from '../lib/recipe';"],
  ])('keeps %s out of the folder', async (_name, code) => {
    expect(await at('constants/__lint_fixture__.ts', code)).toContain('Only constants are in this folder: `export const NAME = …`, written out, with nothing to run.');
  });

  it('reports what two files of the folder both have', async () => {
    expect(await at('constants/__lint_fixture__.ts', 'export const DAY = 86_400_000;')).toContainEqual(expect.stringContaining('This is also `DAY` in src/constants/time.ts'));
  });

  it('reads a number of any size', async () => { expect(await at('components/__lint_fixture__.tsx', 'const LARGEST = 9n;')).toEqual([]); });

  it('asks for a second user of what is in the folder', async () => {
    expect(await at('constants/__lint_fixture__.ts', 'export const DEPTH_OF_ONE_THING = 3;')).toEqual([expect.stringContaining('`DEPTH_OF_ONE_THING` is used by 0 other module(s)')]);
  });
}, 30_000);
