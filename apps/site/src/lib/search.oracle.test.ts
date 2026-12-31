/**
 * DEV-ONLY MINISEARCH REFERENCE ORACLE & PROPERTY-BASED TESTS.
 *
 * `minisearch` and `fast-check` live strictly in `devDependencies` and are
 * never bundled into the runtime site. MiniSearch serves here as an
 * independent reference oracle configured with the exact feature set the docs
 * site requires:
 *   - camelCase / PascalCase token splitting + joined token retention on index
 *   - case-insensitive alphanumeric query tokenisation
 *   - prefix matching with AND semantics across query words
 *   - field hierarchy (`title` > `page` > `trail` > `text`) and page-over-section boost
 *
 * What MUST agree with the oracle:
 *   1. Exact matched document sets (100% recall & precision parity) for all
 *      generated corpora and queries.
 *   2. Top-result agreement on unambiguous queries (exact title, prefix title,
 *      unique prop/trail/body hits, reordered title tokens, page vs section).
 *
 * Intentional, explicitly verified differences from MiniSearch's BM25+:
 *   1. Strict lexicographic field tiers: a partial title match always beats a
 *      page-title-only match, and a title match always beats repeated body hits.
 *   2. Position awareness: title starts-with and contiguous phrases beat
 *      reordered title tokens, whereas MiniSearch is bag-of-words.
 *   3. Deterministic registry-order tie-breaking (`a.index - b.index`).
 */

import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as fc from 'fast-check';
import MiniSearch from 'minisearch';
import { searchEntries } from './search.ts';
import type { SearchEntry } from './search.ts';

/* --------------------------------------------------- MiniSearch reference oracle */

const splitCamel = (value: string) =>
  value.replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2').replace(/([a-z0-9])([A-Z])/g, '$1 $2');

/**
 * Independent index tokenizer for the MiniSearch reference oracle:
 * splits each alphanumeric run on camelCase/PascalCase boundaries and also
 * emits the unsplit lowercase form when splitting changed it.
 */
function oracleTokenizeIndex(text: string): string[] {
  const out: string[] = [];
  for (const raw of text.split(/[^a-zA-Z0-9]+/)) {
    if (!raw) continue;
    const lowered = raw.toLowerCase();
    const parts = splitCamel(raw)
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter(Boolean);
    for (const part of parts) out.push(part);
    if (parts.length > 1 || parts[0] !== lowered) out.push(lowered);
  }
  return out;
}

/** Independent query tokenizer: case-insensitive split on non-alphanumerics only. */
function oracleTokenizeQuery(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
}

function createOracle(entries: readonly SearchEntry[]) {
  const engine = new MiniSearch<SearchEntry>({
    idField: 'id',
    fields: ['title', 'page', 'trail', 'text'],
    storeFields: ['page'],
    tokenize: oracleTokenizeIndex,
    processTerm: (term) => term || null,
    searchOptions: {
      tokenize: oracleTokenizeQuery,
      combineWith: 'AND',
      prefix: true,
      boost: { title: 16, page: 6, trail: 3, text: 1 },
      boostDocument: (_id, _term, stored) => (stored?.page ? 1 : 1.15),
    },
  });
  engine.addAll([...entries]);
  return (query: string) => engine.search(query).map((hit) => String(hit.id));
}

/* ----------------------------------------------------------- fast-check generators */

const WORDS = [
  'data',
  'table',
  'bar',
  'chart',
  'modal',
  'dialog',
  'alert',
  'button',
  'icon',
  'input',
  'field',
  'text',
  'area',
  'date',
  'picker',
  'tabs',
  'focus',
  'trap',
  'sort',
  'filter',
  'page',
  'guide',
  'open',
  'change',
  'close',
  'a11y',
  'settings',
  'colour',
  'scale',
  'level',
] as const;

const IDENTIFIERS = [
  'DataTable',
  'BarChart',
  'AlertDialog',
  'DatePicker',
  'TextArea',
  'TextField',
  'Textfield',
  'IconButton',
  'A11ySettings',
  'HTMLInput',
  'APIKeys',
  'onOpenChange',
  'closeOnBackdropClick',
  'Tabs',
  'Modal',
  'Button',
  'Mutable',
] as const;

