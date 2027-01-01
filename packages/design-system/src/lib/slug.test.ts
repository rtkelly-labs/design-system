import * as fc from 'fast-check';
import GithubSlugger, { slug } from 'github-slugger';
import { createElement } from 'react';
import { describe, expect, it } from 'vitest';
import { childrenToText, Slugger, slugify } from './slug';

describe('slugify', () => {
  it('lowercases and hyphenates', () => {
    expect(slugify('Getting Started')).toBe('getting-started');
  });

  it('keeps a hyphen for each space at the ends', () => {
    // As github-slugger does, so the text beside an image, " Acme", lands on
    // the id rehype-slug gave it.
    expect(slugify('  Spaced Out  ')).toBe('--spaced-out--');
  });

  it('strips punctuation rather than replacing it', () => {
    // github-slugger removes these outright, so "what's" becomes "whats" —
    // not "what-s". Anchors built here have to land on the same ids
    // rehype-slug generated at build time.
    expect(slugify("What's New?")).toBe('whats-new');
    expect(slugify('foo.bar')).toBe('foobar');
    expect(slugify('a (b) [c] {d}')).toBe('a-b-c-d');
  });

  it('strips smart quotes and dashes', () => {
    expect(slugify('“Quoted” — Dashed – ‘Here’')).toBe('quoted--dashed--here');
  });

  it('collapses no characters: repeated spaces become repeated hyphens', () => {
    // Faithful to github-slugger, which maps each space to one hyphen rather
    // than collapsing runs.
    expect(slugify('a  b')).toBe('a--b');
  });

  it('preserves accented latin and CJK', () => {
    expect(slugify('Café Über')).toBe('café-über');
    expect(slugify('日本語 見出し')).toBe('日本語-見出し');
  });

  it('keeps digits and hyphens', () => {
    expect(slugify('Section 2 - Part 3')).toBe('section-2---part-3');
  });

  it('returns an empty string for punctuation-only input', () => {
    expect(slugify('!!!')).toBe('');
    expect(slugify('')).toBe('');
  });

  it('strips tabs and newlines, as github-slugger does', () => {
    expect(slugify('a\tb\nc')).toBe('abc');
  });
});

describe('Slugger', () => {
  it('returns the bare slug the first time', () => {
    expect(new Slugger().slug('Overview')).toBe('overview');
  });

  it('suffixes repeats with an incrementing counter', () => {
    const slugger = new Slugger();

    expect(slugger.slug('Overview')).toBe('overview');
    expect(slugger.slug('Overview')).toBe('overview-1');
    expect(slugger.slug('Overview')).toBe('overview-2');
  });

  it('counts headings that differ only by punctuation as the same slug', () => {
    const slugger = new Slugger();

    expect(slugger.slug('Set-up')).toBe('set-up');
    expect(slugger.slug('Set up')).toBe('set-up-1');
  });

  it('tracks each distinct heading independently', () => {
    const slugger = new Slugger();

    expect(slugger.slug('A')).toBe('a');
    expect(slugger.slug('B')).toBe('b');
    expect(slugger.slug('A')).toBe('a-1');
    expect(slugger.slug('B')).toBe('b-1');
  });

  it('never emits a duplicate across a realistic document', () => {
    const slugger = new Slugger();
    const headings = ['Intro', 'Usage', 'Intro', 'API', 'Usage', 'Intro'];
    const slugs = headings.map((h) => slugger.slug(h));

    expect(new Set(slugs).size).toBe(headings.length);
  });

  it('starts over after reset', () => {
    const slugger = new Slugger();

    slugger.slug('Overview');
    slugger.reset();

    expect(slugger.slug('Overview')).toBe('overview');
  });

  // Sluggers are per-document precisely because sharing one would desynchronise
  // the second page's anchors from its rendered HTML.
  it('does not leak counts between separate instances', () => {
    expect(new Slugger().slug('Overview')).toBe('overview');
    expect(new Slugger().slug('Overview')).toBe('overview');
  });
});

// Against the library itself, which is the promise. Characters come from below U+0870, whose letters
// its table has in full, and from a few beyond: letters Unicode gained since are not in it.
describe('github-slugger', () => {
  const character = fc.oneof(
    fc.constantFrom('a', 'B', ' ', '-', '1'),
    fc.integer({ min: 0, max: 0x86f }).map((code) => String.fromCodePoint(code)),
    fc.constantFrom('日', 'Ⅷ', 'ⓐ', '①', '—', '→', '🚀', '⚠', '\ufe0f', '\u2003', '‿', '\ud83d'),
  );
  const heading = fc.constantFrom('Example', 'Example 1', 'Example 1 1', 'Example 2', '__proto__', '?');

  it('makes the same slug of any heading', async () => {
    await fc.assert(fc.property(fc.string({ unit: character }), (text) => {
      expect(slugify(text)).toBe(slug(text));
    }), { numRuns: 1000 });
  });

  it('gives a document the same anchors, after a reset too', async () => {
    await fc.assert(fc.property(fc.array(heading), fc.array(heading), (before, headings) => {
      const ours = new Slugger();
      for (const text of before) ours.slug(text);
      ours.reset();
      const theirs = new GithubSlugger();
      expect(headings.map((text) => ours.slug(text))).toEqual(headings.map((text) => theirs.slug(text)));
    }), { numRuns: 300 });
  });
});

describe('childrenToText', () => {
  it('passes strings and numbers through', () => {
    expect(childrenToText('hello')).toBe('hello');
    expect(childrenToText(42)).toBe('42');
  });

  it('ignores nullish and boolean nodes', () => {
    expect(childrenToText(null)).toBe('');
    expect(childrenToText(undefined)).toBe('');
    expect(childrenToText(false)).toBe('');
    expect(childrenToText(true)).toBe('');
  });

  it('concatenates arrays without separators', () => {
    expect(childrenToText(['a', 'b', 'c'])).toBe('abc');
  });

  it('flattens nested elements', () => {
    // The docstring case: <h2>The <code>tvs</code> CLI</h2> must slug to
    // "the-tvs-cli", which only works if the element's text is recovered.
    const heading = ['The ', createElement('code', null, 'tvs'), ' CLI'];

    expect(childrenToText(heading)).toBe('The tvs CLI');
    expect(slugify(childrenToText(heading))).toBe('the-tvs-cli');
  });

  it('recurses through deeply nested elements', () => {
    const node = createElement(
      'span',
      null,
      createElement('strong', null, createElement('em', null, 'deep')),
    );

    expect(childrenToText(node)).toBe('deep');
  });

  it('skips boolean short-circuits inside children', () => {
    expect(childrenToText(['a', false, 'b', null, 'c'])).toBe('abc');
  });

  it('returns empty for an element with no children', () => {
    expect(childrenToText(createElement('br'))).toBe('');
  });

  // Documented limitation, asserted so it stays a known one: a component that
  // renders its text internally is invisible here. This is why AnchorHeading
  // also accepts an explicit `id`.
  it('cannot see text rendered inside a component', () => {
    const Opaque = () => createElement('span', null, 'invisible');

    expect(childrenToText(createElement(Opaque))).toBe('');
  });
});
