/**
 * Serves a Next.js export (`out/`) with Vite's preview server. Vite does the
 * file serving, content types and path safety; this adds the two things a
 * Next export with `trailingSlash` needs:
 *
 * - a bare `/kanban` redirects (308) to `/kanban/`, as the export expects;
 * - an unknown path answers with the export's own `404.html` and status 404,
 *   which is how the compendium tells a sample a commit lacks from one it has.
 *
 * It listens on 127.0.0.1 only and never caches.
 */

import { existsSync, readFileSync, statSync } from 'node:fs';
import type { Server } from 'node:http';
import path from 'node:path';
import { preview } from 'vite';
import type { Plugin } from 'vite';

/** The file under `root` a URL path names, refusing anything outside it. */
function inside(root: string, urlPath: string): string | undefined {
  let decoded: string;
  try {
    decoded = decodeURIComponent(urlPath);
  } catch {
    return undefined;
  }
  const full = path.resolve(root, '.' + path.posix.normalize('/' + decoded));
  return full === root || full.startsWith(root + path.sep) ? full : undefined;
}

function isFile(root: string, urlPath: string): boolean {
  const full = inside(root, urlPath);
  return full !== undefined && existsSync(full) && statSync(full).isFile();
}

/** Whether `urlPath` names a directory with an `index.html` under `root`. */
function isPage(root: string, urlPath: string): boolean {
  const full = inside(root, urlPath);
  return full !== undefined && existsSync(full) && statSync(full).isDirectory() && existsSync(path.join(full, 'index.html'));
}

function nextExport(root: string): Plugin {
  const notFound = path.join(root, '404.html');
  return {
    name: 'next-export',
    configurePreviewServer(server) {
      // Before Vite's own handlers: the trailing slash.
      server.middlewares.use((req, res, next) => {
        const url = req.url ?? '/';
        const bare = url.split('?')[0] ?? '/';
        if (!bare.endsWith('/') && !path.extname(bare) && isPage(root, bare)) {
          res.writeHead(308, { location: bare + '/' + url.slice(bare.length) }).end();
          return;
        }
        next();
      });
      // After Vite's HTML fallback (which rewrites `/kanban/` to `/kanban/index.html`) and before
      // it serves that HTML: a request that names a real file goes on; anything else is the 404 page.
      return () => {
        server.middlewares.use((req, res, next) => {
          if (isFile(root, (req.url ?? '/').split('?')[0] ?? '/')) {
            next();
            return;
          }
          if (existsSync(notFound)) res.writeHead(404, { 'content-type': 'text/html; charset=utf-8' }).end(readFileSync(notFound));
          else res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }).end('Not found');
        });
      };
    },
  };
}

export async function serveStatic(dir: string, port: number): Promise<Server> {
  const root = path.resolve(dir);
  // Vite's preview sets `NODE_ENV=production` on this process and leaves it. A
  // review serves one variant before it builds the next, and `pnpm install`
  // under it skips the dev dependencies, the package's own build tool included.
  // (Widened because Next's types make `NODE_ENV` read-only.)
  const env: Record<string, string | undefined> = process.env;
  const nodeEnv = env.NODE_ENV;
  const server = await preview({
    configFile: false,
    root,
    logLevel: 'silent',
    appType: 'mpa',
    build: { outDir: root },
    plugins: [nextExport(root)],
    preview: { host: '127.0.0.1', port, strictPort: true, open: false, headers: { 'cache-control': 'no-store' } },
  }).finally(() => {
    if (nodeEnv === undefined) delete env.NODE_ENV;
    else env.NODE_ENV = nodeEnv;
  });
  return server.httpServer as Server;
}