const TRAILS = [
  'Components / Data',
  'Components / Overlays',
  'Components / Actions',
  'Components / Inputs',
  'Components / Navigation',
  'Foundations',
  'Guides',
  'Examples',
] as const;

const wordArb = fc.constantFrom(...WORDS);
const identifierArb = fc.constantFrom(...IDENTIFIERS);
const tokenPieceArb = fc.oneof(wordArb, identifierArb);

const titleArb = fc.oneof(
  identifierArb,
  fc.array(tokenPieceArb, { minLength: 1, maxLength: 4 }).map((parts) => parts.join(' ')),
);

const textArb = fc
  .array(tokenPieceArb, { minLength: 0, maxLength: 8 })
  .map((parts) => parts.join(' '));

const corpusArb: fc.Arbitrary<SearchEntry[]> = fc
  .array(
    fc.record({
      title: titleArb,
      page: fc.option(identifierArb, { nil: undefined }),
      trail: fc.constantFrom(...TRAILS),
      text: textArb,
    }),
    { minLength: 1, maxLength: 25 },
  )
  .map((raw) =>
    raw.map((item, i) => ({
      id: `doc-${i}`,
      title: item.title,
      ...(item.page ? { page: item.page } : {}),
      trail: item.trail,
      href: `/docs/doc-${i}`,
      text: item.text,
    })),
  );

const queryTermArb = fc.oneof(
  wordArb,
  identifierArb,
  wordArb.chain((w) =>
    fc.integer({ min: 1, max: w.length }).map((len) => w.slice(0, len)),
  ),
  identifierArb.chain((id) =>
    fc.integer({ min: 2, max: id.length }).map((len) => id.slice(0, len)),
  ),
);

const queryArb = fc
  .array(queryTermArb, { minLength: 1, maxLength: 3 })
  .map((terms) => terms.join(' '));

/* ------------------------------------------- Differential tests vs MiniSearch oracle */

test('differential: matched document sets match the MiniSearch reference oracle across generated corpora', () => {
  fc.assert(
    fc.property(corpusArb, fc.array(queryArb, { minLength: 1, maxLength: 6 }), (entries, queries) => {
      const oracle = createOracle(entries);
      for (const query of queries) {
        const actualIds = new Set(searchEntries(entries, query, entries.length).map((e) => e.id));
        const oracleIds = new Set(oracle(query));
        assert.deepEqual(actualIds, oracleIds, `set mismatch for query "${query}"`);
      }
    }),
    { numRuns: 120 },
  );
});

test('differential: agrees with the MiniSearch oracle on top result for unambiguous queries', () => {
  const uniqueTokenArb = fc.constantFrom('zephyr', 'quasar', 'cobalt', 'velvet', 'granite', 'obsidian');
  const pairArb = fc.tuple(
    fc.constantFrom('Amber', 'Quartz', 'Topaz'),
    fc.constantFrom('Grid', 'Sheet', 'Panel'),
  );

  fc.assert(
    fc.property(corpusArb, uniqueTokenArb, pairArb, (distractors, unique, [left, right]) => {
      const camel = `${left}${right}`;
      const entries: SearchEntry[] = [
        ...distractors,
        {
          id: 'target-exact',
          title: camel,
          trail: 'Components / Data',
          href: '/docs/target-exact',
          text: `Docs for ${camel}.`,
        },
        {
          id: 'target-prop',
          title: 'Prop reference',
          trail: 'Guides',
          href: '/docs/target-prop',
          text: `Supports on${unique[0]!.toUpperCase()}${unique.slice(1)}Change callback.`,
        },
        {
          id: 'target-trail',
          title: 'Category overview',
          trail: `Components / ${unique}Suite`,
          href: '/docs/target-trail',
          text: 'General documentation.',
        },
      ];
      const oracle = createOracle(entries);

      for (const query of [
        camel,
        camel.toLowerCase(),
        `${left.toLowerCase()} ${right.toLowerCase()}`,
        `${right.toLowerCase()} ${left.toLowerCase()}`,
        camel.slice(0, camel.length - 2),
      ]) {
        const actualTop = searchEntries(entries, query, entries.length)[0]?.id;
        const oracleTop = oracle(query)[0];
        assert.equal(actualTop, 'target-exact', `expected target-exact first for "${query}"`);
        assert.equal(actualTop, oracleTop, `oracle disagreed on top hit for "${query}"`);
      }

      assert.equal(searchEntries(entries, unique, entries.length)[0]?.id, oracle(unique)[0]);
      assert.equal(
        searchEntries(entries, `on${unique}change`, entries.length)[0]?.id,
        'target-prop',
      );
      assert.equal(
        searchEntries(entries, `on${unique}change`, entries.length)[0]?.id,
        oracle(`on${unique}change`)[0],
      );
      assert.equal(
        searchEntries(entries, `${unique}suite`, entries.length)[0]?.id,
        'target-trail',
      );
      assert.equal(
        searchEntries(entries, `${unique}suite`, entries.length)[0]?.id,
        oracle(`${unique}suite`)[0],
      );
    }),
    { numRuns: 80 },
  );
});

