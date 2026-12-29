/** What has been copied in the apps, newest first: plain data, so the rules can be tested without a browser. */

import type { Place } from './trail';

export interface Copy {
  text: string;
  /** What its app said it was showing at the time. */
  from: Place;
}

const KEPT = 20;

/** Puts a copy first. The same text is kept once, from where it was copied last. */
export const keep = (copies: readonly Copy[], copy: Copy): readonly Copy[] => [copy, ...drop(copies, copy.text)].slice(0, KEPT);

/** Puts one that is copied again first, unless it has been dropped or copied from elsewhere since. */
export const raise = (copies: readonly Copy[], copy: Copy): readonly Copy[] => (copies.includes(copy) ? keep(copies, copy) : copies);

export const drop = (copies: readonly Copy[], text: string): readonly Copy[] => copies.filter((one) => one.text !== text);
