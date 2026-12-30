import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lineWidth, planStatement } from '../src/apps/front/statement.ts';

const TITLES = ['Design System', 'Oxbow', 'Lake.NET', 'Mermaid Toolkit', 'Parquet Source Generator', 'What changed in 2026?', 'Größe & Façade', 'A', 'One two three four five six seven eight nine ten', '日本語'];

/** How a browser breaks `text` in a box `room` ems wide: as many words to a line as fit. */
function broken(text: string, room: number): string[] {
  const lines: string[] = [];
  for (const word of text.split(' ')) {
    const longer = lines.length ? `${lines.at(-1)} ${word}` : word;
    if (lines.length && lineWidth(longer) / 1000 <= room) lines[lines.length - 1] = longer;
    else lines.push(word);
  }
  return lines;
}

test('a title stays inside its box, whatever it says and whatever shape the box is', () => {
  for (const title of TITLES) {
    const { text, leading, settings } = planStatement(title);
    for (const width of [100, 440, 1254]) {
      for (const tall of [60, 200, 540]) {
        const size = Math.max(...settings.map((s) => Math.min(width / s.width, tall / (s.lines * leading))));
        const lines = broken(text, width / size);
        assert.ok(lines.length * leading * size <= tall + 0.01, `"${title}" is too tall for ${width} by ${tall}`);
        assert.ok(lines.every((line) => (lineWidth(line) / 1000) * size <= width), `"${title}" is too wide for ${width} by ${tall}`);
      }
    }
  }
});

test('more lines are only tried where they make the title narrower', () => {
  assert.deepEqual(planStatement('Oxbow').settings.map((s) => s.lines), [1]);
  assert.deepEqual(planStatement('Design System').settings.map((s) => s.lines), [1, 2]);
  for (const title of TITLES) {
    const widths = planStatement(title).settings.map((s) => s.width);
    assert.deepEqual(widths, [...new Set(widths)].sort((a, b) => b - a));
  }
});

test('an accent makes room above a line, and a tail below it', () => {
  const leading = (title: string) => planStatement(title).leading;
  assert.ok(leading('Quiet') > leading('Loud'));
  assert.ok(leading('Größe') > leading('Quiet'));
  assert.equal(lineWidth('GRÖSSE'), lineWidth('Grosse'));
});

test('a sign stays with the word after it', () => {
  assert.equal(planStatement(' Größe  & Façade ').text, 'Größe &\u00a0Façade');
  assert.equal(planStatement('Design + & Build').text, 'Design +\u00a0&\u00a0Build');
});
