import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LEVELS, contrastRatio } from '@rtkelly-labs/design-system';
import { asRatio, asSeen, closeness, matches, reads } from '../src/apps/colours/match.ts';

test('a token is found from its own colour, whichever job it is for', () => {
  for (const level of ['slate', 'sketch'] as const) {
    const { surface, text, border, accent, intent } = LEVELS[level];
    for (const [job, colors] of [['Ground', { base: surface.base, raised: surface.raised, sunken: surface.sunken }], ['Text', text], ['Edge', border], ['Accent', accent], ['Meaning', intent]] as const) {
      for (const color of Object.values(colors)) {
        const found = matches(color, level).find((one) => one.job === job)!;
        assert.equal(found.value, color);
        assert.equal(closeness(found.distance), 'The same');
      }
    }
  }
});

test('what is not a colour matches nothing, and contrast is judged by WCAG', () => {
  assert.deepEqual(matches('#1f', 'sketch'), []);
  assert.deepEqual([4.5, 4.49, 3, 2.9].map(reads), ['Any text', 'Large text only', 'Large text only', 'Not as text']);
});

test('a colour that can be seen through is judged as it is seen', () => {
  const { base } = LEVELS.sketch.surface;
  assert.equal(contrastRatio(asSeen('rgba(0, 0, 0, 0)')!, base), 1);
  assert.equal(asSeen('rgba(0, 0, 0, 0.5)'), '#00000080');
  assert.deepEqual(['#1F6FEB', 'rgb(300, 0, 0)', 'rgba(0, 0, 0, 1)', '#1f'].map(asSeen), ['#1f6feb', '#ff0000', '#000000', null]);
});

test('a ratio never looks better than its verdict', () => {
  assert.deepEqual([4.4958, 2.999, 4.5, 21, 1].map(asRatio), ['4.4:1', '2.9:1', '4.5:1', '21.0:1', '1.0:1']);
});
