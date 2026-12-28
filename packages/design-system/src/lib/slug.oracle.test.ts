/**
 * This oracle owns the promise that anchors made here are the ones
 * `github-slugger` makes, checked on every string `slugify(heading)` and
 * `slugger.slug(heading)` return. It owns `slugify`, `Slugger.slug` and
 * `Slugger.reset` in `src/lib/slug.ts`.
 *
 * ```ts
 * slugify('🚀 Getting started') // → '-getting-started': the emoji goes, its space becomes '-'
 * slugify('Café: 日本語') // → 'café-日本語'
 * slugger.slug('Example 1') // → 'example-1-1' when 'Example', 'Example' came first
 * slugger.reset() // → the next heading is slugged as the first of a new document
 * slugify('\ud83d') // → a string, as for every heading
 * ```
 *
 * `Example`, `Example`, `Example 1`: the second heading takes `example-1`, so
 * what is left for the third, whose own slug is `example-1`? Counting how
 * often each slug was asked for says "never, so it is free", and the page gets
 * two elements with one id.
 *
 * Two parts decide an anchor. The heading's *slug* depends on its text alone.
 * The *taken anchors* are every anchor the document has handed out, whether it
 * came from a heading's own slug or from a number added to one. A page built
 * by `rehype-slug` and a contents rail built here only meet if both parts
 * agree, because neither side can see the other's ids.
 *
 * For every heading, `slugify` lowercases the text, keeps letters, combining
 * marks, decimal digits, connectors such as `_`, and `-`, turns each space into
 * `-`, and drops everything else: "deliberately compatible with
 * `github-slugger`". A dropped character does not take the space beside it, so
 * `Input → output` is `input--output`. Only the plain space becomes `-`, and it
 * does so at the ends too: the text beside an image, ` Acme`, is `-acme`, and a
 * heading written over two lines loses the break and joins its words. `²`, `½`
 * and `①` are numbers but not decimal digits, and go; `Ⅷ` and `ⓐ` are
 * alphabetic, and stay. The variation selector in `⚠️` is a mark, so it stays
 * when the sign goes. When this breaks, a link in the rail goes nowhere.
 *
 * For every document, each heading gets its slug if that anchor is not taken,
 * and otherwise the first of slug`-1`, slug`-2`, … that is not. When this
 * breaks, a link lands on an earlier section. For every document, a `Slugger`
 * after `reset()` gives the anchors a new one gives. For every string, both
 * calls return a string.
 *
 * The model walks a heading one character at a time and asks Unicode what each
 * one is; for a document it keeps the list of anchors given so far. Histories
 * mix every character up to U+086F with chosen ones beyond it, and documents
 * draw on few stems with numbers in the text, so that added numbers and written
 * ones meet. The driver records the returned strings and any error. Each is
 * compared as it is returned.
 *
 * Limits. Letters that Unicode gained after `github-slugger` 2.0.0's table are
 * outside the first law: that table drops them, and GitHub's own rule keeps
 * letters. `childrenToText` has its own promise.
 */
import { differs, oracleProperty, pass } from '@tanstack/oracles';
import fc from 'fast-check';
import { Slugger, slugify } from './slug';

const DECISION = 'Decision by Ryan Kelly (GitHub rtkelly13), 2026-12-28: anchors match github-slugger.';

// ── The heading's slug ──────────────────────────────────────────────────────

/** What GitHub keeps of a heading. Half of a surrogate pair is no character, and is left alone. */
const KEPT = /^[\p{Alphabetic}\p{Mark}\p{Decimal_Number}\p{Connector_Punctuation}\p{Surrogate}-]$/u;

/** The first law, read left to right: a space is a hyphen, a kept character is itself, the rest is nothing. */
function slugOf(heading: string): string {
  let slug = '';
  for (const character of heading.toLowerCase()) {
    if (character === ' ') slug += '-';
    else if (KEPT.test(character)) slug += character;
  }
  return slug;
}

/** Every character of the scripts below U+0870, which `github-slugger`'s table covers completely. */
const COVERED = Array.from({ length: 0x870 }, (_, code) => String.fromCodePoint(code));

/** Every character JavaScript calls whitespace but the plain space: `github-slugger` drops them all. */
const OTHER_WHITESPACE = [
  '\t', '\n', '\v', '\f', '\r', '\u00a0', '\u1680', '\u3000', '\ufeff',
  ...Array.from({ length: 0x200b - 0x2000 }, (_, at) => String.fromCodePoint(0x2000 + at)),
  '\u2028', '\u2029', '\u202f', '\u205f',
];

