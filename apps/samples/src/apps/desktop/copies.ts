/** What has been copied in the apps, newest first: plain data, so the rules can be tested without a browser. */

import type { Place } from './trail';

export interface Copy {
  text: string;
  /** What its app was showing at the time. */
  from: Place;
}

const KEPT = 20;

/** Puts a copy first. The same text is kept once, from where it was copied last. */
export const keep = (copies: readonly Copy[], copy: Copy): readonly Copy[] => [copy, ...drop(copies, copy.text)].slice(0, KEPT);

export const drop = (copies: readonly Copy[], text: string): readonly Copy[] => copies.filter((one) => one.text !== text);
