import { isValidElement } from 'react';
import { en } from '../messages/en';
import type { MessagesOverride } from '../messages/messages';

/** The English catalogue with every text in it put through `spell`, and what a message returns too. */
export function respelled(spell: (text: string) => string): MessagesOverride {
  const through = (message: unknown): unknown => {
    if (typeof message === 'string') return spell(message);
    if (typeof message === 'function') return (...values: unknown[]) => through((message as (...values: unknown[]) => unknown)(...values));
    if (Array.isArray(message)) return message.map(through);
    if (typeof message === 'object' && message !== null && !isValidElement(message)) {
      return Object.fromEntries(Object.entries(message).map(([key, value]) => [key, through(value)]));
    }
    return message;
  };
  return through(en) as MessagesOverride;
}
