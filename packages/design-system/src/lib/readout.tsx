import { Fragment, type ReactNode } from 'react';

const IN_A_WORD = /[\p{L}\p{N}]/u;

/** Where a name is in a sentence: by itself before inside a word, because `p` is in `Up` as well. */
const find = (text: string, name: string): number => {
  for (let at = text.indexOf(name); at >= 0; at = text.indexOf(name, at + 1)) {
    if (!IN_A_WORD.test(text.charAt(at - 1)) && !IN_A_WORD.test(text.charAt(at + name.length))) return at;
  }
  return text.indexOf(name);
};

/**
 * A sentence from the catalogue, with the caller's `names` in it each in a
 * `<bdi>`. In a `dir="auto"` it then runs the way its own words do, because
 * `auto` passes over a `<bdi>`: `checkout: median 5` starts with a name, and
 * the name is not in the language of the sentence. Found after the sentence is
 * written, so a message is given each name as the caller wrote it.
 */
export function Isolated({ text, names }: { text: string; names: readonly string[] }) {
  let pieces: ReactNode[] = [text];
  for (const name of names) {
    const index = name ? pieces.findIndex((piece) => typeof piece === 'string' && piece.includes(name)) : -1;
    if (index < 0) continue;
    const piece = pieces[index] as string;
    const at = find(piece, name);
    pieces = [...pieces.slice(0, index), piece.slice(0, at), <bdi key={name}>{name}</bdi>, piece.slice(at + name.length), ...pieces.slice(index + 1)];
  }
  return pieces.map((piece, index) => <Fragment key={index}>{piece}</Fragment>);
}
