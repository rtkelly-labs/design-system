/**
 * Search over pages and their sections, entirely in the browser.
 *
 * The index is small — every page and every section heading, built at build
 * time from the same registry that builds the navigation — so it travels with
 * the page and a query costs a filter, not a request. That is what makes it
 * instant on a static host with no search service behind it.
 *
 * Zero runtime dependencies: normalised fields are cached per entries array
 * (`WeakMap`) so keystrokes do not re-tokenise the index. Recall, precision,
 * and ranking invariants are verified against a dev-only MiniSearch reference
 * oracle and property-based tests in `search.oracle.test.ts`.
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

type MatchKind = 'none' | 'prefix' | 'exact';

interface Field {
  /** Camel-split normalised text, e.g. `"data table"`. */
  norm: string;
  /** Unsplit normalised text, e.g. `"datatable"`, so joined queries still match. */
  raw: string;
  /** Deduplicated union of split and raw tokens for exact/prefix matching. */
  tokens: string[];
  tokenSet: ReadonlySet<string>;
}

interface IndexedEntry {
  entry: SearchEntry;
  index: number;
  title: Field;
  page: Field;
  trail: Field;
  text: Field;
}

const splitCamel = (value: string) =>
  value.replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2').replace(/([a-z0-9])([A-Z])/g, '$1 $2');

const normaliseRaw = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

const normalise = (value: string) => normaliseRaw(splitCamel(value));

function makeField(value: string): Field {
  const norm = normalise(value);
  const raw = normaliseRaw(value);
  const tokenSet = new Set<string>();
  if (norm) {
    for (const token of norm.split(' ')) tokenSet.add(token);
  }
  if (raw && raw !== norm) {
    for (const token of raw.split(' ')) tokenSet.add(token);
  }
  return {
    norm,
    raw,
    tokens: [...tokenSet],
    tokenSet,
  };
}

const indexCache = new WeakMap<readonly SearchEntry[], IndexedEntry[]>();

function getIndex(entries: readonly SearchEntry[]): IndexedEntry[] {
  const cached = indexCache.get(entries);
  if (cached && cached.length === entries.length) return cached;
  const indexed = entries.map((entry, index) => ({
    entry,
    index,
    title: makeField(entry.title),
    page: makeField(entry.page ?? ''),
    trail: makeField(entry.trail),
    text: makeField(entry.text),
  }));
  indexCache.set(entries, indexed);
  return indexed;
}

/**
 * Word-boundary exact/prefix matching only (no mid-word substring hits like
 * `"tab"` matching `"mutable"`), matching the MiniSearch reference oracle.
 */
function matchWord(field: Field, word: string): MatchKind {
  if (field.tokens.length === 0) return 'none';
  if (field.tokenSet.has(word)) return 'exact';
  for (const token of field.tokens) {
    if (token.startsWith(word)) return 'prefix';
  }
  return 'none';
}

const KIND_SCORE: Record<MatchKind, number> = {
  none: 0,
  prefix: 4,
  exact: 5,
};

const PAGE_BONUS = 5;

/**
 * Score an indexed entry against a query. Every query word must match an exact
 * or prefix token somewhere in the entry (AND semantics).
 *
 * Tiers are strictly disjoint so lower-field bonuses cannot invert higher
 * tiers regardless of query length:
 * 1. Exact title match (split or joined)         [7000, 7005]
 * 2. Title starts with query phrase              [6000, 6005]
 * 3. All query words match title tokens          [5032, 5145]
 * 4. Partial title match (+ lower-field words)   (4000, 4505]
 * 5. Page title match (`entry.page`)             (3000, 3600]
 * 6. Trail match (`entry.trail`)                 (2000, 2505]
 * 7. Body text match (`entry.text`)              [1320, 1405]
 *
 * Within equal tiers, exact tokens beat prefixes, pages beat sections
 * (`!entry.page`), and input order breaks remaining ties.
 */
