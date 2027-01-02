import { cleanup, render } from '@testing-library/react';
import * as fc from 'fast-check';
import type { ReactElement } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { aboutWidth } from '../lib/chartText';
import { barsBetween } from '../lib/between';
import { BarChart } from './BarChart';
import { LatencyHeatmap } from './LatencyHeatmap';
import { LatencyHistogram } from './LatencyHistogram';
import { ScatterChart } from './ScatterChart';
import { TimeSeriesChart } from './TimeSeriesChart';

/*
 * Every chart, on data nobody picked: long names, other scripts, thousandths and billions, and too little room. Its
 * labels never touch and never leave it, and it does not get there by leaving them out.
 */

interface Box { text: string; left: number; right: number; top: number; bottom: number }

/** Where each label is, worked out from its attributes, because jsdom lays nothing out. */
function labels(container: HTMLElement): { boxes: Box[]; width: number; height: number } {
  const svg = container.querySelector('svg[viewBox]')!;
  const boxes = [...svg.querySelectorAll('text')].filter((text) => text.textContent).map((text): Box => {
    let x = Number(text.getAttribute('x') ?? 0);
    let y = Number(text.getAttribute('y') ?? 0);
    for (let at: Element | null = text; at && at !== svg; at = at.parentElement) {
      const moved = /translate\(([-\d.e]+)[, ]+([-\d.e]+)/.exec(at.getAttribute('transform') ?? '');
      if (moved) { x += Number(moved[1]); y += Number(moved[2]); }
    }
    const words = text.firstChild!.textContent!;
    const wide = aboutWidth(words);
    const anchor = text.getAttribute('text-anchor');
    const left = anchor === 'middle' ? x - wide / 2 : anchor === 'end' ? x - wide : x;
    const baseline = text.getAttribute('dominant-baseline');
    const bottom = baseline === 'central' || baseline === 'middle' ? y + 5 : baseline === 'hanging' ? y + 10 : y;
    return { text: words, left, right: left + wide, top: bottom - 10, bottom };
  });
  const [, , width, height] = svg.getAttribute('viewBox')!.split(' ').map(Number);
  return { boxes, width: width!, height: height! };
}

function clash(container: HTMLElement): string[] {
  const { boxes, width, height } = labels(container);
  const over = boxes.filter((box) => box.left < -1 || box.right > width + 1 || box.top < -1 || box.bottom > height + 1).map((box) => `${box.text} leaves the chart`);
  const touch = boxes.flatMap((a, i) => boxes.slice(i + 1).filter((b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1).map((b) => `${a.text} on ${b.text}`));
  return [...over, ...touch];
}

const NOW = Date.UTC(2026, 9, 18, 12);
const word = fc.constantFrom('web', 'api', 'checkout', 'billing', 'notifications', 'Q4', 'München', 'Northern Ireland', 'internationalisation', 'src/lib/money.ts', '東京');
const name = fc.tuple(word, fc.constantFrom('-', ' ', '/', '_'), word).map((parts) => parts.join(''));
const amount = fc.tuple(fc.integer({ min: 0, max: 999 }), fc.integer({ min: -5, max: 7 })).map(([digits, power]) => Number((digits * 10 ** power).toPrecision(3)));
/** Values of one size, as a real file's are. */
const values = (most: number) => fc.tuple(fc.constantFrom(0.004, 0.8, 12, 950, 48_000, 3.4e6, 8e9), fc.array(fc.integer({ min: 0, max: 1000 }), { minLength: 1, maxLength: most })).map(([size, parts]) => parts.map((part) => Number(((part / 1000) * size).toPrecision(3))));
/** An axis may be written by whoever uses the chart, and at any length. */
const unit = fc.constantFrom(undefined, (value: number) => `${value} requests`);
const height = fc.constantFrom(120, 160, 200, 260, 340);
const width = fc.constantFrom(240, 320, 420, 560, 800);

/** Draws one, and says what is wrong with its labels and what `count` finds in it. */
function look<Found>(wide: number, chart: ReactElement, count: (container: HTMLElement) => Found) {
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({ width: wide } as DOMRect);
  const { container } = render(chart);
  const found = { wrong: clash(container), count: count(container) };
  cleanup();
  vi.restoreAllMocks();
  return found;
}
const texts = (part: string) => (container: HTMLElement) => container.querySelectorAll(`[data-part="${part}"] text`).length;

describe('the labels of a chart', { timeout: 20_000 }, () => {
  it('are clear of each other on bars, upright and across, up and down', async () => {
    await fc.assert(fc.property(values(24), fc.array(name, { minLength: 24, maxLength: 24 }), fc.constantFrom('vertical' as const, 'horizontal' as const), fc.constantFrom(1, -1, 0), width, height, (given, names, orientation, sign, wide, tall) => {
      const data = given.map((value, i) => ({ label: `${names[i]} ${i}`, value: value * (sign || (i % 2 ? 1 : -1)) }));
      const { wrong, count } = look(wide, <BarChart responsive data={data} orientation={orientation} height={tall} />, (container) => container.querySelectorAll('text').length);
      expect(wrong).toEqual([]);
      // Every bar has its name and its value.
      expect(count).toBeGreaterThanOrEqual(data.length * 2);
    }), { numRuns: 100 });
  });

  it('are clear of each other on bars that move along a given axis, which never turn on the way', async () => {
    const shape = fc.record({ names: fc.uniqueArray(name, { minLength: 1, maxLength: 9 }), most: fc.constantFrom(1, 4, 10, 100, 4000, 9999, 48_000, 3_000_000, 2_500_000_000), low: fc.constantFrom(0, 0, -0.5) });
    const part = fc.integer({ min: 0, max: 1000 }).map((of) => of / 1000);
    const share = fc.double({ min: 0, max: 1, noNaN: true });
    await fc.assert(fc.property(shape, fc.array(part, { minLength: 9, maxLength: 9 }), fc.array(share, { minLength: 5, maxLength: 5 }), width, height, ({ names, most, low }, parts, moments, wide, tall) => {
      const to = names.map((label, i) => ({ label, value: most * (low + (1 - low) * parts[i]!) }));
      const ways = [0, ...moments, 1].map((moment) => {
        const { wrong, count } = look(wide, <BarChart responsive data={barsBetween([], to, moment)} valueDomain={[low * most, most]} height={tall} />, (container) => container.querySelector('text[text-anchor="end"][x="-10"]') !== null);
        expect(wrong).toEqual([]);
        return count;
      });
      expect(new Set(ways).size).toBe(1);
    }), { numRuns: 100 });
  });

  it('are clear of each other on a given axis when every value rounds to one digit more', () => {
    for (let wide = 200; wide <= 420; wide += 1) {
      const data = ['A', 'B', 'C', 'D'].map((label) => ({ label, value: 999_999 }));
      expect(look(wide, <BarChart responsive data={data} valueDomain={[0, 1_000_000]} height={260} />, () => null).wrong).toEqual([]);
    }
  });

  it('are clear of each other, and inside, whatever margin a bar chart is given', async () => {
    const side = fc.integer({ min: 0, max: 60 });
    const bars = fc.tuple(values(24), fc.array(name, { minLength: 24, maxLength: 24 })).map(([given, names]) => given.map((value, i) => ({ label: `${names[i]} ${i}`, value })));
    await fc.assert(fc.property(bars, fc.tuple(side, side), fc.constantFrom('vertical' as const, 'horizontal' as const), width, height, (data, [left, right], orientation, wide, tall) => {
      const { wrong, count } = look(wide, <BarChart responsive data={data} orientation={orientation} height={tall} margin={{ top: 28, right, bottom: 44, left }} />, (container) => container.querySelectorAll('text').length);
      expect(wrong).toEqual([]);
      expect(count).toBeGreaterThanOrEqual(data.length * 2);
    }), { numRuns: 100 });
  });

  it('are clear of each other on bars with several series, in piles or not, with a target', async () => {
    const shape = fc.record({ names: fc.uniqueArray(name, { minLength: 1, maxLength: 5 }), series: fc.uniqueArray(name, { minLength: 2, maxLength: 6 }), stacked: fc.boolean(), aim: fc.option(fc.integer({ min: 1, max: 150 }), { nil: undefined }) });
    await fc.assert(fc.property(values(30), shape, fc.constantFrom(1, -1, 0), width, height, (given, { names, series, stacked, aim }, sign, wide, tall) => {
      const data = names.flatMap((label, row) => series.map((one, i) => ({ label, series: one, value: given[(row * series.length + i) % given.length]! * (sign || (i % 2 ? 1 : -1)) })));
      const target = aim === undefined ? undefined : { label: 'Target', value: (aim / 100) * (Math.max(...given) || 1) };
      const { wrong, count } = look(wide, <BarChart responsive data={data} stacked={stacked} target={target} height={tall} />, (container) => [texts('key')(container), container.querySelectorAll('[data-part="value"]').length]);
      expect(wrong).toEqual([]);
      expect(count[0]).toBe(series.length + (target ? 1 : 0));
      // A pile that goes both ways has both its totals or neither: one of them alone would read as all of it.
      const both = names.filter((label) => [1, -1].every((way) => data.some((d) => d.label === label && d.value * way > 0))).length;
      if (stacked) expect([names.length + both, names.length - both]).toContain(count[1]);
      else expect(count[1]).toBe(data.length);
    }), { numRuns: 100 });
  });

  it('are clear of each other over time, with limits and notes', async () => {
    const note = fc.record({ time: fc.integer({ min: NOW - 29 * 60_000, max: NOW }), label: fc.constantFrom('Deploy 4.2', 'Rollback', 'Flag on', 'Database failover') });
    const limit = fc.record({ at: fc.integer({ min: 1, max: 99 }), label: fc.constantFrom('Page', 'Warn', 'Budget exceeded'), intent: fc.constantFrom('danger' as const, 'warning' as const) });
    let asked = 0;
    let shown = 0;
    await fc.assert(fc.property(values(30), fc.array(note, { maxLength: 4 }), fc.array(limit, { maxLength: 3 }), fc.constantFrom('compact' as const, 'comfortable' as const), unit, width, height, (given, notes, limits, density, written, wide, tall) => {
      const most = Math.max(...given) || 1;
      const chart = (
        <TimeSeriesChart title="t" showTitle={false} legend="none" density={density} height={tall} unit="ms" formatValue={written} series={[{ id: 'a', label: 'a', points: given.map((value, i) => [NOW - (29 - i) * 60_000, value] as const) }]}
          annotations={notes.map((one, i) => ({ ...one, label: `${one.label} ${i}` }))} thresholds={limits.map((one, i) => ({ label: `${one.label} ${i}`, intent: one.intent, value: (one.at / 100) * most }))} />
      );
      const { wrong, count } = look(wide, chart, texts('threshold'));
      expect(wrong).toEqual([]);
      asked += limits.length;
      shown += count;
    }), { numRuns: 100 });
    expect(shown / asked).toBeGreaterThan(0.7);
  });

  it('are clear of each other on a histogram', async () => {
    await fc.assert(fc.property(fc.array(fc.integer({ min: 1, max: 9000 }), { minLength: 3, maxLength: 60 }), fc.option(fc.integer({ min: 1, max: 9000 })), width, fc.option(height), (samples, slo, wide, tall) => {
      expect(look(wide, <LatencyHistogram samples={samples} slo={slo === null ? undefined : { value: slo }} height={tall ?? undefined} />, () => 0).wrong).toEqual([]);
    }), { numRuns: 100 });
  });

  it('are clear of each other on points, and most of the names asked for are there', async () => {
    let asked = 0;
    let shown = 0;
    await fc.assert(fc.property(fc.array(fc.tuple(name, amount, fc.integer({ min: 0, max: 80 })), { minLength: 2, maxLength: 30 }), fc.integer({ min: 1, max: 5 }), unit, fc.integer({ min: 240, max: 800 }), height, (given, count, written, wide, tall) => {
      const points = given.map(([label, x, y], i) => ({ id: `${label} ${i}`, x, y }));
      const named = points.slice(0, count).map((point) => point.id);
      const found = look(wide, <ScatterChart xLabel="Lines" yLabel="Commits" points={points} named={named} formatX={written} height={tall} />, texts('names'));
      expect(found.wrong).toEqual([]);
      asked += named.length;
      shown += found.count;
    }), { numRuns: 100 });
    expect(shown / asked).toBeGreaterThan(0.6);
  });

  it('stay on points whose axis ends on a longer number once there is room for the last', () => {
    expect(look(432, <ScatterChart xLabel="Lines" yLabel="Commits" points={[{ id: 'a', x: 8, y: 1 }]} formatX={(value) => `${value} requests`} />, () => 0).wrong).toEqual([]);
  });

  it('are clear of each other on a heatmap, where two percentiles end together', async () => {
    await fc.assert(fc.property(fc.array(fc.integer({ min: 1, max: 9000 }), { minLength: 2, maxLength: 60 }), fc.subarray([50, 75, 90, 95, 99, 99.9], { minLength: 1 }), width, fc.constantFrom(100, 160, 260), (samples, asked, wide, tall) => {
      const points = samples.map((value, i) => ({ time: NOW - i * 60_000, value }));
      const percentiles = (container: HTMLElement) => [...container.querySelectorAll('[data-part="percentile-overlay"] text')].map((text) => Number(text.getAttribute('y'))).sort((a, b) => a - b);
      const { wrong, count: at } = look(wide, <LatencyHeatmap points={points} percentileOverlay={asked} height={tall} />, percentiles);
      expect(wrong).toEqual([]);
      expect(at.length).toBeGreaterThanOrEqual(Math.min(asked.length, 4));
      at.slice(1).forEach((y, i) => expect(y - at[i]!).toBeGreaterThan(14.9));
    }), { numRuns: 30 });
  });
});
