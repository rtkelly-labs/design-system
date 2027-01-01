import { cpSync } from 'node:fs';
import path from 'node:path';

import { definePackage } from '@umbound/design-system-packaging';
import { defineConfig } from 'tsup';

// How it is built is the same for every published package (ADR 0022). This names only what is this package's own.
export default defineConfig(
  definePackage({
    // `ReviewReportPage` is drawn with utilities, so an app that renders it has Tailwind read this package.
    utilities: true,
    // `cli.ts` is the `ds-report` bin. Nothing imports it, so it has no declaration file.
    commands: ['src/cli.ts'],
    // The templates ship as readable source: one to copy, one to read.
    assets(dist) {
      cpSync('src/templates', path.join(dist, 'templates'), { recursive: true });
    },
  }),
);
