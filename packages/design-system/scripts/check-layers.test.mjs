// @vitest-environment node
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import config from '../.dependency-cruiser.mjs';
import { compare, violationsIn } from './check-layers.mjs';
import { REPO_ROOT } from './repo-root.mjs';

/**
 * A rule that matches nothing passes, and looks the same as one that is kept. So each rule is given a file that breaks
 * it, in a small package of its own, and the imports that are allowed are there too.
 */
const BREAKS = {
  'no-cycles': ['src/components/A.tsx', './B', { 'src/components/B.tsx': "import './A';" }],
  'theme-is-the-base': ['src/theme/a.ts', '../icons/Icon'],
  'theme-takes-only-types-from-lib': ['src/theme/b.ts', '../lib/theme'],
  'messages-hold-words': ['src/messages/a.ts', '../lib/theme'],
  'lib-knows-no-component': ['src/lib/a.ts', '../components/Button'],
  'icons-are-drawings': ['src/icons/a.tsx', '../components/Button'],
  'hooks-know-no-component': ['src/hooks/useA.ts', '../components/Button'],
  'components-know-no-domain': ['src/components/C.tsx', './docs/Figure'],
  'domains-are-separate': ['src/components/review/D.tsx', '../docs/Figure'],
  'shipped-never-imports-its-checks': ['src/components/E.tsx', '../stories/Fixture'],
  'values-and-words-need-no-react': ['src/messages/b.ts', 'react'],
  'interaction-stays-in-components': ['src/hooks/useB.ts', '@base-ui/react'],
};

const ALLOWED = {
  'src/lib/theme.ts': 'export const role = 1; export type Role = string;',
  'src/icons/Icon.tsx': "import '../lib/theme';",
  'src/components/Button.tsx': "import '@base-ui/react'; import '../hooks/useC'; import '../icons/Icon';",
  'src/hooks/useC.ts': "import '../lib/theme';",
  'src/components/docs/Figure.tsx': "import '../Button'; import './Part';",
  'src/components/docs/Part.tsx': 'export {};',
  'src/components/saas/Page.tsx': "import '../docs/Figure'; import '../review/View';",
  'src/components/review/View.tsx': "import '../Button';",
  'src/stories/Fixture.tsx': "import '../components/saas/Page';",
  'src/theme/c.ts': "import type { Role } from '../lib/theme'; export type Mine = Role;",
  'src/hooks/useC.test.tsx': "import '../components/Button'; import '../stories/Fixture';",
  'node_modules/@base-ui/react/package.json': '{"name":"@base-ui/react","version":"1.0.0","exports":"./index.js"}',
  'node_modules/@base-ui/react/index.js': 'export {};',
  'node_modules/react/package.json': '{"name":"react","version":"19.0.0","exports":"./index.js"}',
  'node_modules/react/index.js': 'export {};',
  'package.json': '{"name":"planted","type":"module","dependencies":{"@base-ui/react":"1.0.0","react":"19.0.0"}}',
  'tsconfig.json': '{"compilerOptions":{"module":"esnext","moduleResolution":"bundler","jsx":"react-jsx"},"include":["src"]}',
};

describe('check-layers', () => {
  let root;
  let found;

  beforeAll(async () => {
    const temp = path.join(REPO_ROOT, 'temp');
    mkdirSync(temp, { recursive: true });
    root = mkdtempSync(path.join(temp, 'layers-'));
    const write = (files) => {
      for (const [file, text] of Object.entries(files)) {
        mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
        writeFileSync(path.join(root, file), text);
      }
    };
    write(ALLOWED);
    for (const [from, to, more = {}] of Object.values(BREAKS)) write({ [from]: `import '${to}';`, ...more });
    ({ found } = await violationsIn(root));
  });
  afterAll(() => rmSync(root, { recursive: true, force: true }));

  it('has a planted import for every rule', () => {
    expect(Object.keys(BREAKS).sort()).toEqual(config.forbidden.map((rule) => rule.name).sort());
  });

  it.each(Object.entries(BREAKS))('%s finds the import that breaks it', (rule, [from]) => {
    expect(found.filter((each) => each.rule.name === rule).map((each) => each.from)).toContain(from);
  });

  it('finds nothing in the files that keep the rules', () => {
    expect(found.filter((each) => each.from in ALLOWED)).toEqual([]);
  });

  it('fails on a new import, and on an exception that is no longer true', () => {
    const one = { rule: { name: 'r' }, from: 'a', to: 'b' };
    expect(compare([one], {})).toEqual({ fresh: [one], stale: [] });
    expect(compare([one], { 'r: a -> b': 'why' })).toEqual({ fresh: [], stale: [] });
    expect(compare([], { 'r: a -> b': 'why' })).toEqual({ fresh: [], stale: ['r: a -> b'] });
  });
});
