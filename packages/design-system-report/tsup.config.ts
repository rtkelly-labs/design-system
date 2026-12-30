import { copyFileSync, cpSync } from 'node:fs';

import { rolldown } from 'rolldown';
import { dts } from 'rolldown-plugin-dts';
import { defineConfig } from 'tsup';

/**
 * `dist/index.d.ts`, from TypeScript 7. tsup's own declaration step needs the compiler API that ended with 6.
 * For the importable entry only: `cli.ts` is a `bin`, nothing imports it, so it has no exported types.
 */
async function buildTypes() {
  const bundle = await rolldown({
    input: './src/index.ts',
    external: /^[^./]/, // every package stays an import
    checks: { pluginTimings: false },
    plugins: [dts({ dtsOnly: true, generator: 'tsgo', tsconfig: 'tsconfig.build.json', typecheck: true, sourcemap: false })],
  });
  await bundle.write({ dir: 'dist', format: 'esm' });
  await bundle.close();
  copyFileSync('dist/index.d.ts', 'dist/index.d.cts');
}

export default defineConfig({
  // Two entries: the library and the bin. Everything this package touches at
  // runtime — esbuild, tailwindcss, the design system — is a peer, so tsup
  // externalises it automatically and the bundle stays small.
  entry: ['src/index.ts', 'src/cli.ts'],
  format: ['cjs', 'esm'],
  dts: false,
  splitting: false,
  sourcemap: true,
  clean: true,
  // `cli.ts` carries a shebang; without this the CJS build strips it and `bin`
  // points at a file the shell cannot execute.
  shims: true,
  async onSuccess() {
    // The templates ship as readable source: one to copy, one to read.
    cpSync('src/templates', 'dist/templates', { recursive: true });
    // `pnpm dev` started on a type error prints it and waits for the fix. Anything else fails.
    await buildTypes().catch((error) => {
      if (!process.argv.includes('--watch')) throw error;
      console.error(error.message);
    });
  },
});
