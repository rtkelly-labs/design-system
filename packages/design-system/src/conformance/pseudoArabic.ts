import { respelled } from './respelled';

const LETTERS: Record<string, string> = {
  a: 'ا', b: 'ب', c: 'ك', d: 'د', e: 'ي', f: 'ف', g: 'ج', h: 'ه', i: 'ي', j: 'ج', k: 'ك', l: 'ل', m: 'م',
  n: 'ن', o: 'و', p: 'ب', q: 'ق', r: 'ر', s: 'س', t: 'ت', u: 'و', v: 'ف', w: 'و', x: 'خ', y: 'ي', z: 'ز',
};

/**
 * The English catalogue spelled in Arabic letters. It is not Arabic: it is for seeing and testing what a right-to-left
 * translation does to a component, with no translator and no sentence left out.
 */
export const pseudoArabic = respelled((text) => text.replace(/[a-z]/gi, (letter) => LETTERS[letter.toLowerCase()]!));