/** Past U+086F, one or more of each kind the law tells apart. */
const BEYOND = [
  // Letters, marks and digits: kept.
  '日', 'の', '한', 'ह', 'ि', '९', 'ẞ', 'Ⅷ', 'ⓐ', '𝒜', '\ufe0f', '‿', 'ⸯ',
  // Punctuation, symbols, other numbers and joiners: dropped.
  '—', '…', '’', '「', '€', '→', '™', '①', '⁴', '⚠', '🚀', '✅', '\u200b', '\u200d', ...OTHER_WHITESPACE,
  // Halves of a pair, which meet as one character when they are neighbours.
  '\ud83d', '\ude80',
];

const character = fc.oneof(
  { weight: 3, arbitrary: fc.constantFrom('a', 'B', '7', ' ', '-', '_') },
  { weight: 3, arbitrary: fc.constantFrom(...COVERED) },
  { weight: 3, arbitrary: fc.constantFrom(...BEYOND) },
);

oracleProperty({
  id: 'slug-same-characters',
  owns: ['src/lib/slug.ts#slugify', 'src/lib/slug.ts#STRIP'],
  law: {
    statement:
      'For every heading, slugify lowercases it, keeps letters, marks, decimal digits, connectors and "-", turns each plain space into "-", at the ends too, and drops every other character, other whitespace included.',
    authority: `src/lib/slug.ts, opening comment: "kept deliberately compatible with github-slugger". ${DECISION}`,
    limits: 'Letters newer than the table in github-slugger 2.0.0.',
  },
  histories: {
    arbitrary: fc.array(character, { maxLength: 30 }),
    states: ['drops a symbol or emoji', 'keeps a letter outside ASCII', 'keeps a connector', 'drops all of it', 'a space beside a dropped character', 'all other whitespace', 'a space at each end'],
    runs: 300,
    fixedSeeds: [1],
    // Each puts one kind of character into a generated heading, between letters so that nothing joins it.
    constructed: [
      { name: 'an emoji first', enters: ['drops a symbol or emoji', 'a space beside a dropped character'], build: (base) => ['🚀', ' ', 'a', ...base.slice(0, 5)] },
      { name: 'an arrow between words', enters: ['drops a symbol or emoji', 'a space beside a dropped character'], build: (base) => [...base.slice(0, 2), 'a', ' ', '→', ' ', 'B'] },
      { name: 'a letter outside ASCII', enters: ['keeps a letter outside ASCII'], build: (base) => [...base.slice(0, 5), 'a', '日', 'B'] },
      { name: 'a rare connector', enters: ['keeps a connector'], build: (base) => [...base.slice(0, 5), 'a', '‿', 'B'] },
      { name: 'a space at each end', enters: ['a space at each end'], build: (base) => [' ', ...base.slice(0, 5), 'a', ' '] },
      { name: 'all other whitespace', enters: ['all other whitespace'], build: () => ['a', ...OTHER_WHITESPACE, 'B'] },
      { name: 'only punctuation', enters: ['drops all of it'], build: () => ['!', '€', '—'] },
    ],
    fixed: [
      { name: 'What’s New?', history: ['W', 'h', 'a', 't', '’', 's'] },
      { name: 'an emoji with a variation selector', history: ['⚠', '\ufe0f', ' ', 'a'] },
      { name: 'a number that is not a digit', history: ['a', '²'] },
      { name: 'the text beside an image', history: [' ', 'a'] },
      { name: 'a heading over two lines', history: ['a', '\n', 'B'] },
      { name: 'an empty heading', history: [] },
    ],
  },
  resolve: (characters) => characters.join(''),
  model: slugOf,
  reached: function* (heading, _trace, expected) {
    if (/[\p{So}\p{Sc}\p{Sm}]/u.test(heading.replace(/\p{Alphabetic}/gu, ''))) yield 'drops a symbol or emoji';
    if (/[^\0-\x7f]/.test(expected) && /[\p{L}]/u.test(expected.replace(/[\0-\x7f]/g, ''))) yield 'keeps a letter outside ASCII';
    if (/\p{Pc}/u.test(expected)) yield 'keeps a connector';
    if (OTHER_WHITESPACE.every((space) => heading.includes(space))) yield 'all other whitespace';
    if (/^ .* $/su.test(heading)) yield 'a space at each end';
    if (heading !== '' && expected === '') yield 'drops all of it';
    if (/ [^\p{Alphabetic}\p{M}\p{Nd}\p{Pc}\p{Cs}\- ]|[^\p{Alphabetic}\p{M}\p{Nd}\p{Pc}\p{Cs}\- ] /u.test(heading)) yield 'a space beside a dropped character';
  },
  driver: (heading, observe) => observe('slug', slugify(heading)),
  check: (_heading, observations, expected) => differs('slug', 'same characters', observations.find((o) => o.checkpoint === 'slug')?.value, expected) ?? pass,
  calibrations: [
    {
      name: 'an emoji left in the anchor',
      law: 'same characters',
      history: { constructed: 'an emoji first' },
      corrupt: (trace) => trace.map((o) => (o.checkpoint === 'slug' ? { ...o, value: `🚀${String(o.value)}` } : o)),
    },
    {
      name: 'the ends trimmed',
      law: 'same characters',
      history: { constructed: 'a space at each end' },
      corrupt: (trace) => trace.map((o) => (o.checkpoint === 'slug' ? { ...o, value: String(o.value).replace(/^-|-$/g, '') } : o)),
    },
    {
      name: 'two hyphens collapsed into one',
      law: 'same characters',
      history: { constructed: 'an arrow between words' },
      corrupt: (trace) => trace.map((o) => (o.checkpoint === 'slug' ? { ...o, value: String(o.value).replace(/--/g, '-') } : o)),
    },
  ],
});

