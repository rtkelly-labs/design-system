/**
 * Sketch's neutrals, three ways. The ink has always been a cool near-black, and only the lighter tones are brown.
 * Each slate tone keeps the lightness of the brown it stands in for, so contrast stays where it was.
 */
export type Paper = 'today' | 'pencil' | 'paper';

const PENCIL = { 'text-muted': '#4b5767', 'border-default': '#778495', 'border-subtle': '#bdc4cc', 'accent-quiet': '#576475', 'syntax-comment': '#4b5767' };
const COOL = { ...PENCIL, 'surface-base': '#f2f4f7', 'surface-sunken': '#e8ecf1', 'text-inverse': '#f2f4f7', 'border-subtle': '#b9c1ca', 'delta-ground-hunk': '#dfe5ec' };
export const PAPERS: Record<Paper, { name: string; tones: Readonly<Record<string, string>>; says: string }> = {
  today: { name: 'Today', tones: {}, says: 'Warm paper, brown pencil. The ink is cool, so the pencil and the pen do not match.' },
  pencil: { name: 'Slate pencil', tones: PENCIL, says: 'The same warm paper. Borders, bars and quiet text are slate, close to the ink.' },
  paper: { name: 'Slate paper', tones: COOL, says: 'The paper is cool as well. Closest to midnight, and the least like paper.' },
};
/** As custom properties, for the element that carries `data-theme="sketch"`. */
export const toneVars = (paper: Paper): Record<string, string> => Object.fromEntries(Object.entries(PAPERS[paper].tones).map(([role, value]) => [`--ds-${role}`, value]));
