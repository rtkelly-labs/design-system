/**
 * Every component draws in every test language, from every story's props (ADR 0024). The languages are typed as the
 * catalogue is, so none can miss a message. What a type cannot say is held here: that a translation does not throw on
 * what a component gives it, and does not lose it.
 */

import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LocaleProvider } from '../components/LocaleProvider';
import { en } from '../messages/en';
import type { Messages } from '../messages/messages';
import { LANGUAGES, type Language } from './languages';
import { Frame, subjects, type Props, type Subject } from './subjects';

type Message = string | ((...values: unknown[]) => string);
type Catalogue = Record<string, Record<string, Message>>;

type Say = (...values: unknown[]) => string;

/** Words that a value leaves in a sentence when nobody gave it. */
const JUNK = /undefined|NaN|\[object/;
/** Arabic says one and two in the noun, with no figure. */
const IN_THE_NOUN = new Set(['1', '2']);

/**
 * The names and written figures that English says as they are and this translation does not. Each text in `values` is
 * swapped for a mark first. English says the mark of a name, and not of a state it has a word for.
 */
function lost(english: Say, translated: Say, values: readonly unknown[]): string[] {
  const marks = new Map<string, string>();
  const marked = (value: unknown): unknown => {
    if (typeof value === 'string' && value && !IN_THE_NOUN.has(value)) {
      const mark = `⟦${marks.size}⟧`;
      marks.set(mark, value);
      return mark;
    }
    // A noun's two forms, of which the language takes one, and English perhaps the other.
    if (Array.isArray(value) && value.length === 2 && value.every((form) => typeof form === 'string')) {
      const mark = marked(value.join(' / '));
      return [mark, mark];
    }
    if (Array.isArray(value)) return value.map(marked);
    if (typeof value === 'object' && value !== null) return Object.fromEntries(Object.entries(value).map(([key, inner]) => [key, marked(inner)]));
    return value;
  };
  const given = values.map(marked);
  let said: string;
  let own: string;
  try {
    said = String(english(...given));
    own = String(translated(...given));
  } catch {
    // It looks a state up, and a mark is not one.
    return [];
  }
  return [...marks].filter(([mark]) => said.includes(mark) && !own.includes(mark)).map(([, value]) => value);
}

/** A catalogue that notes each message that goes wrong while a component is drawn. */
function watched(messages: Messages, wrong: Set<string>): Messages {
  return Object.fromEntries(Object.entries(messages as unknown as Catalogue).map(([name, section]) => [name, Object.fromEntries(
    Object.entries(section).map(([key, message]) => [key, typeof message === 'string' ? message : (...values: unknown[]) => {
      const text = message(...values);
      const say = (en as unknown as Catalogue)[name]![key] as Say;
      const english = say(...values);
      const where = `${name}.${key}(${JSON.stringify(values).slice(1, -1)})`;
      // A story's props for another component say nothing in English either.
      if (JUNK.test(english)) return text;
      if (typeof text !== 'string' || (!text && english) || JUNK.test(text)) wrong.add(`${where} is ${JSON.stringify(text)}`);
      else lost(say, message, values).forEach((value) => wrong.add(`${where} lost ${value}: ${text}`));
      return text;
    }]),
  )])) as unknown as Messages;
}

/** A component drawn on the server reads no provider, so its words go to it as well. */
function withWords(props: Props, name: string, messages: Messages): Props {
  const section = (messages as unknown as Catalogue)[name.charAt(0).toLowerCase() + name.slice(1)];
  return section ? { ...props, labels: { ...section, ...(props.labels as object | undefined) } } : props;
}

/** Draws it, and says what React and the component had to say against it. */
function draw({ name, Component }: Subject, props: Props, locale: string, messages: Messages | undefined): string[] {
  const said: string[] = [];
  const error = vi.spyOn(console, 'error').mockImplementation((...words) => void said.push(String(words[0]).slice(0, 200)));
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  try {
    render(
      <div dir={locale === 'ar' ? 'rtl' : 'ltr'}>
        <LocaleProvider locale={locale} messages={messages}>
          <Frame><Component {...(messages ? withWords(props, name, messages) : props)} /></Frame>
        </LocaleProvider>
      </div>,
    );
  } catch (thrown) {
    said.push(`threw ${String(thrown)}`);
  }
  cleanup();
  error.mockRestore();
  return said;
}

const all = await subjects();

describe.each(Object.keys(LANGUAGES) as Language[])('in %s (ADR 0024)', (language) => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it.each(all)('$name', (subject) => {
    const wrong = new Set<string>();
    const messages = watched(LANGUAGES[language].messages, wrong);
    let drawn = 0;
    for (const props of subject.candidates) {
      const english = draw(subject, props, 'en', undefined);
      // Props for another component of the same story file.
      if (english.some((words) => words.startsWith('threw'))) continue;
      drawn += 1;
      draw(subject, props, language, messages).filter((words) => !english.includes(words)).forEach((words) => wrong.add(words));
    }
    expect(drawn).toBeGreaterThan(0);
    expect([...wrong]).toEqual([]);
  });
});

it('sees a value that a translation loses, and not a state it has its own word for', () => {
  const remove = (filter: unknown) => `Remove filter ${String(filter)}`;
  expect(lost(remove, () => 'Filter entfernen', ['a=1'])).toEqual(['a=1']);
  expect(lost(remove, (filter) => `Filter ${String(filter)} entfernen`, ['a=1'])).toEqual([]);
  const state = (words: Record<string, string>) => (name: unknown) => words[String(name)]!.trim();
  expect(lost(state({ up: 'up' }), state({ up: 'verfügbar' }), ['up'])).toEqual([]);
});
