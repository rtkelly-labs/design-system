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
 * There is an element for each value, in the order the message takes them, or it does not typecheck. Each is isolated,
 * so a name written in the other direction does not reorder the sentence.
 *
 * @example
 * ```tsx
 * sentence(messages.wantsToMerge, <b>{author}</b>, <code>{head}</code>, <code>{base}</code>)
 * ```
 */
export function sentence<Slots extends readonly string[]>(message: (...slots: Slots) => string, ...elements: { [At in keyof Slots]: ReactNode }): ReactNode {
  const text = message(...(elements.map((_, at) => slotMark(at)) as unknown as Slots));
  return text.split(MARK).map((part, at) => (
    <Fragment key={at}>{MARK.test(part) ? <bdi>{elements[part.codePointAt(0)! - 0xe000]}</bdi> : part}</Fragment>
  ));
}
