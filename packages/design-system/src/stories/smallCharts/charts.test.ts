import { createElement } from 'react';
import type { ComponentProps } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Distribution } from './Distribution';
import { ShareBar } from './ShareBar';
import { Strips } from './Strips';

const drawn = (props: Partial<ComponentProps<typeof Distribution>>) => renderToStaticMarkup(createElement(Distribution, { label: 'Duration', noun: 'runs', values: [1, 2, 3], ...props }));

describe('a distribution', () => {
  it.each(['bars', 'cumulative'] as const)('%s: still draws when the other set is empty', (view) => {
    const html = drawn({ view, against: { label: 'Other', values: [] } });
    expect(html).not.toContain('NaN');
    expect(html).toContain('33%');
  });
  it('says how many a log scale leaves out', () => {
    expect(drawn({ values: [-1, 0, 1, 10], scale: 'log' })).toContain('2 runs at or below zero are left out');
    expect(drawn({ values: [1, 10], scale: 'log' })).not.toContain('left out');
  });
});

it('keeps every part in its place when the rows line up on one', () => {
  const parts = [9, 8, 7, 1, 6, 5, 4].map((value, i) => ({ key: `p${i}`, label: `p${i}`, value }));
  const bar = (centre?: string) => renderToStaticMarkup(createElement(ShareBar, { label: 'Survey', rows: [{ key: 'a', parts }], centre }));
  expect(bar('p3')).toContain('p3 3%');
  expect(bar('p3')).not.toContain('Other');
  expect(bar()).toContain('Other');
});

it('gives a stretch its two ends, once, whatever else the rows do', () => {
  const bins = [0, 1, 2, 3].map((i) => ({ x0: i / 4, x1: (i + 1) / 4, name: String(i) }));
  const row = (key: string) => ({ key, kind: 'bars' as const, values: [1, 2, 3, 4] });
  const mover = { value: 1, max: 4, onMove: () => {}, valueAt: () => 1, extent: () => [0, 0.25] as const, text: String };
  for (const [rows, move] of [[1, true], [2, true], [1, false], [2, false]] as const) {
    const html = renderToStaticMarkup(createElement(Strips, { label: 'Runs', bins, strips: ['a', 'b'].slice(0, rows).map(row), mover: move ? mover : undefined, stretch: { from: 1, to: 2 }, onStretch: () => {} }));
    expect(html.match(/the stretch"/g)).toHaveLength(2);
  }
});
