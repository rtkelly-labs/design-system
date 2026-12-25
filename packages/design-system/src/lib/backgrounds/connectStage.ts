/**
 * The page's end of the stage.
 *
 * Drawing in a worker is what keeps backgrounds off the thread that scrolls and
 * types. A worker can still be refused, by a content policy, a bundler that
 * does not emit it or an old browser, so the worker has to say it is ready
 * before any canvas is handed over: a canvas can be handed over only once.
 */

import type { Show, StageMessage, StageReport } from './stage';

interface Link {
  offscreen: boolean;
  send(message: StageMessage, transfer?: Transferable[]): void;
}

type OnNews = (news: StageReport['news']) => void;

const listeners = new Map<number, OnNews>();

const onReport = ({ id, news }: StageReport): void => listeners.get(id)?.(news);

/** How long a worker has to answer before the page draws for itself. */
const PATIENCE_MS = 4000;

function workerLink(): Promise<Link> {
  return new Promise((resolve, reject) => {
    if (typeof Worker === 'undefined' || !('transferControlToOffscreen' in HTMLCanvasElement.prototype)) {
      reject(new Error('No offscreen canvas'));
      return;
    }
    const worker = new Worker(new URL('./stage.worker.js', import.meta.url), { type: 'module', name: 'backgrounds' });
    const fail = (): void => {
      clearTimeout(timer);
      worker.terminate();
      reject(new Error('The background worker did not start'));
    };
    const timer = setTimeout(fail, PATIENCE_MS);
    worker.onerror = fail;
    worker.onmessage = () => {
      clearTimeout(timer);
      worker.onerror = null;
      worker.onmessage = ({ data }: MessageEvent<StageReport>) => onReport(data);
      resolve({ offscreen: true, send: (message, transfer = []) => worker.postMessage(message, transfer) });
    };
  });
}

/** Loaded only when it is needed, so a page with a worker never downloads the generators twice. */
async function pageLink(): Promise<Link> {
  const [{ budgetFor, Stage }, { BACKGROUNDS }] = await Promise.all([import('./stage'), import('./registry')]);
  const stage = new Stage(BACKGROUNDS, budgetFor(document.createElement('canvas')), onReport, (tick) => requestAnimationFrame(tick));
  return { offscreen: false, send: (message) => stage.handle(message) };
}

let link: Promise<Link> | undefined;
let nextId = 1;

export interface Playing {
  show(show: Show): void;
  /** In device pixels. The stage may draw at fewer. */
  size(width: number, height: number): void;
  play(playing: boolean): void;
  /** Where the pointer is, as a fraction of the box each way, or `null` once it has gone. */
  point(at: { x: number; y: number } | null, held: boolean): void;
  close(): void;
}

/** Puts a show on a canvas. `onNews` hears that the canvas has a picture on it, or that it never will. */
export async function openShow(canvas: HTMLCanvasElement, show: Show, onNews: OnNews): Promise<Playing> {
  link ??= workerLink().catch(pageLink);
  const { offscreen, send } = await link;
  const id = nextId++;
  listeners.set(id, onNews);
  const surface = offscreen ? canvas.transferControlToOffscreen() : canvas;
  send({ type: 'open', id, canvas: surface, show }, offscreen ? [surface as OffscreenCanvas] : []);
  return {
    show: (next) => send({ type: 'show', id, show: next }),
    size: (width, height) => send({ type: 'size', id, width, height }),
    play: (playing) => send({ type: 'play', id, playing }),
    point: (at, held) => send({ type: 'point', id, at, held }),
    close: () => {
      listeners.delete(id);
      send({ type: 'close', id });
    },
  };
}
