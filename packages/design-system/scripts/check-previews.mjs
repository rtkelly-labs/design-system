#!/usr/bin/env node
/**
 * Every component has a preview beside it, and somebody has looked at it since the component changed.
 *
 * A preview is a summary and a drawing (`src/lib/preview.ts`). Neither can be derived from the
 * component, so neither can be tested against it. What can be tested is whether the code they were
 * checked against is still the code. When it is not, a person or an agent looks again and says so.
 *
 *   node scripts/check-previews.mjs                     fail on a missing or an unreviewed preview
 *   node scripts/check-previews.mjs --list              every preview, its entries and its state
 *   node scripts/check-previews.mjs --reviewed Badge …  record that these are right for today's code
 */

import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { CATALOGUED, GROUPS } from '../.storybook/sidebar.ts';
import { ROOT } from './module-graph.mjs';
import { fingerprint, previewProblems, stamp } from './previews.mjs';

/** Component files that need no preview, each with the reason. */
const EXEMPT = {
  'src/components/A11yProvider.tsx': 'A context provider. It draws nothing.',
  'src/components/displaySettingRows.tsx': 'The rows inside A11ySettings and DisplaySettings, which have previews.',
  'src/components/DirectionProvider.tsx': 'A context provider. It draws nothing.',
  'src/components/Glyph.tsx': 'No story page of its own; Icons draws the set.',
  'src/components/LinkProvider.tsx': 'A context provider. It draws nothing.',
  'src/components/LocaleProvider.tsx': 'A context provider. It draws nothing.',
  'src/components/PageJump.tsx': 'Internal to TablePagination.',
  'src/components/StagedFiles.tsx': 'No story page of its own; FileDrop shows it.',
  'src/components/Table.tsx': 'No story page of its own; DataTable is made of it.',
  'src/components/ThemeProvider.tsx': 'A context provider. It draws nothing.',
  'src/components/backgroundMotion.tsx': 'Internal to GeneratedBackground.',
  'src/components/calendar.tsx': 'Internal to the date fields.',
  'src/components/docs/DocsLinkProvider.tsx': 'A context provider. It draws nothing.',
  'src/components/docs/mdxComponents.tsx': 'A mapping object handed to MDXProvider, not a component.',
  'src/components/experiments/DesignSandbox.tsx': 'A bench for trying themes, not a component.',
  'src/components/experiments/ExperimentsView.tsx': 'A bench for trying ideas, not a component.',
  'src/components/fieldFrame.tsx': 'Internal to the form controls.',
  'src/components/ResetButton.tsx': 'Internal to A11ySettings and DisplaySettings.',
  'src/components/marketing/SectionGrid.tsx': 'Internal to the marketing sections.',
};

const files = readdirSync(path.join(ROOT, 'src'), { recursive: true })
  .map((file) => `src/${file.split(path.sep).join('/')}`)
  .sort();
const read = (file) => readFileSync(path.join(ROOT, file), 'utf8');

const components = files.filter((f) => f.startsWith('src/components/') && f.endsWith('.tsx') && !/\.(test|stories)\./.test(f));

const titles = files
  .filter((f) => f.endsWith('.stories.tsx'))
  .flatMap((f) => [...read(f).matchAll(/^\s*title:\s*'([^']+)'/gm)].map((m) => m[1].split('/')).filter(([group]) => GROUPS.includes(group)).slice(0, 1));
const known = titles.map((parts) => parts.at(-1));
const catalogued = titles.filter(([group]) => CATALOGUED.includes(group)).map((parts) => parts.at(-1));

const previews = await Promise.all(
  files
    .filter((f) => f.endsWith('.preview.ts'))
    .map(async (file) => {
      const base = file.replace(/\.preview\.ts$/, '');
      const subject = [`${base}.tsx`, `${base}.stories.tsx`].find((f) => existsSync(path.join(ROOT, f))) ?? null;
      const { preview } = await import(pathToFileURL(path.join(ROOT, file)).href);
      return { file, subject, code: subject && read(subject), preview };
    }),
);

const at = process.argv.indexOf('--reviewed');
if (at > 0) {
  // Named one by one on purpose: "all of them" is not something anyone has looked at.
  const names = process.argv.slice(at + 1);
  if (!names.length) {
    console.error('Name what you reviewed: pnpm previews:reviewed Badge');
    process.exit(1);
  }
  for (const name of names) {
    const hit = previews.find((p) => p.subject && path.basename(p.file, '.preview.ts') === name);
    const next = hit && stamp(read(hit.file), fingerprint(hit.code));
    if (!next) {
      console.error(hit ? `${hit.file} has no "  reviewed: ''," line to write to.` : `No preview file is named ${name}.preview.ts beside a component or a story.`);
      process.exit(1);
    }
    writeFileSync(path.join(ROOT, hit.file), next);
    console.log(`${hit.file} is reviewed against ${hit.subject} as it is now.`);
  }
  process.exit(0);
}

const problems = previewProblems({ components, exempt: EXEMPT, catalogued, known, previews });

if (process.argv.includes('--list')) {
  for (const p of previews) {
    console.log(`${problems.some((q) => q.file === p.file) ? 'LOOK' : 'ok  '} ${p.file}: ${Object.keys(p.preview.entries).join(', ')}`);
  }
  for (const [file, reason] of Object.entries(EXEMPT)) console.log(`none ${file}: ${reason}`);
}

if (problems.length) {
  console.error(`\n${problems.length} preview${problems.length === 1 ? '' : 's'} to look at:\n`);
  for (const { file, message } of problems) console.error(`  ${file} ${message}\n`);
  process.exit(1);
}
console.log(`${previews.length} previews, each reviewed against the code it describes.`);
