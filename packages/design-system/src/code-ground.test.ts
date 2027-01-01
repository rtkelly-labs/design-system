import { readFileSync } from 'node:fs';
import path from 'node:path';
import { expect, it } from 'vitest';

/** Code is drawn on `codeGround`, which the syntax colours are checked against (DESIGN.md §5). */
it.each([
  ['the pane', 'code.tsx', /data-scroller[\s\S]*?className="([^"]*)"/],
  ['the line numbers', 'surface.tsx', /'(sticky left-0[^']*)'/],
])("the samples' editor draws %s on the code ground", (_, file, element) => {
  const source = readFileSync(path.resolve(import.meta.dirname, '../../../apps/samples/src/apps/editor', file), 'utf8');
  expect(element.exec(source)?.[1]).toContain('bg-code-ground');
});
