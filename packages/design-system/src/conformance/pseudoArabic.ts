import { isValidElement } from 'react';
import { en } from '../messages/en';
import type { MessagesOverride } from '../messages/messages';

const LETTERS: Record<string, string> = {
  a: 'ا', b: 'ب', c: 'ك', d: 'د', e: 'ي', f: 'ف', g: 'ج', h: 'ه', i: 'ي', j: 'ج', k: 'ك', l: 'ل', m: 'م',
  n: 'ن', o: 'و', p: 'ب', q: 'ق', r: 'ر', s: 'س', t: 'ت', u: 'و', v: 'ف', w: 'و', x: 'خ', y: 'ي', z: 'ز',
};

const spelled = (text: string) => text.replace(/[a-z]/gi, (letter) => LETTERS[letter.toLowerCase()]!);

function translated(message: unknown): unknown {
  if (typeof message === 'string') return spelled(message);
  if (typeof message === 'function') return (...values: unknown[]) => translated((message as (...values: unknown[]) => unknown)(...values));
  if (Array.isArray(message)) return message.map(translated);
  if (typeof message === 'object' && message !== null && !isValidElement(message)) {
    return Object.fromEntries(Object.entries(message).map(([key, value]) => [key, translated(value)]));
  }
  return message;
}

/**
 * The English catalogue spelled in Arabic letters. It is not Arabic: it is for seeing and testing what a right-to-left
 * translation does to a component, with no translator and no sentence left out.
 */
export const pseudoArabic = translated(en) as MessagesOverride;
