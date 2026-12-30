/**
 * The pictures beside the index: what each component looks like, as markup.
 *
 * `packages/design-system-report/reports/pictures.tsx` says which stories. Each is rendered here
 * and written to `src/generated/pictures/<Name>.ts`, a module of its own, so the site fetches one
 * when it is looked at and the browser keeps it. Colours are roles, so one drawing is right in
 * every theme. What opens over a page renders nothing on a server; it is opened in jsdom, and the
 * part that opened is what is kept.
 *
 * Gitignored: a cache of the package, never a source. It fails when a component in the index has
 * no picture, so a new one cannot be forgotten.
 */

import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const SITE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PKG = path.resolve(SITE, '../../packages/design-system');
const OUT = path.join(SITE, 'src/generated/pictures');
const SHOWN = ['Foundations', 'Components', 'Docs'];
const started = Date.now();

// The stories run inside the package, so what they import is found as it is there.
const require = createRequire(path.join(PKG, 'package.json'));
const { build } = require('esbuild');
const { JSDOM } = require('jsdom');
const CACHE = path.join(PKG, 'node_modules/.cache/pictures');
mkdirSync(CACHE, { recursive: true });
const bundle = path.join(CACHE, 'pictures.mjs');
await build({
  stdin: {
    contents: `export { pictures } from ${JSON.stringify(path.resolve(PKG, '../design-system-report/reports/pictures'))};
      export { renderToStaticMarkup } from 'react-dom/server';
      export { createRoot } from 'react-dom/client';
      export { act } from 'react';`,
    resolveDir: PKG,
  },
  outfile: bundle,
  bundle: true,
  format: 'esm',
  platform: 'node',
  packages: 'external',
  jsx: 'automatic',
  logLevel: 'warning',
});
/** Browser enough to open one: everything a window has, and the few things jsdom does not. */
function openBrowser() {
  const { window } = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true, url: 'http://localhost/' });
  for (const key of Object.getOwnPropertyNames(window)) {
    if (!(key in globalThis) || key === 'navigator') Object.defineProperty(globalThis, key, { configurable: true, writable: true, value: window[key] });
  }
  window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  window.ResizeObserver = globalThis.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
  window.Element.prototype.getAnimations = () => [];
  window.Element.prototype.scrollIntoView = () => {};
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  return window.document;
}

// First: the overlay library looks once, as it loads, for whether there is a document.
const document = openBrowser();
const { pictures, renderToStaticMarkup, createRoot, act } = await import(`${pathToFileURL(bundle).href}?${started}`);
const drawn = pictures();

const { catalogue } = JSON.parse(readFileSync(path.join(SITE, 'src/generated/docs-data.json'), 'utf8'));
const names = catalogue.filter((entry) => SHOWN.includes(entry.group)).map((entry) => entry.name);
const missing = names.filter((name) => !drawn.has(name.replaceAll(' ', '')));
if (missing.length > 0) {
  console.error(`No picture for ${missing.join(', ')}.\nAdd it to the compendium, or to CHOSEN in packages/design-system-report/reports/pictures.tsx.`);
  process.exit(1);
}

// A page fills the window it is in, and here there is none.
const wrap = (html, { width }) => (width ? `<div class="[&_.min-h-dvh]:min-h-0! [&_.min-h-screen]:min-h-0!">${html}</div>` : html);
const files = new Map();
const opened = [];
for (const name of names) {
  const key = name.replaceAll(' ', '');
  files.set(key, drawn.get(key).map((picture, i) => {
    const option = { label: picture.label, width: picture.width, html: '' };
    if (picture.opens) opened.push({ key, picture, option });
    else option.html = wrap(renderToStaticMarkup(picture.render(), { identifierPrefix: `picture-${key}-${i}-` }), picture);
    return option;
  }));
}

for (const { key, picture, option } of opened) {
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host, { identifierPrefix: `picture-${key}-` });
  const part = () => document.querySelector(`[data-slot="${picture.opens}"]`);
  const settle = () => act(() => new Promise((done) => setTimeout(done, 50)));
  await act(async () => root.render(picture.render()));
  if (!part()) await settle();
  if (!part()) {
    // Closed until it is asked for: ask the way a reader would.
    await act(async () => host.querySelector('button')?.click());
    await settle();
  }
  const found = part();
  if (!found) throw new Error(`${key}: nothing with data-slot="${picture.opens}" opened in "${picture.label}"`);
  // Placed against a window it is not in, and mid-way through arriving.
  for (const one of [found, ...found.querySelectorAll('*')]) for (const attribute of ['data-starting-style', 'data-ending-style']) one.removeAttribute(attribute);
  for (const guard of found.querySelectorAll('[data-base-ui-focus-guard]')) guard.remove();
  option.html = wrap(`<div class="static! *:static! *:transform-none! [--available-height:40rem] [--available-width:26rem]">${found.outerHTML}</div>`, picture);
  await act(async () => root.unmount());
  document.body.replaceChildren();
}

/**
 * A picture is in the page with the real thing. An id written by hand ("main-content", a heading's)
 * would take the page's own links to it, and a radio with the page's `name` would uncheck the
 * page's: so ids are the picture's, with everything that points at them, and names go.
 */
function apart(html, key) {
  const holder = document.createElement('div');
  holder.innerHTML = html;
  const own = `picture-${key}-`;
  const ids = new Map([...holder.querySelectorAll('[id]')].filter((one) => !one.id.includes('picture-')).map((one) => [one.id, own + one.id]));
  for (const one of holder.querySelectorAll('*')) {
    for (const { name, value } of [...one.attributes]) {
      if (name === 'name' || name === 'autofocus') one.removeAttribute(name);
      else if (name === 'id' || name === 'for' || name.startsWith('aria-')) {
        if (value.split(' ').some((id) => ids.has(id)) && !/^aria-(label|description|roledescription|valuetext)$/.test(name)) one.setAttribute(name, value.split(' ').map((id) => ids.get(id) ?? id).join(' '));
      } else if (name === 'href' && ids.has(value.slice(1)) && value.startsWith('#')) one.setAttribute(name, `#${ids.get(value.slice(1))}`);
      else if (value.includes('url(#')) one.setAttribute(name, value.replace(/url\(#([^)]+)\)/g, (whole, id) => (ids.has(id) ? `url(#${ids.get(id)})` : whole)));
    }
  }
  return holder.innerHTML;
}
for (const [key, options] of files) for (const option of options) option.html = apart(option.html, key);

rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
for (const [key, options] of files) writeFileSync(path.join(OUT, `${key}.ts`), `export default ${JSON.stringify(options.map((option) => option.html))};\n`);
writeFileSync(
  path.join(OUT, 'index.ts'),
  `/** What each component's pictures show, and where they are. */
export const PICTURES: Readonly<Record<string, { shows: readonly { label: string; width?: number }[]; load: () => Promise<{ default: string[] }> }>> = {
${[...files].map(([key, options]) => `  ${JSON.stringify(key)}: { shows: ${JSON.stringify(options.map(({ label, width }) => ({ label, width })))}, load: () => import('./${key}') },`).join('\n')}
};
`,
);
console.log(`Pictures: ${files.size} components, ${[...files.values()].flat().length} pictures (${((Date.now() - started) / 1000).toFixed(1)}s)`);
process.exit(0);
