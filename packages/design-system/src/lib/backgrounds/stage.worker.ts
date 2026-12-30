/** A stage off the page's thread. Loaded by `connectStage`, once, for every background on a page. */

import { BACKGROUNDS } from './registry';
import { budgetFor, Stage, type StageMessage } from './stage';

/** The part of a worker's global scope used here. The DOM and worker libraries cannot both be in one program. */
interface Scope {
  postMessage(message: unknown): void;
  requestAnimationFrame?(tick: (now: number) => void): number;
  setTimeout(run: () => void, ms: number): unknown;
  onmessage: ((event: { data: StageMessage }) => void) | null;
}

const scope = globalThis as unknown as Scope;

// Says it is ready only if it can draw. Silence, like a failure to load, leaves the page to do it.
if (typeof OffscreenCanvas !== 'undefined' && new OffscreenCanvas(1, 1).getContext('2d')) {
  const stage = new Stage(
    BACKGROUNDS,
    budgetFor(new OffscreenCanvas(1, 1)),
    (report) => scope.postMessage(report),
    (tick) => {
      if (scope.requestAnimationFrame) scope.requestAnimationFrame(tick);
      else scope.setTimeout(() => tick(performance.now()), 1000 / 60);
    },
  );
  scope.onmessage = ({ data }) => stage.handle(data);
  scope.postMessage('ready');
}