test('explicit intentional divergences from MiniSearch BM25+ are documented and enforced', () => {
  // 1. Strict field-tier dominance: a partial title match beats a page-title-only
  //    match even when BM25+ scores the two-term page match higher.
  const fieldTierEntries: SearchEntry[] = [
    {
      id: 'page-only',
      title: 'Basic usage',
      page: 'DataTable',
      trail: 'Components / Data',
      href: '/docs/data-table#basic',
      text: '',
    },
    {
      id: 'partial-title',
      title: 'Table options',
      trail: 'Guides',
      href: '/docs/table-options',
      text: 'data',
    },
  ];
  const oracleField = createOracle(fieldTierEntries);
  assert.deepEqual(new Set(searchEntries(fieldTierEntries, 'data table').map((e) => e.id)), new Set(oracleField('data table')));
  assert.equal(searchEntries(fieldTierEntries, 'data table')[0]?.id, 'partial-title');

  // 2. Phrase position awareness: starts-with > contiguous phrase > reordered
  //    tokens, whereas MiniSearch's bag-of-words treats all token orders equally.
  const phraseEntries: SearchEntry[] = [
    { id: 'reordered', title: 'Table for data', trail: 'Guides', href: '/docs/r', text: '' },
    { id: 'contiguous', title: 'Using data table', trail: 'Guides', href: '/docs/c', text: '' },
    { id: 'starts', title: 'Data table guide', trail: 'Guides', href: '/docs/s', text: '' },
  ];
  const oraclePhrase = createOracle(phraseEntries);
  assert.deepEqual(new Set(searchEntries(phraseEntries, 'data table').map((e) => e.id)), new Set(oraclePhrase('data table')));
  assert.deepEqual(
    searchEntries(phraseEntries, 'data table').map((e) => e.id),
    ['starts', 'contiguous', 'reordered'],
  );
});

/* --------------------------------------- Algebraic & metamorphic PBT invariants */

test('PBT: strict case insensitivity — search(q) === search(q.toUpperCase()) === search(q.toLowerCase())', () => {
  fc.assert(
    fc.property(corpusArb, queryArb, (entries, query) => {
      const base = searchEntries(entries, query, entries.length).map((e) => e.id);
      const upper = searchEntries(entries, query.toUpperCase(), entries.length).map((e) => e.id);
      const lower = searchEntries(entries, query.toLowerCase(), entries.length).map((e) => e.id);
      assert.deepEqual(base, upper);
      assert.deepEqual(base, lower);
    }),
    { numRuns: 150 },
  );
});

