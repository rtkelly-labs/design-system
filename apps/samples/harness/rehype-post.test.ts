import assert from 'node:assert/strict';
import { test } from 'node:test';
import { compile } from '@mdx-js/mdx';
import rehypePost from '../mdx/rehype-post.mjs';

const build = async (source: string) => String(await compile(source, { rehypePlugins: [rehypePost], jsx: true }));

test('the contents are the headings, with the ids the headings have', async () => {
  const out = await build('## Set up\n\n### With `pnpm`\n\n## Set up\n\n#### Too deep');
  const toc = JSON.parse(JSON.parse(/toc = JSON\.parse\((".*")\)/.exec(out)?.[1] ?? '""')) as { id: string; title: string; depth: number }[];
  assert.deepEqual(toc, [
    { id: 'set-up', title: 'Set up', depth: 2 },
    { id: 'with-pnpm', title: 'With pnpm', depth: 3 },
    { id: 'set-up-1', title: 'Set up', depth: 2 },
  ]);
  for (const { id } of toc) assert.ok(out.includes(`id="${id}"`), id);
});

test('a fence is coloured by role, and keeps its language and its title', async () => {
  const out = await build('```ts title="a.ts"\nconst a = 1;\n```');
  assert.match(out, /title="a\.ts"/);
  assert.match(out, /language-ts/);
  assert.match(out, /var\(--shiki-token-keyword\)/);
  assert.doesNotMatch(out, /#[0-9a-f]{6}/i);
});

test('a fence with no language is left as written, and an unknown one is refused', async () => {
  assert.doesNotMatch(await build('```\n$ pnpm test\n```'), /shiki/);
  await assert.rejects(build('```tyescript\nlet a\n```'), /No highlighting for `tyescript`/);
});
