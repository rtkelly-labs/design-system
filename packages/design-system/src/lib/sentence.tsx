import { Fragment } from 'react';
import type { ReactNode } from 'react';

/**
 * What stands for an element while a message is written: a character from Unicode's private area, which no text has and
 * which an i18n library passes on as it is.
 */
export const slotMark = (at: number): string => String.fromCodePoint(0xe000 + at);

const MARK = /([\u{E000}-\u{E0FF}])/u;

/**
 * Draws a message that has elements in it, such as a name in bold or a branch as code (ADR 0024).
 *
 * The message is one sentence and returns a string like any other. Each of its values is given as a mark, and the mark is
 * replaced with the element here, so the words and the order are the translation's and the elements are the component's.
 * There is an element for each value, by its name, or it does not typecheck. Each is isolated, so a name written in the
 * other direction does not reorder the sentence.
 *
 * @example
 * ```tsx
 * sentence(messages.wantsToMerge, { author: <b>{author}</b>, head: <code>{head}</code>, base: <code>{base}</code> })
 * ```
 */
export function sentence<Values extends Record<string, string>>(message: (values: Values) => string, elements: NoInfer<{ [Name in keyof Values]: ReactNode }>): ReactNode {
  const names = Object.keys(elements);
  const text = message(Object.fromEntries(names.map((name, at) => [name, slotMark(at)])) as Values);
  return text.split(MARK).map((part, at) => (
    <Fragment key={at}>{MARK.test(part) ? <bdi>{elements[names[part.codePointAt(0)! - 0xe000]!]}</bdi> : part}</Fragment>
  ));
}
