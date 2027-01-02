import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BoxPlot } from '../components/BoxPlot';
import { RankChart } from '../components/RankChart';
import { ScatterChart } from '../components/ScatterChart';
import { Isolated } from './readout';

afterEach(cleanup);

/** The names held apart, and what is left: the words `dir="auto"` reads, because it passes over a `<bdi>`. */
const parts = (line: Element) => {
  const words = line.cloneNode(true) as Element;
  const names = [...words.querySelectorAll('bdi')].map((name) => { name.remove(); return name.textContent; });
  return { names, words: words.textContent };
};

describe('a sentence with names in it', () => {
  const draw = (text: string, names: string[]) => parts(render(<p><Isolated text={text} names={names} /></p>).container);

  it.each([
    ['checkout, Mar: place 1', ['checkout', 'Mar'], ', : place 1'],
    ['place 1, in Mar: checkout', ['checkout', 'Mar'], 'place 1, in : '],
    ['Up the most: p', ['p'], 'Up the most: '],
    ['pの中央値', ['p'], 'の中央値'],
    ['a (b) [c].*', ['(b) [c].*'], 'a '],
    ['3 points', ['', 'gone'], '3 points'],
  ])('%s', (text, names, words) => {
    const found = draw(text, names);
    expect(found.words).toBe(words);
    expect(found.names.sort()).toEqual(names.filter((name) => name && text.includes(name)).sort());
    expect(document.body.textContent).toBe(text);
  });
});

describe('the line under a chart runs the way the translation does, and not the name it starts with (ADR 0025)', () => {
  const box = (labels: object) => <BoxPlot label="Times" rows={[{ label: 'checkout', values: [1, 2, 3, 4, 5, 6, 7, 8, 9] }]} labels={labels} />;
  const rank = (labels: object) => <RankChart label="Places" moments={['Jan', 'Mar']} rows={[{ name: 'checkout', values: [1, 2] }]} labels={labels} />;
  const scatter = (labels: object) => <ScatterChart xLabel="x" yLabel="y" points={[{ id: 'a', label: 'checkout', x: 1, y: 2 }]} labels={labels} />;

  it.each([
    ['BoxPlot', box, 'row', ['checkout']],
    ['RankChart', rank, 'point', ['checkout', 'Mar']],
    ['ScatterChart', scatter, 'point', ['checkout']],
  ] as const)('%s', (_, draw, message, names) => {
    // It is given the name as the caller wrote it, and may put another in its place.
    const say = vi.fn((name: string, moment?: unknown) => `${name}${typeof moment === 'string' && names.length > 1 ? `, ${moment}` : ''}: نقطة`);
    const { container } = render(draw({ [message]: say }));
    fireEvent.focus(container.querySelector('[role="grid"], [tabindex="0"]')!);
    const line = container.querySelector('[data-part="readout"]')!;
    expect(line.getAttribute('dir')).toBe('auto');
    expect(parts(line).names).toEqual(names);
    expect(/\p{L}/u.exec(parts(line).words)?.[0]).toBe('ن');
    expect(new Set(say.mock.calls.map(([name]) => name))).toEqual(new Set(['checkout']));
  });
});