test('PBT: punctuation and whitespace normalisation invariance', () => {
  const sepArb = fc.array(fc.constantFrom(' ', '\t', '\n', '-', '_', '/', '.', ':', '!', '?'), {
    minLength: 1,
    maxLength: 5,
  }).map((chars) => chars.join(''));

  fc.assert(
    fc.property(
      corpusArb,
      fc.array(queryTermArb, { minLength: 1, maxLength: 3 }),
      sepArb,
      sepArb,
      (entries, terms, sepA, sepB) => {
        const qA = `${sepA}${terms.join(sepA)}${sepA}`;
        const qB = `${sepB}${terms.join(sepB)}${sepB}`;
        assert.deepEqual(
          searchEntries(entries, qA, entries.length).map((e) => e.id),
          searchEntries(entries, qB, entries.length).map((e) => e.id),
        );
      },
    ),
    { numRuns: 150 },
  );
});

test('PBT: multi-word matched set commutativity — set(search("a b")) === set(search("b a"))', () => {
  fc.assert(
    fc.property(corpusArb, queryTermArb, queryTermArb, (entries, a, b) => {
      const ab = new Set(searchEntries(entries, `${a} ${b}`, entries.length).map((e) => e.id));
      const ba = new Set(searchEntries(entries, `${b} ${a}`, entries.length).map((e) => e.id));
      assert.deepEqual(ab, ba);
    }),
    { numRuns: 150 },
  );
});

test('PBT: narrowing monotonicity — set(search("a b")) ⊆ set(search("a"))', () => {
  fc.assert(
    fc.property(corpusArb, queryTermArb, queryTermArb, (entries, a, b) => {
      const broad = new Set(searchEntries(entries, a, entries.length).map((e) => e.id));
      const narrow = searchEntries(entries, `${a} ${b}`, entries.length).map((e) => e.id);
      for (const id of narrow) {
        assert.ok(broad.has(id), `narrow result "${id}" for "${a} ${b}" missing from broad "${a}"`);
      }
    }),
    { numRuns: 150 },
  );
});

test('PBT: limit monotonicity, bounds, and determinism across repeated cached calls', () => {
  fc.assert(
    fc.property(
      corpusArb,
      queryArb,
      fc.integer({ min: 0, max: 20 }),
      fc.integer({ min: 0, max: 20 }),
      (entries, query, k, m) => {
        const small = searchEntries(entries, query, k).map((e) => e.id);
        const large = searchEntries(entries, query, k + m).map((e) => e.id);
        const repeated = searchEntries(entries, query, k).map((e) => e.id);

        assert.ok(small.length <= k);
        assert.deepEqual(small, large.slice(0, k));
        assert.deepEqual(small, repeated);
      },
    ),
    { numRuns: 150 },
  );
});

test('PBT: exact-title dominance and page-over-section dominance under any capitalization', () => {
  fc.assert(
    fc.property(
      corpusArb,
      fc.constantFrom('Modal', 'Textfield', 'DataTable', 'BarChart', 'Button'),
      (distractors, name) => {
        // Filter out distractors that accidentally share the exact title so the
        // injected page + section pair are the unique exact-title contenders.
        const normTarget = name.toLowerCase();
        const others = distractors.filter(
          (d) =>
            d.title.toLowerCase().replace(/[^a-z0-9]+/g, '') !== normTarget,
        );
        const entries: SearchEntry[] = [
          ...others,
          { id: 'section-same-page', title: name, page: name, trail: 'Components', href: '/docs/s1', text: name },
          { id: 'section-other-page', title: name, page: 'Guides', trail: 'Guides', href: '/docs/s2', text: name },
          { id: 'prefix-page', title: `${name} guide`, trail: 'Guides', href: '/docs/p2', text: name },
          { id: 'exact-page', title: name, trail: 'Components', href: '/docs/p1', text: '' },
        ];

        for (const variant of [name, name.toLowerCase(), name.toUpperCase()]) {
          const ranked = searchEntries(entries, variant, entries.length).map((e) => e.id);
          assert.equal(ranked[0], 'exact-page', `exact page should win for "${variant}"`);
          assert.ok(
            ranked.indexOf('section-same-page') < ranked.indexOf('section-other-page'),
            'same-page section should outrank other-page section on exact title tie',
          );
          assert.ok(
            ranked.indexOf('section-other-page') < ranked.indexOf('prefix-page'),
            'exact title section should outrank prefix title page',
          );
        }
      },
    ),
    { numRuns: 80 },
  );
});

