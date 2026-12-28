/**
 * What each post says. A new post is an entry here: the words, and which
 * drawing carries them. `drawings.tsx` draws each kind, `formats.ts` sizes it.
 *
 * No React here, so `scripts/posts.mjs` and the tests read the same list.
 */

import type { PostFormat } from './formats.ts';

/** Frames in a second of a clip. */
export const POST_FPS = 30;

interface PostBase {
  id: string;
  /** What the picker calls it. */
  label: string;
  /** The one thing the post says. */
  title: string;
  /** Length of its clip, in seconds. It ends on the frame that is the still. */
  seconds: number;
  /** The only formats it is drawn for. Left out, it is drawn for all of them. */
  formats?: readonly PostFormat[];
}

export type Post = PostBase &
  (
    | { kind: 'announce'; background: string; detail: string }
    | { kind: 'number'; value: number; unit?: string }
    | { kind: 'chart'; note: string; emphasis: string }
    | { kind: 'terminal'; command: string; output: readonly string[] }
    | { kind: 'screen'; detail: string }
    | { kind: 'countdown' }
  );

export const POSTS: readonly Post[] = [
  {
    id: 'announce',
    label: 'Announcement',
    kind: 'announce',
    title: 'Backgrounds that draw themselves',
    detail: 'In the colours of your theme, still or moving.',
    background: 'hex-grid',
    seconds: 4,
  },
  {
    id: 'number',
    label: 'One number',
    kind: 'number',
    title: 'generated backgrounds, and no image files',
    value: 40,
    seconds: 3,
  },
  {
    id: 'chart',
    label: 'Chart',
    kind: 'chart',
    title: 'The slowest requests moved first',
    note: 'Example data, one hour',
    emphasis: 'p99',
    seconds: 4,
  },
  {
    id: 'terminal',
    label: 'Terminal',
    kind: 'terminal',
    title: 'Two themes from one install',
    command: 'pnpm add @rtkelly-labs/design-system',
    output: ['Progress: resolved 48, added 48, done', '\u001b[32m+\u001b[0m @rtkelly-labs/design-system', 'Done in 3.1s'],
    seconds: 5,
  },
  {
    id: 'screen',
    label: 'App screen',
    kind: 'screen',
    title: 'Real components, at the size of a phone',
    detail: 'Example data',
    seconds: 3,
  },
  {
    id: 'countdown',
    label: 'Countdown',
    kind: 'countdown',
    title: 'Forty backgrounds, three accents, two surfaces, one system',
    seconds: 11.5,
    // Both themes are in the picture, so it looks the same on either.
    formats: ['story'],
  },
];

export function postById(id: string | null): Post | undefined {
  return POSTS.find((post) => post.id === id);
}

export const framesIn = (post: Post): number => Math.round(post.seconds * POST_FPS);

/** The last frame, where everything has arrived. It is also the still. */
export const lastFrame = (post: Post): number => framesIn(post) - 1;
