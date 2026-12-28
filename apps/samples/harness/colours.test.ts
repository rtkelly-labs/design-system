import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LEVELS } from '@rtkelly-labs/design-system';
import { closeness, matches, reads } from '../src/apps/colours/match.ts';

test('a token is found from its own colour, whichever job it is for', () => {
  for (const level of ['midnight', 'sketch'] as const) {
    const { surface, text, border, accent, intent } = LEVELS[level];
    for (const [job, colors] of [['Ground', { base: surface.base, sunken: surface.sunken }], ['Text', text], ['Edge', border], ['Accent', accent], ['Meaning', intent]] as const) {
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
