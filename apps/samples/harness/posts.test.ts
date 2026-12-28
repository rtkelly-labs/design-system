/** What a post has to keep to be readable on a phone, and to be the same every time it is saved. */

import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { BACKGROUNDS } from '@rtkelly-labs/design-system';
import { renderSvg } from '@rtkelly-labs/mermaid-toolkit';
import { FLASH_HEIGHT, FLASH_WIDTH, MOST_FLASHES, mostFlashes } from './flash.ts';
import { POST_FORMATS } from '../src/posts/formats.ts';
import { AT } from '../src/posts/countdown/timing.ts';
import { during, steadily } from '../src/posts/motion.ts';
import { POSTS, framesIn } from '../src/posts/posts.ts';

const DIR = path.join(import.meta.dirname, '../src/posts');
const sources = readdirSync(DIR, { recursive: true, encoding: 'utf8' }).filter((file) => /\.tsx?$/.test(file)).map((file) => ({ file, text: readFileSync(path.join(DIR, file), 'utf8') }));

test('each format is saved at the size its network asks for', () => {
  const saved = Object.fromEntries(Object.entries(POST_FORMATS).map(([id, f]) => [id, [f.width * f.scale, f.height * f.scale]]));
  assert.deepEqual(saved, { story: [1080, 1920], portrait: [1080, 1350], square: [1080, 1080], link: [1200, 630], video: [1920, 1080] });
});

test('a post has an id of its own, a clip of whole frames, and a background that exists', () => {
  assert.equal(new Set(POSTS.map((post) => post.id)).size, POSTS.length);
  for (const post of POSTS) {
    assert.match(post.id, /^[a-z0-9-]+$/);
    assert.ok(framesIn(post) >= 2, post.id);
    if (post.kind === 'announce') assert.ok(BACKGROUNDS.some((each) => each.name === post.background), post.background);
  }
});

test('the number post counts the backgrounds the package has', () => {
  const post = POSTS.find((each) => each.id === 'number');
  assert.equal(post?.kind === 'number' && post.value, BACKGROUNDS.length);
});

test('movement starts at nothing and ends complete', () => {
  for (const move of [during, steadily]) {
    assert.equal(move(0, 0.1, 0.5), 0);
    assert.equal(move(0.5, 0.1, 0.5), 1);
    assert.equal(move(1, 0.1, 0.5), 1);
  }
});

test('nothing in a post is set smaller than 14px, or moves by a clock', () => {
  for (const { file, text } of sources) {
    assert.doesNotMatch(text, /\btext-(xs|caption)\b|text-\[(\d|1[0-3])px\]/, `${file}: small type`);
    assert.doesNotMatch(text, /\b(transition|animate)-|Date\.now|Math\.random|setTimeout|setInterval/, `${file}: a clock`);
  }
});

test('the package\'s Mermaid theme answers every property a drawing asks for', () => {
  const css = readFileSync(path.join(import.meta.dirname, '../node_modules/@rtkelly-labs/design-system/dist/mermaid.css'), 'utf8');
  const set = new Set([...css.matchAll(/(--pele-[a-z0-9-]+):/g)].map((match) => match[1]));
  const drawings = [
    'graph LR\n A[One] -->|yes| B{Two}\n B --> C[(Three)]',
    'sequenceDiagram\n A->>B: Ask\n B-->>A: Answer',
    'pie title Parts\n "a" : 1\n "b" : 2\n "c" : 3',
    'classDiagram\n class A {\n +run()\n }\n A <|-- B',
    'stateDiagram-v2\n [*] --> Open\n Open --> [*]',
  ];
  const asked = new Set(drawings.flatMap((source) => [...renderSvg(source).svg.matchAll(/var\((--pele-[a-z0-9-]+)/g)].map((match) => match[1])));
  assert.ok(asked.size > 8, 'the drawings ask for colours');
  assert.deepEqual([...asked].filter((name) => !set.has(name)), []);
});

test('a flicker is counted, and one change of theme is not', () => {
  const size = FLASH_WIDTH * FLASH_HEIGHT * 3;
  const clip = (value: (frame: number) => number) => Uint8Array.from({ length: size * 60 }, (_, at) => value(Math.floor(at / size)));
  assert.equal(mostFlashes(clip((frame) => (frame < 30 ? 30 : 243)), 30), 0);
  assert.ok(mostFlashes(clip((frame) => (Math.floor(frame / 3) % 2 ? 30 : 243)), 30) > MOST_FLASHES);
});

test('the countdown is as long as its beats, and ends on two still seconds', () => {
  assert.equal(framesIn(POSTS.find((post) => post.id === 'countdown')!), AT.end);
  assert.ok(AT.end - AT.homeEnd >= 60);
});
