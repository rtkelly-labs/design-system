import { cpSync } from 'node:fs';
import path from 'node:path';

import { definePackage } from '@umbound/design-system-packaging';
import { defineConfig } from 'tsup';

import { MODULES, SRC } from './scripts/module-graph.mjs';

// How it is built is the same for every published package (ADR 0022). This names only what is this package's own.
export default defineConfig(
  definePackage({
    ...MODULES,
    // The CSS contract and the fonts it names ship beside the JavaScript.
    assets(dist) {
      for (const file of ['styles.css', 'theme.css', 'theme.strict.css', 'prose.css']) cpSync(path.join(SRC, file), path.join(dist, file));
      cpSync(path.join(SRC, 'fonts'), path.join(dist, 'fonts'), { recursive: true });
    },
  }),
);
