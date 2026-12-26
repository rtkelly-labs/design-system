/**
 * The consumer import sets, and how one is bundled.
 *
 * Two scripts ask questions of the same synthetic consumers:
 * `check-import-graph.mjs` asks which packages a set reaches (a gate), and
 * `evidence-bytes.mjs` asks how many bytes each package contributes (data,
 * never a gate). They read one list so the shape and the weight are always
 * measured on the same entry points.
 *
 * Each case is `import { … } from '@rtkelly-labs/design-system'`, bundled by
 * esbuild through the package's own name, so its `exports` map and its
 * `sideEffects` field decide what is reachable, exactly as they do in a
 * consumer's `node_modules`. `react` and `react-dom` are external, and every
 * imported binding is referenced so the thing being checked is not itself
 * shaken out.
 */

import path from 'node:path';

import esbuild from 'esbuild';

/** Everything a component that renders nothing interactive has no business carrying. */
export const HEAVY = [
  '@base-ui/react',
  '@floating-ui/dom',
  '@visx/shape',
  '@visx/axis',
  'd3-scale',
  'd3-shape',
  '@microcharts/react',
  '@tanstack/react-table',
  '@tanstack/react-virtual',
  '@tanstack/react-hotkeys',
];

/** Consumer import sets, each with the packages it must not reach. */
export const CASES = [
  { name: 'tokens', imports: ['LEVELS', 'isThemeLevel'], forbid: [...HEAVY, 'tailwind-variants', 'lucide-react'] },
  { name: 'button', imports: ['Button'], forbid: [...HEAVY, 'lucide-react'] },
  {
    name: 'select',
    imports: ['Select'],
    forbid: HEAVY.filter((name) => !['@base-ui/react', '@floating-ui/dom'].includes(name)),
  },
  {
    name: 'chart',
    imports: ['BarChart'],
    forbid: HEAVY.filter((name) => !['@visx/shape', '@visx/axis', 'd3-scale', 'd3-shape'].includes(name)),
  },
  {
    // The twelve names `rtkelly13/blog` imports, from #301.
    name: 'blog',
    imports: [
      'Card',
      'Tag',
      'Button',
      'PageTitle',
      'SectionContainer',
      'NoteBlock',
      'TLDR',
      'Pagination',
      'PageHeader',
      'BracketText',
      'LEVELS',
      'isThemeLevel',
    ],
    forbid: HEAVY,
  },
];

/** The package an esbuild input path belongs to, or null for this package's own files. */
export const packageOf = (input) => {
  const match = /.*node_modules\/((?:@[^/]+\/)?[^/]+)\//.exec(input.split(path.sep).join('/'));
  return match ? match[1] : null;
};

/** Bundling options a consumer's bundler approximates: minified ESM, React supplied. */
export const CONSUMER_BUILD = {
  bundle: true,
  minify: true,
  write: false,
  metafile: true,
  format: 'esm',
  platform: 'browser',
  external: ['react', 'react-dom', 'react/jsx-runtime'],
  define: { 'process.env.NODE_ENV': '"production"' },
  logLevel: 'silent',
};

/**
 * Bundle one case through the package at `packageDir`.
 *
 * Returns the output bytes and, per contributing package, the bytes it left
 * in the output (`bytesInOutput`, minified, before compression). `inputs`
 * lists every file esbuild *read*; only the ones with output bytes are in the
 * consumer's bundle.
 */
export async function bundleCase(packageDir, { imports }) {
  const contents =
    `import { ${imports.join(', ')} } from '@rtkelly-labs/design-system';\n` +
    `globalThis.__keep(${imports.join(', ')});\n`;
  const result = await esbuild.build({
    ...CONSUMER_BUILD,
    stdin: { contents, resolveDir: packageDir, loader: 'js' },
  });
  const contributed = Object.values(result.metafile.outputs)[0].inputs;
  const packages = new Map();
  for (const [input, { bytesInOutput }] of Object.entries(contributed)) {
    if (bytesInOutput <= 0) continue;
    const name = packageOf(input) ?? '@rtkelly-labs/design-system';
    packages.set(name, (packages.get(name) ?? 0) + bytesInOutput);
  }
  return { output: Buffer.from(result.outputFiles[0].contents), packages };
}
