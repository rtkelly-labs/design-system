/**
 * How large a title can be set, worked out from its letters rather than measured on the page.
 *
 * The size is then a CSS formula, so the first paint is right at any width and nothing moves
 * after it.
 */

/** What Big Shoulders at its heaviest takes for each capital, sign and digit, in thousandths of an em. */
const WIDTHS: Record<number, string> = {
  220: "·'", 225: ' \u00a0I|', 250: '!.:¡,;‘’*', 275: '1`•', 300: '()°', 360: '[]²³', 390: '«»{}',
  410: 'EFLTªº"/\\', 420: 'Z', 460: 'JY“”^-™¢', 475: 'BPRSXÞ$§¥®', 480: 'A?¿×', 490: '27CHU', 500: 'DGKOQVØ689„',
  520: '0345=−', 545: 'NÐ£~+±÷–', 575: '<>€½¼¶', 620: '&', 690: 'ÆŒ%©_', 725: '@¾…', 745: '#M', 800: 'W', 905: '—',
};
const WIDTH = new Map(Object.entries(WIDTHS).flatMap(([width, letters]) => [...letters].map((letter) => [letter, Number(width)])));
const SPACE = WIDTH.get(' ')!;

/** The width of a line. An accent takes no more than its letter does, and an unknown letter gets a whole em. */
export const lineWidth = (line: string): number =>
  [...line.toUpperCase().normalize('NFD').replace(/\p{Mn}/gu, '')].reduce((sum, letter) => sum + (WIDTH.get(letter) ?? 1000), 0);

/** A sign on its own goes with the word after it, not at the end of a line. */
const joined = (title: string) => title.trim().replace(/\s+/g, ' ').replace(/(?<=^| )([&+–—-]) /g, '$1\u00a0');

/** How many lines a browser makes of words `widths` wide: each line takes as many as fit in `room`. */
function linesIn(room: number, widths: readonly number[]): number {
  let lines = 1;
  let taken = -SPACE;
  for (const width of widths) {
    taken += SPACE + width;
    if (taken > room) {
      lines++;
      taken = width;
    }
  }
  return lines;
}

export interface Setting {
  /** In ems, with a little to spare. */
  width: number;
  lines: number;
}

export interface Statement {
  text: string;
  /** From one line to the next, in ems: tight, unless something hangs below the capitals or stands above them. */
  leading: number;
  /** Every number of lines worth trying, each with the width it needs. */
  settings: readonly Setting[];
}

const MOST_LINES = 5;

export function planStatement(title: string): Statement {
  const text = joined(title);
  const capitals = text.toUpperCase();
  const above = /\p{Mn}/u.test(capitals.normalize('NFD').replace(/\u0327/g, ''));
  const below = /[QÇ,;$()[\]{}]/.test(capitals);
  const widths = text.split(' ').map(lineWidth);
  // The narrowest room for each number of lines is as wide as some run of the words. Widest first, so the narrowest is kept.
  const runs = widths.flatMap((_, from) => widths.slice(from).map((_, more) => widths.slice(from, from + more + 1).reduce((sum, width) => sum + SPACE + width)));
  const rooms = new Map(runs.filter((room) => room >= Math.max(...widths)).sort((a, b) => b - a).map((room) => [linesIn(room, widths), room]));
  const settings = [...rooms].filter(([lines]) => lines <= MOST_LINES).map(([lines, room]) => ({ lines, width: Math.ceil(room * 0.102) / 100 }));
  return { text, leading: 0.84 + (below ? 0.12 : 0) + (above ? 0.2 : 0), settings };
}

/**
 * The largest size that fits the title in a box as wide as its container and `--tall` high.
 *
 * Each setting has the size at which it just fits, and the largest of those wins. The browser then
 * breaks the lines itself: it never needs more of them than the setting did.
 */
export function statementSize({ leading, settings }: Statement): string {
  const sizes = settings.map(({ width, lines }) => `min(100cqw / ${width}, var(--tall) / ${Math.round(lines * leading * 100) / 100})`);
  return sizes.length > 1 ? `max(${sizes.join(', ')})` : sizes[0]!;
}