function score(indexed: IndexedEntry, words: readonly string[], phrase: string): number {
  const { entry, title, page, trail, text } = indexed;

  let titleMatches = 0;
  let pageMatches = 0;
  let trailMatches = 0;

  let titleSum = 0;
  let pageSum = 0;
  let trailSum = 0;
  let textSum = 0;

  let belowTitleSum = 0;
  let belowPageSum = 0;
  let belowTrailSum = 0;

  for (const word of words) {
    const tk = matchWord(title, word);
    const pk = matchWord(page, word);
    const trk = matchWord(trail, word);
    const txk = matchWord(text, word);
    if (tk === 'none' && pk === 'none' && trk === 'none' && txk === 'none') return 0;

    const ts = KIND_SCORE[tk];
    const ps = KIND_SCORE[pk];
    const trs = KIND_SCORE[trk];
    const txs = KIND_SCORE[txk];

    if (ts > 0) {
      titleMatches++;
      titleSum += ts;
    } else {
      belowTitleSum += Math.max(ps * 10, trs * 5, txs * 2);
    }

    if (ps > 0) {
      pageMatches++;
      pageSum += ps;
    } else {
      belowPageSum += Math.max(trs * 10, txs * 4);
    }

    if (trs > 0) {
      trailMatches++;
      trailSum += trs;
    } else {
      belowTrailSum += txs;
    }

    textSum += txs;
  }

  const n = words.length;
  const pageBonus = entry.page ? 0 : PAGE_BONUS;

  // Kept strictly below PAGE_BONUS so a section never outranks a page at the same title tier.
  const sectionPageTiebreak =
    page.norm === phrase || page.raw === phrase
      ? 2
      : page.norm.startsWith(phrase) || page.raw.startsWith(phrase)
        ? 1
        : 0;

  if (title.norm === phrase || title.raw === phrase) {
    return 7000 + pageBonus + sectionPageTiebreak;
  }
  if (title.norm.startsWith(phrase) || title.raw.startsWith(phrase)) {
    return 6000 + pageBonus + sectionPageTiebreak;
  }
  if (titleMatches === n) {
    const hasPhrase = title.norm.includes(phrase) || title.raw.includes(phrase);
    const titleAvg = titleSum / (5 * n);
    return 5000 + (hasPhrase ? 100 : 0) + titleAvg * 40 + pageBonus + sectionPageTiebreak;
  }
  if (titleMatches > 0) {
    const titleAvg = titleSum / (5 * n);
    const lowerAvg = belowTitleSum / (50 * n);
    return 4000 + titleAvg * 400 + lowerAvg * 100 + pageBonus;
  }
  if (pageMatches > 0) {
    const pagePhraseBonus =
      page.norm === phrase || page.raw === phrase
        ? 100
        : page.norm.startsWith(phrase) || page.raw.startsWith(phrase)
          ? 60
          : pageMatches === n
            ? 30
            : 0;
    const pageAvg = pageSum / (5 * n);
    const lowerAvg = belowPageSum / (50 * n);
    return 3000 + pagePhraseBonus + pageAvg * 400 + lowerAvg * 100;
  }
  if (trailMatches > 0) {
    const trailAvg = trailSum / (5 * n);
    const lowerAvg = belowTrailSum / (5 * n);
    return 2000 + trailAvg * 400 + lowerAvg * 100 + pageBonus;
  }

  const textAvg = textSum / (5 * n);
  return 1000 + textAvg * 400 + pageBonus;
}

export function searchEntries(entries: readonly SearchEntry[], query: string, limit = 12): SearchEntry[] {
  if (limit <= 0) return [];
  // Queries are lowercased without camelCase splitting so search is strictly
  // case-insensitive (`TextField` === `textfield` === `TEXTFIELD`) while index
  // entries carry both split and joined tokens.
  const phrase = normaliseRaw(query);
  if (!phrase) return [];
  const words = phrase.split(' ');
  const indexed = getIndex(entries);

  return indexed
    .map((item) => ({ item, s: score(item, words, phrase) }))
    .filter((r) => r.s > 0)
    .sort((a, b) => b.s - a.s || a.item.index - b.item.index)
    .slice(0, limit)
    .map((r) => r.item.entry);
}
