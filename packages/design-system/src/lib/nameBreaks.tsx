import { Fragment, type ReactNode } from 'react';

/** After a separator, though not inside `1.25.0` or `12:30`, and not between two separators. */
const SEPARATORS = String.raw`(?<=[._/:])(?<!\d[.:](?=\d))(?=[^\s._/:])`;
/** Where the next word starts: `HighErrorRate`, `HTTPServer`. */
const WORDS = String.raw`(?<=[\p{Ll}\d])(?=\p{Lu})|(?<=\p{Lu})(?=\p{Lu}\p{Ll})`;

const IN_TEXT = new RegExp(SEPARATORS, 'u');
const IN_NAME = new RegExp(`${SEPARATORS}|${WORDS}`, 'u');

/**
 * A name from code, which has no spaces to break at, with places where its line may break before it
 * breaks inside a word. The text is not changed, so it is found and copied as it was.
 *
 * In text with spaces only a separator is such a place: `GitHub` in a sentence stays whole.
 */
export function nameBreaks(name: string): ReactNode {
  return name.split(/\s/.test(name) ? IN_TEXT : IN_NAME).map((part, index) => (
    <Fragment key={index}>
      {index > 0 ? <wbr /> : null}
      {part}
    </Fragment>
  ));
}