test('differential: matched document sets match the MiniSearch reference oracle across arbitrary mixed-case strings', () => {
  const mixedStringArb = fc.stringMatching(/^[a-zA-Z0-9 _/-]{0,24}$/);
  const arbitraryCorpusArb: fc.Arbitrary<SearchEntry[]> = fc
    .array(
      fc.record({
        title: mixedStringArb,
        page: fc.option(mixedStringArb, { nil: undefined }),
        trail: mixedStringArb,
        text: mixedStringArb,
      }),
      { minLength: 1, maxLength: 15 },
    )
    .map((items) =>
      items.map((item, i) => ({
        id: `arb-${i}`,
        title: item.title,
        ...(item.page ? { page: item.page } : {}),
        trail: item.trail,
        href: `/docs/arb-${i}`,
        text: item.text,
      })),
    );

  fc.assert(
    fc.property(arbitraryCorpusArb, mixedStringArb, (entries, query) => {
      const oracle = createOracle(entries);
      const actualIds = new Set(searchEntries(entries, query, entries.length).map((e) => e.id));
      const oracleIds = new Set(oracle(query));
      assert.deepEqual(actualIds, oracleIds, `arbitrary-string mismatch for query "${query}"`);
    }),
    { numRuns: 150 },
  );
});

test('PBT: partial-title matches always outrank page-title-only matches for multi-word queries', () => {
  const cap = (s: string) => `${s[0]!.toUpperCase()}${s.slice(1)}`;
  const distinctPairArb = fc
    .tuple(wordArb, wordArb)
    .filter(([a, b]) => !a.startsWith(b) && !b.startsWith(a));

  fc.assert(
    fc.property(distinctPairArb, ([a, b]) => {
      const entries: SearchEntry[] = [
        {
          id: 'page-title-only',
          title: 'Overview',
          page: `${cap(a)}${cap(b)}`,
          trail: 'Components',
          href: '/docs/page-only',
          text: '',
        },
        {
          id: 'partial-title',
          title: `${cap(b)} options`,
          trail: 'Guides',
          href: '/docs/partial-title',
          text: a,
        },
      ];

      for (const query of [`${a} ${b}`, `${b} ${a}`, `${cap(a)} ${cap(b)}`]) {
        assert.deepEqual(
          searchEntries(entries, query, entries.length).map((e) => e.id),
          ['partial-title', 'page-title-only'],
          `expected partial-title ahead of page-title-only for "${query}"`,
        );
      }
    }),
    { numRuns: 100 },
  );
});

test('PBT: no crashes and empty results on empty, punctuation-only, or huge adversarial queries', () => {
  const punctuationOnlyArb = fc
    .array(fc.constantFrom(' ', '\t', '\n', '-', '_', '/', '.', '!', '@', '#', '$', '%', '^', '&', '*', '(', ')'), {
      minLength: 0,
      maxLength: 60,
    })
    .map((chars) => chars.join(''));

  fc.assert(
    fc.property(corpusArb, punctuationOnlyArb, (entries, query) => {
      assert.deepEqual(searchEntries(entries, query), []);
    }),
    { numRuns: 100 },
  );

  fc.assert(
    fc.property(corpusArb, fc.string({ minLength: 0, maxLength: 500 }), (entries, adversarial) => {
      const results = searchEntries(entries, adversarial);
      assert.ok(Array.isArray(results));
      assert.ok(results.length <= 12);
    }),
    { numRuns: 100 },
  );

  // Huge single-token and multi-token queries never throw or blow up regexes.
  const sample: SearchEntry[] = [
    { id: 'dt', title: 'DataTable', trail: 'Components / Data', href: '/docs/dt', text: 'table' },
  ];
  assert.deepEqual(searchEntries(sample, 'a'.repeat(50_000)), []);
  assert.deepEqual(searchEntries(sample, `${'data '.repeat(2000)}nonexistent`), []);
});
