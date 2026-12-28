/**
 * Saves the posts in `src/posts/` as images, and as clips:
 *
 *   pnpm build                                        # once, and after a change
 *   pnpm posts                                        # every post, format and theme, as PNG
 *   pnpm posts --post chart --format story            # some of them; repeat a flag for more
 *   pnpm posts --post chart --format story --clip     # ... as an MP4 instead (needs ffmpeg)
 *   pnpm posts --url http://localhost:8131            # from `pnpm dev`, not from the build
 *
 * It says which posts do not fit their frame, and which clips flash more than
 * three times in a second, and fails if there are any.
 *
 * They go to temp/posts/<post>.<level>.<format>.png or .mp4.
 *
 * A post is laid out at its reading size and enlarged by the browser's device
 * scale, never by a CSS transform: a chart measures the box it is given, and a
 * transform makes that measurement wrong.
 *
 * A clip is one screenshot for each frame. The page draws the frame it is asked
 * for, so the same post gives the same frames on any machine at any speed.
 */

import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { existsSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { launchChromium } from '../harness/compendium/capture.ts';
import { FLASH_HEIGHT, FLASH_WIDTH, MOST_FLASHES, mostFlashes } from '../harness/flash.ts';
import { serveStatic } from '../harness/static.ts';
import { POST_FORMATS, POST_FORMAT_IDS } from '../src/posts/formats.ts';
import { POSTS, POST_FPS, framesIn } from '../src/posts/posts.ts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const LEVELS = ['slate', 'sketch'];
const PORT = 8139;

const fail = (message) => {
  console.error(`posts: ${message}`);
  process.exit(1);
};

const { values: flags } = parseArgs({
  options: {
    post: { type: 'string', multiple: true },
    format: { type: 'string', multiple: true },
    level: { type: 'string', multiple: true },
    clip: { type: 'boolean', default: false },
    url: { type: 'string' },
    out: { type: 'string', default: path.join(ROOT, 'temp/posts') },
  },
});

function choose(flag, known) {
  const unknown = (flags[flag] ?? []).filter((value) => !known.includes(value));
  if (unknown.length) fail(`no ${flag} "${unknown.join('", "')}". There is ${known.join(', ')}.`);
  return flags[flag] ?? known;
}

const posts = choose('post', POSTS.map((post) => post.id)).map((id) => POSTS.find((post) => post.id === id));
const formats = choose('format', POST_FORMAT_IDS);
const levels = choose('level', LEVELS);
if (flags.clip && spawnSync('ffmpeg', ['-version']).error) fail('--clip needs ffmpeg on this machine.');
if (!flags.url && !existsSync(path.join(ROOT, 'out/posts/index.html'))) fail('there is no build to read. Run `pnpm build` first, or pass --url.');

/** H.264 that every network takes, with its colours labelled so a player does not guess them. */
const encoder = (file) => spawn('ffmpeg', [
  ...['-loglevel', 'error', '-y', '-f', 'image2pipe', '-framerate', String(POST_FPS), '-i', '-'],
  ...['-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-c:v', 'libx264', '-crf', '16', '-preset', 'medium'],
  ...['-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-movflags', '+faststart', file],
], { stdio: ['pipe', 'inherit', 'inherit'] });

const server = flags.url ? undefined : await serveStatic(path.join(ROOT, 'out'), PORT);
const base = (flags.url ?? `http://127.0.0.1:${PORT}`).replace(/\/$/, '');
mkdirSync(flags.out, { recursive: true });

/** Runs in the page. What a post must keep inside its frame: its signature, which comes last, and all of a terminal. */
function overflowing(safeBottom) {
  const frame = document.querySelector('[data-post]').getBoundingClientRect();
  const last = document.querySelector('[data-signature]').getBoundingClientRect();
  const wrong = [];
  if (last.bottom > frame.bottom - safeBottom + 1) wrong.push(`runs ${Math.round(last.bottom - frame.bottom + safeBottom)}px past its frame`);
  const pane = document.querySelector('[data-post] [data-slot="terminal"]');
  if (pane && pane.scrollHeight > pane.clientHeight + 1) wrong.push('has more in its terminal than shows');
  return wrong;
}
/**
 * Runs in the page. Shows a frame and waits for it to be painted. A screenshot taken straight after the
 * change can catch a large drawing part way through, and its edges then differ from one run to the next.
 */
const showFrame = (detail) => new Promise((resolve) => {
  window.dispatchEvent(new CustomEvent('post-frame', { detail }));
  requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(resolve, 20)));
});
const misfits = [];
const browser = await launchChromium();

try {
  for (const format of formats) {
    const { width, height, scale, safe } = POST_FORMATS[format];
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: scale });
    const clip = { x: 0, y: 0, width, height };
    for (const post of posts) {
      if (post.formats && !post.formats.includes(format)) continue;
      for (const level of levels) {
        await page.goto(`${base}/posts/?embed=1&post=${post.id}&format=${format}&level=${level}`, { waitUntil: 'networkidle' });
        await page.evaluate(() => document.fonts.ready);
        for (const wrong of await page.evaluate(overflowing, safe.bottom)) misfits.push(`${post.id} at ${format} (${level}) ${wrong}`);
        const file = path.join(flags.out, `${post.id}.${level}.${format}.${flags.clip ? 'mp4' : 'png'}`);
        // `disabled` holds a looping animation, such as the terminal's cursor, on its first frame.
        const shoot = (options) => page.screenshot({ clip, animations: 'disabled', ...options });
        if (flags.clip) {
          const ffmpeg = encoder(file);
          const closed = once(ffmpeg, 'close');
          for (let frame = 0; frame < framesIn(post); frame += 1) {
            await page.evaluate(showFrame, frame);
            if (!ffmpeg.stdin.write(await shoot({ type: 'png' }))) await once(ffmpeg.stdin, 'drain');
          }
          ffmpeg.stdin.end();
          const [code] = await closed;
          if (code !== 0) throw new Error(`ffmpeg could not write ${file}`);
          const small = spawnSync('ffmpeg', ['-loglevel', 'error', '-i', file, '-vf', `scale=${FLASH_WIDTH}:${FLASH_HEIGHT}:flags=area`, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { maxBuffer: 1 << 28 });
          const flashes = mostFlashes(small.stdout, POST_FPS);
          if (flashes > MOST_FLASHES) misfits.push(`${post.id} at ${format} (${level}) flashes ${flashes} times in a second`);
        } else {
          await shoot({ path: file });
        }
        console.log(`${path.relative(process.cwd(), file)}  ${width * scale}x${height * scale}`);
      }
    }
    await page.close();
  }
} finally {
  await browser.close();
  server?.close();
}

if (misfits.length) fail(`${misfits.length} to put right:\n  ${misfits.join('\n  ')}`);
