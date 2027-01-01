import { Fragment, type ReactNode } from 'react';

/** After a separator, though not inside `1.25.0` or `12:30`, and not between two separators. */
const SEPARATORS = String.raw`(?<=[._/:])(?<!\d[.:](?=\d))(?=[^\s._/:])`;
/** Where the next word starts: `HighErrorRate`, `HTTPServer`. The `s` of `APIs` is not the rest of a word. */
const WORDS = String.raw`(?<=[\p{Ll}\d])(?=\p{Lu})|(?<=\p{Lu})(?=\p{Lu}(?!s(?!\p{Ll}))\p{Ll})`;

const IN_TEXT = new RegExp(SEPARATORS, 'u');
const IN_NAME = new RegExp(`${SEPARATORS}|${WORDS}`, 'u');

/** In text with spaces, a word shorter than this goes to the next line whole: `GitHub`, `PostgreSQL`. */
const LONG_WORD = 12;

/**
 * A name from code, which has no spaces to break at, with places where its line may break before it
 * breaks inside a word. The text is not changed, so it is found and copied as it was.
 */
export function nameBreaks(name: string): ReactNode {
  const words = name.split(/(?<=\s)(?=\S)/);
  return words.flatMap((word, at) => {
    const joined = words.length === 1 || word.trimEnd().length >= LONG_WORD;
    return word.split(joined ? IN_NAME : IN_TEXT).map((part, index) => (
      <Fragment key={`${at}-${index}`}>
        {index > 0 ? <wbr /> : null}
        {part}
      </Fragment>
    ));
  });
}
