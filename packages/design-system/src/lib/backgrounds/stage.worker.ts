/** A stage off the page's thread. Loaded by `connectStage`, once, for every background on a page. */

import { BACKGROUNDS } from './registry';
import { Stage, type StageMessage } from './stage';

/** The part of a worker's global scope used here. The DOM and worker libraries cannot both be in one program. */
interface Scope {
  postMessage(message: unknown): void;
  requestAnimationFrame?(tick: (now: number) => void): number;
  setTimeout(run: () => void, ms: number): unknown;
  onmessage: ((event: { data: StageMessage }) => void) | null;
}

const scope = globalThis as unknown as Scope;

const stage = new Stage(
  BACKGROUNDS,
  (report) => scope.postMessage(report),
  (tick) => {
    if (scope.requestAnimationFrame) scope.requestAnimationFrame(tick);
    else scope.setTimeout(() => tick(performance.now()), 1000 / 60);
  },
);

scope.onmessage = ({ data }) => stage.handle(data);

// Said only if this can draw. Silence, like a failure to load, leaves the page to do it.
if (typeof OffscreenCanvas !== 'undefined' && new OffscreenCanvas(1, 1).getContext('2d')) scope.postMessage('ready');
