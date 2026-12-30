/**
 * Search over pages and their sections, entirely in the browser.
 *
 * The index is small — every page and every section heading, built at build
 * time from the same registry that builds the navigation — so it travels with
 * the page and a query costs a filter, not a request. That is what makes it
 * instant on a static host with no search service behind it.
 */

export interface SearchEntry {
  /** Stable key, and the option's DOM id suffix. */
  id: string;
  /** What the result is called: a page title, or a section heading. */
  title: string;
  /** The page a section belongs to; absent on a page entry. */
  page?: string;
  /** Group label shown beside the result — `Components / Data`. */
  trail: string;
  href: string;
  /** Extra words that should find this entry. */
  text: string;
}

type MatchKind = 'none' | 'substring' | 'prefix' | 'exact';

interface Field {
  /** Camel-split normalised text, e.g. `"data table"`. */
  norm: string;
  /** Unsplit normalised text, e.g. `"datatable"`, so joined queries still match. */
  raw: string;
  tokens: string[];
  rawTokens: string[];
}

const splitCamel = (value: string) =>
  value.replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2').replace(/([a-z0-9])([A-Z])/g, '$1 $2');

const normaliseRaw = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

const normalise = (value: string) => normaliseRaw(splitCamel(value));

function makeField(value: string): Field {
  const norm = normalise(value);
  const raw = normaliseRaw(value);
  return {
    norm,
    raw,
    tokens: norm ? norm.split(' ') : [],
    rawTokens: raw && raw !== norm ? raw.split(' ') : [],
  };
}

function matchWord(field: Field, word: string): MatchKind {
  if (!field.norm) return 'none';
  if (field.tokens.includes(word) || field.rawTokens.includes(word)) return 'exact';
  if (field.tokens.some((t) => t.startsWith(word)) || field.rawTokens.some((t) => t.startsWith(word))) {
    return 'prefix';
  }
  if (field.norm.includes(word) || field.raw.includes(word)) return 'substring';
  return 'none';
}

const isBoundary = (kind: MatchKind) => kind === 'exact' || kind === 'prefix';

const KIND_WEIGHT: Record<MatchKind, number> = {
  none: 0,
  substring: 0.25,
  prefix: 0.8,
  exact: 1,
};

function fieldAverage(matches: readonly MatchKind[]): number {
  let sum = 0;
  for (const kind of matches) sum += KIND_WEIGHT[kind];
  return sum / matches.length;
}

const WORD_SCORE = {
  title: { none: 0, substring: 160, prefix: 300, exact: 360 },
  page: { none: 0, substring: 120, prefix: 200, exact: 240 },
  trail: { none: 0, substring: 50, prefix: 80, exact: 100 },
  text: { none: 0, substring: 10, prefix: 32, exact: 40 },
} as const;

const PAGE_BONUS = 5;

/**
 * Score an entry against a query. Every query word must appear somewhere in the
 * entry. Full title matches rank highest (exact > starts-with > all query words
 * at title token boundaries > mid-word title substring), followed by partial
 * title, page title, `trail`, and body `text`. Within every field, word-boundary
 * and prefix token matches beat mid-word substrings, and a page beats a section
 * with the same match tier.
 */
function score(entry: SearchEntry, words: readonly string[], phrase: string): number {
  const title = makeField(entry.title);
  const page = makeField(entry.page ?? '');
  const trail = makeField(entry.trail);
  const text = makeField(entry.text);

  const titleKinds: MatchKind[] = [];
  let wordSum = 0;

  for (const word of words) {
    const tk = matchWord(title, word);
    const pk = matchWord(page, word);
    const trk = matchWord(trail, word);
    const txk = matchWord(text, word);
    const best = Math.max(
      WORD_SCORE.title[tk],
      WORD_SCORE.page[pk],
      WORD_SCORE.trail[trk],
      WORD_SCORE.text[txk],
    );
    if (best === 0) return 0;
    titleKinds.push(tk);
    wordSum += best;
  }

  const pageBonus = entry.page ? 0 : PAGE_BONUS;
  const titleExact = title.norm === phrase || title.raw === phrase;
  const titleStarts = title.norm.startsWith(phrase) || title.raw.startsWith(phrase);
  const titleHasPhrase = title.norm.includes(phrase) || title.raw.includes(phrase);
  const titleAllBoundary = titleKinds.every(isBoundary);

  // Kept strictly below PAGE_BONUS so a section never outranks a page with an equal title match.
  const sectionPageTiebreak =
    page.norm === phrase || page.raw === phrase
      ? 2
      : page.norm.startsWith(phrase) || page.raw.startsWith(phrase)
        ? 1
        : 0;

  if (titleExact) return 1000 + pageBonus + sectionPageTiebreak;
  if (titleStarts) return 800 + pageBonus + sectionPageTiebreak;
  if (titleAllBoundary) {
    return (
      600 +
      (titleHasPhrase ? 30 : 0) +
      Math.round(fieldAverage(titleKinds) * 20) +
      pageBonus +
      sectionPageTiebreak
    );
  }
  if (titleHasPhrase) return 500 + pageBonus + sectionPageTiebreak;

  let s = wordSum / words.length;
  if (page.norm) {
    if (page.norm === phrase || page.raw === phrase) s += 40;
    else if (page.norm.startsWith(phrase) || page.raw.startsWith(phrase)) s += 25;
  }
  return s + pageBonus;
}

export function searchEntries(entries: readonly SearchEntry[], query: string, limit = 12): SearchEntry[] {
  const phrase = normalise(query);
  if (!phrase) return [];
  const words = phrase.split(' ');
  return entries
    .map((entry, index) => ({ entry, index, s: score(entry, words, phrase) }))
    .filter((r) => r.s > 0)
    .sort((a, b) => b.s - a.s || a.index - b.index)
    .slice(0, limit)
    .map((r) => r.entry);
}