// ── The document's anchors ──────────────────────────────────────────────────

/** A stem and the numbers written after it: `Example 1 1`. Stems include names a plain object already has, and one with no slug. */
interface Heading {
  stem: 'Example' | 'Set-up' | '__proto__' | 'constructor' | '?';
  numbers: number[];
}

const heading: fc.Arbitrary<Heading> = fc.record({
  stem: fc.constantFrom('Example' as const, 'Set-up' as const, '__proto__' as const, 'constructor' as const, '?' as const),
  numbers: fc.array(fc.integer({ min: 1, max: 3 }), { maxLength: 2 }),
});
const documentOf = fc.array(heading, { maxLength: 8 });
const textOf = ({ stem, numbers }: Heading) => [stem, ...numbers].join(' ');
const example = (...numbers: number[]): Heading => ({ stem: 'Example', numbers });

/** The second law: of the slug and its numbered forms, the first that no earlier heading was given. */
function anchorsOf(headings: readonly string[]): string[] {
  const taken: string[] = [];
  for (const text of headings) {
    const slug = slugOf(text);
    // One more form than there are taken anchors, so one of them is always free.
    const forms = [slug, ...taken.map((_, index) => `${slug}-${index + 1}`)];
    taken.push(forms.find((form) => !taken.includes(form))!);
  }
  return taken;
}

oracleProperty({
  id: 'slug-own-anchor',
  owns: ['src/lib/slug.ts#Slugger.slug'],
  law: {
    statement:
      'For every document, each heading gets its slug if no earlier heading was given that anchor, and otherwise the first of slug-1, slug-2, … that no earlier heading was given.',
    authority: `src/lib/slug.ts, Slugger: "appends -1, -2, … to repeated headings, matching github-slugger". ${DECISION}`,
    limits: 'Which characters a slug keeps is the law before this one; these headings are ASCII.',
  },
  histories: {
    arbitrary: documentOf,
    states: ['a repeated heading', 'an added number meets a written one', 'a number is skipped'],
    runs: 200,
    fixedSeeds: [1],
    constructed: [
      { name: 'the added number comes first', enters: ['a repeated heading', 'an added number meets a written one'], build: (base) => [example(), example(), example(1), ...base.slice(0, 5)] },
      { name: 'the written number comes first', enters: ['an added number meets a written one', 'a number is skipped'], build: (base) => [example(1), example(), example(), ...base.slice(0, 5)] },
      { name: 'the same heading four times', enters: ['a repeated heading'], build: () => [example(), example(), example(), example()] },
    ],
    fixed: [
      { name: 'headings with no slug', history: [{ stem: '?', numbers: [] }, { stem: '?', numbers: [] }] },
      { name: 'an empty document', history: [] },
    ],
  },
  resolve: (headings) => headings.map(textOf),
  model: anchorsOf,
  reached: function* (headings, _trace, expected) {
    const slugs = headings.map(slugOf);
    if (new Set(slugs).size < slugs.length) yield 'a repeated heading';
    if (slugs.some((slug, at) => expected.some((anchor, other) => anchor === slug && slugs[other] !== slug && other < at))
      || slugs.some((slug, at) => expected[at] !== slug && slugs.slice(0, at).includes(`${slug}-1`))) yield 'an added number meets a written one';
    if (slugs.some((slug, at) => expected[at] !== slug && slugs.slice(0, at).includes(`${slug}-1`) && expected[at] !== `${slug}-1`)) yield 'a number is skipped';
  },
  driver: (headings, observe) => {
    const slugger = new Slugger();
    for (const text of headings) observe('anchor', slugger.slug(text));
  },
  check: (_headings, observations, expected) =>
    differs('anchor', 'own anchor', observations.filter((o) => o.checkpoint === 'anchor').map((o) => o.value), expected) ?? pass,
  calibrations: [
    {
      name: 'the third heading given the second one’s anchor',
      law: 'own anchor',
      history: { constructed: 'the added number comes first' },
      corrupt: (trace) => {
        const anchors = trace.filter((o) => o.checkpoint === 'anchor');
        return trace.map((o) => (o === anchors[2] ? { ...o, value: anchors[1]!.value } : o));
      },
    },
  ],
});

