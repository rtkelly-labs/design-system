import { respelled } from './respelled';

/** Ends of German nouns, longest first. They make a word longer and not a sentence of more words, which is what German does. */
const ENDINGS = ['einstellungen', 'verwaltung', 'übersicht', 'anzeige', 'schaft', 'keit', 'ung'];
const LENGTHENED = new RegExp(`(?:${ENDINGS.join('|')})$`, 'i');

/** How much longer a translation from English gets, for a text of this many letters. A short one grows the most. */
const growth = (letters: number) => (letters <= 10 ? 1 : letters <= 20 ? 0.8 : letters <= 30 ? 0.6 : letters <= 50 ? 0.45 : 0.35);

/**
 * `text` as long as a German one: `Copy` is `Copykeit` (Kopieren), `Close dialog` is `Close dialogübersicht`. Its
 * longest words take the endings. A word that has one is left, because a message can be given words that are another's.
 */
export function lengthened(text: string): string {
  const words = [...text.matchAll(/\p{L}{3,}/gu)].filter(([word]) => !LENGTHENED.test(word));
  const letters = words.reduce((sum, [word]) => sum + word.length, 0);
  let room = Math.round(letters * growth(letters));
  const ends = new Map<number, string>();
  for (const match of words.sort((a, b) => b[0].length - a[0].length)) {
    const ending = ENDINGS.find((end) => end.length <= room);
    if (!ending) break;
    room -= ending.length;
    ends.set(match.index + match[0].length, match[0] === match[0].toUpperCase() ? ending.toUpperCase() : ending);
  }
  return text.replace(/(?<=\p{L})(?!\p{L})/gu, (_, at: number) => ends.get(at) ?? '');
}

/**
 * The English catalogue at the length of a German one. It is not German: it is for seeing what long words do to a
 * component, with no translator and no message left short.
 */
export const pseudoGerman = respelled(lengthened);
