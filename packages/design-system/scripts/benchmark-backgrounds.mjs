#!/usr/bin/env node
/**
 * What animating generated backgrounds costs.
 *
 * Runs the shipped stage in a worker beside the way the blog did it, a new SVG
 * handed to `innerHTML` for each frame, and prints for each:
 *
 *   - late:   share of the page's own frames that came more than 16.7ms apart, past
 *             a small allowance. This is what a reader feels as stutter;
 *   - page:   milliseconds of each second the page's thread was busy;
 *   - drawn:  frames each background got a second. The stage aims for 30 with a GPU
 *             and 20 without, so fewer means it could not keep up.
 *
 * Timings depend on the machine, so this is a command and not a gate.
 *
 *   node scripts/benchmark-backgrounds.mjs --tiles 8 --dpr 2
 *   node scripts/benchmark-backgrounds.mjs --names contour,weave
 *
 * CHROMIUM_PATH names a browser other than the one Playwright downloads.
 */

import { createServer } from 'node:http';
import path from 'node:path';

import { chromium } from '@playwright/test';
import esbuild from 'esbuild';

import { ROOT } from './module-graph.mjs';

const option = (name, fallback) => {
  const at = process.argv.indexOf(`--${name}`);
  return at < 0 ? fallback : process.argv[at + 1];
};
const tiles = Number(option('tiles', 1));
const dpr = Number(option('dpr', 1));
const names = option('names', 'iso-terrain').split(',');
const SECONDS = 3;

const build = async (contents) =>
  (
    await esbuild.build({
      stdin: { contents, resolveDir: path.join(ROOT, 'src/lib/backgrounds') },
      bundle: true,
      write: false,
      format: 'esm',
    })
  ).outputFiles[0].text;

const files = {
  '/worker.js': await build(`
    import { BACKGROUNDS } from './registry';
    import { budgetFor, Stage } from './stage';
    // The shipped worker, with a count of the frames it drew.
    let drawn = 0;
    const counted = BACKGROUNDS.map((b) => ({ ...b, draw: (...a) => { drawn++; b.draw(...a); } }));
    const stage = new Stage(counted, budgetFor(new OffscreenCanvas(1, 1)), () => {}, (tick) => requestAnimationFrame(tick));
    onmessage = ({ data }) => (data === 'count' ? postMessage(drawn) : stage.handle(data));
  `),
  '/page.js': await build(`
    import { BACKGROUNDS } from './registry';
    import { svgMarks } from './svgPen';
    import { sceneOptions } from './types';
    const roles = { from: '#38c8e0', to: '#38c8e0', ground: '#1e2428', ceiling: 1 };
    let count;
    window.start = (name, how) => {
      const background = BACKGROUNDS.find((b) => b.name === name);
      const options = sceneOptions(background);
      const hosts = [...document.querySelectorAll('div')];
      if (how === 'worker') {
        const worker = new Worker('/worker.js', { type: 'module' });
        hosts.forEach((host, id) => {
          const canvas = host.appendChild(document.createElement('canvas')).transferControlToOffscreen();
          worker.postMessage({ type: 'open', id, canvas, show: { name, options, roles, duration: 12000 / background.pace, loops: true, moment: 0, fluid: null } }, [canvas]);
          worker.postMessage({ type: 'size', id, width: host.clientWidth * devicePixelRatio, height: host.clientHeight * devicePixelRatio });
        });
        count = () => new Promise((done) => { worker.onmessage = (e) => done(e.data); worker.postMessage('count'); });
        return;
      }
      let drawn = 0;
      count = async () => drawn;
      for (const host of hosts) {
        let last = 0;
        const tick = (now) => {
          requestAnimationFrame(tick);
          if (now - last < 1000 / 24) return;
          last = now;
          drawn++;
          host.innerHTML = '<svg viewBox="0 0 1280 720">' + svgMarks(background, options, roles, (now / 12000) % 1) + '</svg>';
        };
        requestAnimationFrame(tick);
      }
    };
    window.measure = async (ms) => {
      const before = await count();
      const gaps = [];
      const from = performance.now();
      await new Promise((done) => {
        let last = from;
        const tick = (now) => {
          gaps.push(now - last);
          last = now;
          if (now - from < ms) requestAnimationFrame(tick);
          else done();
        };
        requestAnimationFrame(tick);
      });
      const seconds = (performance.now() - from) / 1000;
      return {
        // A tenth over: the clock itself is not exact.
        late: (gaps.slice(1).filter((gap) => gap > 16.7 * 1.1).length / (gaps.length - 1)) * 100,
        drawn: ((await count()) - before) / seconds / document.querySelectorAll('div').length,
      };
    };
  `),
};
const width = tiles === 1 ? 1280 : 480;
const server = createServer((request, response) => {
  const script = files[request.url];
  response.setHeader('content-type', script ? 'text/javascript' : 'text/html');
  response.end(
    script ??
      `<style>body{margin:0;display:flex;flex-wrap:wrap}div{width:${width}px;aspect-ratio:16/9}canvas,svg{display:block;width:100%;height:100%}</style>${'<div></div>'.repeat(tiles)}<script type=module src=/page.js></script>`,
  );
});
await new Promise((ready) => server.listen(0, ready));
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });

console.log(`${tiles} at once, ${width}px wide, device pixel ratio ${dpr}\n${'background'.padEnd(17)}how        late     page  drawn/s`);
for (const name of names) {
  for (const how of ['innerHTML', 'worker']) {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: dpr });
    const page = await context.newPage();
    page.on('pageerror', (error) => {
      throw error;
    });
    await page.goto(`http://127.0.0.1:${server.address().port}/`);
    await page.waitForFunction(() => window.measure);
    await page.evaluate(([n, h]) => window.start(n, h), [name, how]);
    await page.waitForTimeout(700);
    const cdp = await context.newCDPSession(page);
    await cdp.send('Performance.enable');
    const busy = async () => (await cdp.send('Performance.getMetrics')).metrics.find((m) => m.name === 'TaskDuration').value;
    const from = await busy();
    const { late, drawn } = await page.evaluate((ms) => window.measure(ms), SECONDS * 1000);
    const spent = (((await busy()) - from) / SECONDS) * 1000;
    console.log(`${name.padEnd(17)}${how.padEnd(10)}${late.toFixed(0).padStart(4)}%${spent.toFixed(0).padStart(7)}ms${drawn.toFixed(1).padStart(7)}`);
    await context.close();
  }
}
await browser.close();
server.close();
