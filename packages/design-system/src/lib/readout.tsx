import { Fragment } from 'react';

/** Goes either side of a name, and is never drawn: `Isolated` takes it out again. No sentence has one of its own. */
const MARK = '\u0002';

/** A name of the caller's, before it goes into a message that `Isolated` draws. */
export const isolate = (name: string): string => `${MARK}${name}${MARK}`;

/** A sentence with each `isolate`d name in a `<bdi>`, so a name in another script moves nothing beside it. */
export function Isolated({ text }: { text: string }) {
  return text.split(MARK).map((part, index) => (index % 2 ? <bdi key={index}>{part}</bdi> : <Fragment key={index}>{part}</Fragment>));
}

const RIGHT_TO_LEFT = /[\p{Script=Arabic}\p{Script=Hebrew}\p{Script=Syriac}\p{Script=Thaana}\p{Script=Nko}\p{Script=Adlam}]/u;

/**
 * Which way a message runs, read from `words`: one of the same catalogue that
 * holds nothing of the caller's. `dir="auto"` reads the first letter, and in
 * `checkout: median 5` that is the caller's name and not the sentence.
 */
export const directionOf = (words: string): 'ltr' | 'rtl' | 'auto' => {
  const letter = /\p{L}/u.exec(words)?.[0];
  return letter === undefined ? 'auto' : RIGHT_TO_LEFT.test(letter) ? 'rtl' : 'ltr';
};