// ── Starting again ──────────────────────────────────────────────────────────

oracleProperty({
  id: 'slug-fresh-start',
  owns: ['src/lib/slug.ts#Slugger.reset'],
  law: {
    statement: 'For every pair of documents, a Slugger that slugged the first and was reset gives the second the anchors a new Slugger gives it.',
    authority: `src/lib/slug.test.ts: "starts over after reset". ${DECISION}`,
    limits: 'It relates two runs, so it does not say which anchors are right; the law before this one does.',
  },
  histories: {
    arbitrary: fc.record({ first: documentOf, second: documentOf }),
    states: ['the documents share a heading'],
    runs: 100,
    fixedSeeds: [1],
    constructed: [
      { name: 'one heading in both', enters: ['the documents share a heading'], build: ({ first, second }) => ({ first: [example(), ...first.slice(0, 7)], second: [example(), ...second.slice(0, 7)] }) },
    ],
  },
  resolve: ({ first, second }) => ({ first: first.map(textOf), second: second.map(textOf) }),
  /** One anchor is owed for each heading of the second document. */
  model: ({ second }) => second.length,
  reached: function* ({ first, second }) {
    if (second.some((text) => first.includes(text))) yield 'the documents share a heading';
  },
  driver: ({ first, second }, observe) => {
    const reused = new Slugger();
    for (const text of first) reused.slug(text);
    reused.reset();
    observe('after reset', second.map((text) => reused.slug(text)));
    const fresh = new Slugger();
    observe('new', second.map((text) => fresh.slug(text)));
  },
  check: (_plan, observations, owed) => {
    const at = (checkpoint: string) => observations.find((o) => o.checkpoint === checkpoint)?.value;
    const fresh = at('new');
    return differs('new', 'fresh start', Array.isArray(fresh) ? fresh.length : fresh, owed) ?? differs('after reset', 'fresh start', at('after reset'), fresh) ?? pass;
  },
  calibrations: [
    {
      name: 'a count carried over from the first document',
      law: 'fresh start',
      history: { constructed: 'one heading in both' },
      corrupt: (trace) => trace.map((o) => (o.checkpoint === 'after reset' ? { ...o, value: ['example-1', ...(o.value as string[]).slice(1)] } : o)),
    },
  ],
});

// ── Any string ──────────────────────────────────────────────────────────────

oracleProperty({
  id: 'slug-never-throws',
  owns: ['src/lib/slug.ts#slugify', 'src/lib/slug.ts#Slugger.slug'],
  law: {
    statement: 'For every string, slugify and Slugger.slug return a string.',
    authority: `src/lib/slug.ts: both take a string and are declared to return one. ${DECISION}`,
    limits: 'Which string they return is the business of the laws above, inside their limits.',
  },
  histories: {
    // Code units rather than characters, so halves of pairs, controls and all whitespace are in it.
    arbitrary: fc.array(fc.integer({ min: 0, max: 0xffff }), { maxLength: 12 }),
    states: ['half a surrogate pair', 'only whitespace'],
    runs: 100,
    fixedSeeds: [1],
    constructed: [
      { name: 'half a pair', enters: ['half a surrogate pair'], build: (base) => [0xd83d, 0x61, ...base.slice(0, 10)] },
      { name: 'whitespace alone', enters: ['only whitespace'], build: () => [0x20, 0x0a, 0xa0] },
    ],
  },
  resolve: (units) => String.fromCharCode(...units),
  model: () => ['string', 'string'],
  reached: function* (text) {
    if (/\p{Cs}/u.test(text)) yield 'half a surrogate pair';
    if (text !== '' && text.trim() === '') yield 'only whitespace';
  },
  driver: (text, observe) => {
    for (const call of [() => slugify(text), () => new Slugger().slug(text)]) {
      try {
        observe('returned', typeof call());
      } catch (error) {
        observe('returned', `threw ${String(error)}`);
      }
    }
  },
  check: (_text, observations, expected) => differs('returned', 'never throws', observations.filter((o) => o.checkpoint === 'returned').map((o) => o.value), expected) ?? pass,
  calibrations: [
    {
      name: 'a throw on half a pair',
      law: 'never throws',
      history: { constructed: 'half a pair' },
      corrupt: (trace) => trace.map((o, at) => (at === 0 ? { ...o, value: 'threw URIError' } : o)),
    },
  ],
});
