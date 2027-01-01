import type { Messages } from '../../messages/messages';
import { ar } from './ar';
import { de } from './de';
import { ja } from './ja';
import { pl } from './pl';
import { th } from './th';

/**
 * The languages every component is drawn in, to test that it can be translated (ADR 0024). Each is here for what it does
 * to a layout or a sentence, and not because anyone ships it: they are not published, and no reader has checked them.
 */
export const LANGUAGES = {
  de: { name: 'German', shows: 'long words that cannot break', messages: de },
  ar: { name: 'Arabic', shows: 'right to left, joined letters, six plural forms', messages: ar },
  pl: { name: 'Polish', shows: 'four plural forms, marks on Latin letters', messages: pl },
  ja: { name: 'Japanese', shows: 'wide characters, no spaces, no capitals', messages: ja },
  th: { name: 'Thai', shows: 'marks above and below a letter, no spaces', messages: th },
} satisfies Record<string, { name: string; shows: string; messages: Messages }>;

export type Language = keyof typeof LANGUAGES;
