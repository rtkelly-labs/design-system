import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { BoxPlot } from '../components/BoxPlot';
import { RankChart } from '../components/RankChart';
import { ScatterChart } from '../components/ScatterChart';
import { directionOf, isolate, Isolated } from './readout';

afterEach(cleanup);

describe('a sentence with a name in it', () => {
  it('runs the way its own words do', () => {
    expect(directionOf('None moved up.')).toBe('ltr');
    expect(directionOf('2,490 طلبات')).toBe('rtl');
    expect(directionOf('אין נתונים')).toBe('rtl');
    expect(directionOf('12 – 14')).toBe('auto');
  });

  it('holds each name apart, and says the same', () => {
    const { container } = render(<p><Isolated text={`${isolate('طلبات 3')}: from ${isolate('a')} to 4`} /></p>);
    expect(container.textContent).toBe('طلبات 3: from a to 4');
    expect([...container.querySelectorAll('bdi')].map((name) => name.textContent)).toEqual(['طلبات 3', 'a']);
  });
});

describe('the line under a chart runs the way the translation does, and not the name it starts with (ADR 0025)', () => {
  const line = (container: HTMLElement) => {
    fireEvent.focus(container.querySelector('[role="grid"], [tabindex="0"]')!);
    const readout = container.querySelector('[data-part="readout"]')!;
    return { dir: readout.getAttribute('dir'), names: [...readout.querySelectorAll('bdi')].map((name) => name.textContent) };
  };
  const box = (name: string, labels?: object) => render(<BoxPlot label="Times" rows={[{ label: name, values: [1, 2, 3, 4, 5, 6, 7, 8, 9] }]} labels={labels} />).container;
  const rank = (name: string, labels?: object) => render(<RankChart label="Places" moments={['1', '2']} rows={[{ name, values: [1, 2] }]} labels={labels} />).container;
  const scatter = (label: string, labels?: object) => render(<ScatterChart xLabel="x" yLabel="y" points={[{ id: 'a', label, x: 1, y: 2 }]} labels={labels} />).container;

  it.each([
    ['BoxPlot', box, { howFew: 'نقطة', row: ({ name }: { name: string }) => `${name}: الوسيط` }],
    ['RankChart', rank, { still: 'لا أحد', point: ({ name }: { name: string }) => `${name}: المركز` }],
    ['ScatterChart', scatter, { empty: () => 'لا نقاط', point: ({ name }: { name: string }) => `${name}: نقطة` }],
  ] as const)('%s', (_, draw, arabic) => {
    expect(line(draw('checkout', arabic))).toEqual({ dir: 'rtl', names: ['checkout'] });
    cleanup();
    expect(line(draw('الدفع')).dir).toBe('ltr');
  });
});
