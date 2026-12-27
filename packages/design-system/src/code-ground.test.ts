import { readFileSync } from 'node:fs';
import path from 'node:path';
import { expect, it } from 'vitest';

/** Code is drawn on `codeGround`, which the syntax colours are checked against (DESIGN.md §5). */
it.each(['EditorPane', 'DiffPane'])("the site's editor example draws its %s on the code ground", (pane) => {
  const source = readFileSync(path.resolve(import.meta.dirname, '../../../apps/site/src/examples/editor/workbench.tsx'), 'utf8');
  const body = source.slice(source.indexOf(`function ${pane}(`));
  // The first element the pane returns is the ground.
  expect(/return \(\s*<div className="([^"]*)"/.exec(body)?.[1]).toContain('bg-code-ground');
});
