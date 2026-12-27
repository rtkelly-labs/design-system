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

/** Each coloured piece of a fence, as `[text, role]`. */
const pieces = async (lang: string, code: string) =>
  [...(await build(`\`\`\`${lang}\n${code}\n\`\`\``)).matchAll(/color: "var\(--shiki-(?:token-)?([a-z-]+)\)"[^>]*>(?:\{"((?:[^"\\]|\\.)*)"\}|([^<]*))</g)]
    .map(([, role, quoted, plain]) => [(quoted === undefined ? plain : JSON.parse(`"${quoted}"`) as string).trim(), role]);
const roleOf = async (lang: string, code: string, text: string) => (await pieces(lang, code)).find(([piece]) => piece.includes(text))?.[1];

test('a tag and a CSS property are keywords, and a unit goes with its number', async () => {
  assert.equal(await roleOf('html', '<label for="a">Name</label>', 'label'), 'keyword');
  assert.equal(await roleOf('tsx', 'const a = <label>Name</label>;', 'label'), 'keyword');
  // Joined, so that `no-css.test.ts` does not take the sample for styling.
  const rule = ['.a {', 'padding: 2rem;', '}'].join('\n');
  assert.equal(await roleOf('css', rule, 'padding'), 'keyword');
  assert.equal(await roleOf('css', rule, '2'), 'constant');
  assert.equal(await roleOf('css', rule, 'rem'), 'constant');
});

test('a type is a type, built in or not, and a namespace is plain', async () => {
  const cs = 'using System.Linq;\npublic class Shop { public async Task<Order> Find(string id) => null; }';
  assert.equal(await roleOf('csharp', cs, 'public'), 'keyword');
  for (const type of ['Shop', 'Task', 'Order', 'string']) assert.equal(await roleOf('csharp', cs, type), 'type', type);
  assert.equal(await roleOf('csharp', cs, 'Find'), 'function');
  assert.equal(await roleOf('csharp', cs, 'Linq'), 'foreground');
  assert.equal(await roleOf('ts', 'let a: number;', 'number'), 'type');
  assert.equal(await roleOf('rust', 'let a: u32 = 1;', 'u32'), 'type');
  assert.equal(await roleOf('go', 'func f(a string) {}', 'string'), 'type');
});

test("a shell's bare words are plain, and its quoted ones are strings", async () => {
  const line = 'git push origin --porcelain "v1"';
  assert.equal(await roleOf('bash', line, 'origin'), 'foreground');
  assert.equal(await roleOf('bash', line, 'porcelain'), 'foreground');
  // Shiki's name for a quoted string in a shell; the page gives it the string's role.
  assert.equal(await roleOf('bash', line, 'v1'), 'string-expression');
});
