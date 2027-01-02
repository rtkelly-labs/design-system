import * as fc from 'fast-check';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { A11yProvider } from './A11yProvider';
import { A11Y_DEFAULT, type A11yState } from './a11yInitScript';
import { aboutWidth } from '../lib/chartText';
import { LocaleProvider } from './LocaleProvider';
import { BarChart, type BarChartDatum, type BarChartProps } from './BarChart';

const SAMPLE_DATA: BarChartDatum[] = [
  { label: 'ALPHA', value: 45, accent: 'primary' },
  { label: 'BETA', value: 90, accent: 'secondary' },
  { label: 'GAMMA', value: 30, accent: 'danger' },
];

describe('BarChart', () => {
  const heights = (container: HTMLElement) => [...container.querySelectorAll('rect')].map((bar) => Number(bar.getAttribute('height')));

  it.each([[[]], [SAMPLE_DATA]])('stays left to right, whatever it is given', (data) => {
    const { container } = render(<BarChart data={data} direction="rtl" />);
    expect(container.querySelector('svg')!.getAttribute('direction')).toBe('ltr');
  });

  it('keeps its axis when the data moves, given a valueDomain', () => {
    const half = SAMPLE_DATA.map((bar) => ({ ...bar, value: bar.value / 2 }));
    const at = (data: BarChartDatum[], valueDomain?: [number, number]) => heights(render(<BarChart data={data} valueDomain={valueDomain} />).container);
    const whole = at(SAMPLE_DATA, [0, 100]);
    at(half, [0, 100]).forEach((height, i) => expect(height).toBeCloseTo(whole[i]! / 2));
    // Without one the axis fits the data, and half as much is drawn nearly as tall.
    expect(at(half)[1]!).toBeGreaterThan(at(SAMPLE_DATA)[1]! * 0.8);
  });

  it('keeps zero on the axis, and the plot where it is, while no label is longer than the ends', () => {
    const zeroAt = (value: number) => render(<BarChart orientation="horizontal" data={[{ label: 'A', value }]} valueDomain={[-200, -50]} />).container.querySelector('line[stroke-width="2"]')?.getAttribute('x1');
    expect(zeroAt(-7)).toBe(zeroAt(-150));
    expect(Number(zeroAt(-7))).toBeGreaterThan(0);
  });

  it('keeps a long label inside the plot, given a valueDomain with short ends', () => {
    const { container } = render(<BarChart orientation="horizontal" data={[{ label: 'A', value: -99.123456789 }]} valueDomain={[-100, 0]} formatValue={String} />);
    const label = screen.getByText('−99.123456789');
    expect(Number(label.getAttribute('x')) - aboutWidth(label.textContent!)).toBeGreaterThanOrEqual(0);
    expect(container.querySelector('rect')).not.toBeNull();
  });

  it('never prints different bars alike on a given axis', () => {
    const data = [1_840_000, 1_620_000, 2_310_000].map((value, i) => ({ label: 'ABC'[i]!, value }));
    render(<BarChart orientation="horizontal" width={180} data={data} valueDomain={[0, 10_000_000]} />);
    for (const text of ['1.8M', '1.6M', '2.3M']) expect(screen.getByText(text)).toBeDefined();
  });

  it('keeps a bar to look at, and its value inside, however narrow it is', async () => {
    await fc.assert(fc.property(fc.integer({ min: 100, max: 320 }), fc.constantFrom(900, 48_000, 1_000_000, 8_400_000_000), fc.boolean(), (width, most, given) => {
      const { container, unmount } = render(<BarChart width={width} data={[{ label: 'notifications', value: most }, { label: 'web', value: most / 2 }]} valueDomain={given ? [0, most] : undefined} orientation="horizontal" />);
      const bar = container.querySelector('rect')!;
      expect(Number(bar.getAttribute('width'))).toBeGreaterThanOrEqual(width * 0.2);
      const plot = container.querySelector('svg g[transform]')!;
      const left = Number(/translate\(([\d.]+)/.exec(plot.getAttribute('transform')!)![1]);
      const values = [...plot.querySelectorAll('text')].filter((text) => /^[\d,.]+[kMG]?$/.test(text.firstChild!.textContent!) && Number(text.getAttribute('x')) > 0 && text.getAttribute('text-anchor') !== 'middle');
      expect(values.length).toBe(2);
      for (const value of values) expect(left + Number(value.getAttribute('x')) + aboutWidth(value.textContent!, true)).toBeLessThanOrEqual(width + 1);
      unmount();
    }), { numRuns: 60 });
  });

  it('prints and reads out values as formatValue gives them', () => {
    render(<BarChart data={[{ label: 'A', value: -36.700000001 }]} formatValue={(value) => value.toFixed(1)} onBarClick={() => {}} />);
    expect(screen.getByText('−36.7')).toBeDefined();
    expect(screen.getByRole('button', { name: 'A: -36.7' })).toBeDefined();
  });

  it('is drawn larger in the space it had, when the reader asks for larger text', () => {
    const frame = (text: A11yState['text']) => {
      const storage = { read: () => ({ ...A11Y_DEFAULT, text }), write: () => {} };
      const { container } = render(<A11yProvider storage={storage}><BarChart data={SAMPLE_DATA} width={650} height={260} /></A11yProvider>);
      const svg = container.querySelector('svg')!;
      return [Number(svg.getAttribute('width')), Number(svg.getAttribute('height')), svg.viewBox.baseVal?.width ?? Number(svg.getAttribute('viewBox')!.split(' ')[2])];
    };
    expect(frame('standard')).toEqual([650, 260, 650]);
    const [width, height, drawn] = frame('larger') as [number, number, number];
    expect([width, height]).toEqual([650, 260]);
    // A 13px label is 17px.
    expect((13 * width) / drawn).toBeCloseTo(17);
  });

  it('renders SVG with bars and categorical labels', () => {
    const { container } = render(<BarChart data={SAMPLE_DATA} />);

    const svg = container.querySelector('svg');
    expect(svg?.getAttribute('data-slot')).toBe('barchart');

    // Categorical labels on the axis
    expect(screen.getByText('ALPHA')).toBeDefined();
    expect(screen.getByText('BETA')).toBeDefined();
    expect(screen.getByText('GAMMA')).toBeDefined();

    // Values rendered
    expect(screen.getAllByText('45').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('90').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('30').length).toBeGreaterThanOrEqual(1);
  });

  it('renders empty fallback message when dataset is empty', () => {
    render(<BarChart data={[]} emptyMessage="NO METRICS" />);

    expect(screen.getByText('NO METRICS')).toBeDefined();
  });

  it('triggers onBarClick callback when clicking a bar', () => {
    const onBarClick = vi.fn();
    const { container } = render(
      <BarChart data={SAMPLE_DATA} onBarClick={onBarClick} />,
    );

    const bars = container.querySelectorAll('rect.visx-bar');
    expect(bars.length).toBe(3);

    fireEvent.click(bars[1]);
    expect(onBarClick).toHaveBeenCalledWith(SAMPLE_DATA[1], 1);
  });

  it('supports horizontal orientation', () => {
    const { container } = render(
      <BarChart data={SAMPLE_DATA} orientation="horizontal" />,
    );

    const bars = container.querySelectorAll('rect.visx-bar');
    expect(bars.length).toBe(3);
    const [alpha, beta, gamma] = [...bars].map((bar) => Number(bar.getAttribute('width')));
    // The bars run along the page, each as long as its value.
    expect(alpha).toBeGreaterThan(0);
    expect(alpha! / beta!).toBeCloseTo(45 / 90);
    expect(gamma! / beta!).toBeCloseTo(30 / 90);
  });

  it('draws a negative bar from zero, away from the positive ones', () => {
    const data = [{ label: 'up', value: 10 }, { label: 'down', value: -10 }];
    const box = (bar: Element, at: string) => Number(bar.getAttribute(at));

    const vertical = render(<BarChart data={data} />).container.querySelectorAll('rect.visx-bar');
    expect(box(vertical[1], 'height')).toBeGreaterThan(0);
    expect(box(vertical[1], 'height')).toBeCloseTo(box(vertical[0], 'height'));
    expect(box(vertical[1], 'y')).toBeCloseTo(box(vertical[0], 'y') + box(vertical[0], 'height'));

    const horizontal = render(<BarChart data={data} orientation="horizontal" />).container.querySelectorAll('rect.visx-bar');
    expect(box(horizontal[1], 'width')).toBeGreaterThan(0);
    expect(box(horizontal[0], 'x')).toBeCloseTo(box(horizontal[1], 'x') + box(horizontal[1], 'width'));
  });

  it('keeps negative bars on their own side when there is hardly room to draw', () => {
    const data = [{ label: 'up', value: 10 }, { label: 'down', value: -10 }];
    for (const size of [{ height: 80 }, { orientation: 'horizontal', width: 170 }] as const) {
      const [up, down] = render(<BarChart data={data} {...size} />).container.querySelectorAll('rect.visx-bar');
      const horizontal = 'width' in size;
      const at = (bar: Element) => Number(bar.getAttribute(horizontal ? 'x' : 'y'));
      expect(Number(down.getAttribute(horizontal ? 'width' : 'height'))).toBeGreaterThan(0);
      if (horizontal) expect(at(down)).toBeLessThan(at(up));
      else expect(at(down)).toBeGreaterThan(at(up));
    }
  });

  const PARTS: BarChartDatum[] = [
    { label: 'Cart', series: 'Low', value: 14 }, { label: 'Cart', series: 'High', value: 4 },
    { label: 'Mail', series: 'High', value: 11 }, { label: 'Mail', series: 'Low', value: 17 },
  ];
  const printed = (container: HTMLElement) => [...container.querySelectorAll('[data-part="value"]')].map((text) => text.textContent);
  const inKey = (container: HTMLElement) => [...container.querySelectorAll('[data-part="key"]')].map((entry) => entry.textContent);

  it('names each series once in a key, and each bar with its series', () => {
    const { container } = render(<BarChart data={PARTS} onBarClick={() => {}} />);
    expect(inKey(container)).toEqual(['Low', 'High']);
    expect(printed(container)).toEqual(['14', '4', '11', '17']);
    expect(screen.getByRole('group', { name: 'Bar chart with 2 categories' })).toBeDefined();
    expect(screen.getByRole('button', { name: 'Mail, Low: 17' })).toBeDefined();
  });

  it('gives a series one colour, in every bar and in the key, whatever order the rows are in', () => {
    const { container } = render(<BarChart data={PARTS} />);
    const fill = (of: Element | null | undefined) => of?.getAttribute('fill');
    const bars = [...container.querySelectorAll('rect.visx-bar')].map(fill);
    const key = [...container.querySelectorAll('[data-part="key"]')].map((entry) => fill(entry.querySelector('rect')));
    expect(key[0]).not.toBe(key[1]);
    expect(bars).toEqual([key[0], key[1], key[1], key[0]]);
  });

  it('prints the total of a stack, and reads out its parts', () => {
    const { container } = render(<BarChart data={PARTS} stacked />);
    expect(printed(container)).toEqual(['18', '28']);
    expect(container.querySelector('desc')?.textContent).toBe('Cart, Low: 14, Cart, High: 4, Mail, High: 11, Mail, Low: 17');
  });

  it('keeps a target on the axis, and says what it is', () => {
    const { container } = render(<BarChart data={SAMPLE_DATA} target={{ value: 400, label: 'Target' }} />);
    const line = container.querySelector('[data-part="target"]')!;
    const bar = container.querySelectorAll('rect.visx-bar')[1]!;
    expect(Number(line.getAttribute('y1'))).toBeGreaterThanOrEqual(0);
    expect(Number(line.getAttribute('y1'))).toBeLessThan(Number(bar.getAttribute('y')));
    expect(inKey(container)).toEqual(['Target: 400']);
    expect(container.querySelector('desc')?.textContent).toContain('GAMMA: 30, Target: 400');
  });

  it('prints a negative value clear of the category names', () => {
    const label = (value: number, props: Partial<BarChartProps>) => {
      const { container } = render(<BarChart data={[{ label: 'up', value: -value }, { label: 'down', value }]} {...props} />);
      // The value is the text beside its bar; the axes print theirs elsewhere.
      const bar = container.querySelectorAll('rect.visx-bar')[1];
      const text = container.querySelectorAll('[data-part="value"]')[1]!;
      return { bar, text, x: Number(text.getAttribute('x')), y: Number(text.getAttribute('y')) };
    };

    // Beyond its bar, with the room its own words take.
    for (const value of [-10, -1500, -1234567]) {
      const { bar, text, x } = label(value, { orientation: 'horizontal' });
      expect(text.getAttribute('text-anchor')).toBe('end');
      expect(x).toBeLessThan(Number(bar.getAttribute('x')));
      expect(x - aboutWidth(text.textContent!)).toBeGreaterThanOrEqual(0);
    }

    // Too narrow, or too short, for that: across the zero line, where a negative bar leaves its row empty.
    const narrow = label(-10, { orientation: 'horizontal', width: 120 });
    expect(narrow.text.getAttribute('text-anchor')).toBeNull();
    expect(narrow.x).toBeGreaterThan(Number(narrow.bar.getAttribute('x')) + Number(narrow.bar.getAttribute('width')));
    const short = label(-10, { height: 80 });
    expect(short.text.getAttribute('dominant-baseline')).toBeNull();
    expect(short.y).toBeLessThan(Number(short.bar.getAttribute('y')));

    // With a true minus (U+2212), as the axis prints it.
    expect(narrow.text.textContent).toBe('\u221210');
    expect(short.text.textContent).toBe('\u221210');
  });

  it('scales a chart whose values are all negative, or all zero', () => {
    const heights = (values: number[]) =>
      [...render(<BarChart data={values.map((value, i) => ({ label: `c${i}`, value }))} />).container.querySelectorAll('rect.visx-bar')]
        .map((bar) => Number(bar.getAttribute('height')));
    const [small, large] = heights([-2, -8]);
    expect(small).toBeGreaterThan(0);
    expect(large).toBeCloseTo(small * 4);
    expect(heights([0, 0])).toEqual([0, 0]);
  });

  it('leaves bars as a picture without onBarClick', () => {
    const { container } = render(<BarChart data={SAMPLE_DATA} />);

    expect(container.querySelector('svg')?.getAttribute('role')).toBe('img');
    const bar = container.querySelector('rect.visx-bar');
    expect(bar?.getAttribute('tabindex')).toBeNull();
    expect(bar?.getAttribute('class')).not.toContain('cursor-pointer');
  });

  it('describes a picture by its bars, whatever it is called', () => {
    const { container, rerender } = render(<BarChart data={SAMPLE_DATA} formatValue={(value) => `${value} ms`} ariaLabel="Build times" />);
    const chart = screen.getByRole('img', { name: 'Build times' });
    const description = () => container.ownerDocument.getElementById(chart.getAttribute('aria-describedby') ?? '')?.textContent;
    expect(description()).toBe('ALPHA: 45 ms, BETA: 90 ms, GAMMA: 30 ms');

    // The buttons say their own values, so the group does not repeat them.
    rerender(<BarChart data={SAMPLE_DATA} ariaLabel="Build times" onBarClick={() => {}} />);
    expect(screen.getByRole('group', { name: 'Build times' }).getAttribute('aria-describedby')).toBeNull();
  });

  it('moves between bars as they stand, whatever order they are given in', () => {
    const onBarClick = vi.fn();
    const data = [{ label: 'A', series: 'Low', value: 1 }, { label: 'B', series: 'Low', value: 2 }, { label: 'A', series: 'High', value: 3 }, { label: 'B', series: 'High', value: 4 }];
    render(<BarChart data={data} seriesOrder={['High', 'Low']} onBarClick={onBarClick} />);
    const focused = () => document.activeElement!.getAttribute('aria-label');
    const press = (key: string) => fireEvent.keyDown(document.activeElement!, { key });
    screen.getAllByRole('button').find((bar) => bar.tabIndex === 0)!.focus();
    const met = [focused()];
    for (let i = 0; i < 4; i += 1) { press('ArrowRight'); met.push(focused()); }
    expect(met).toEqual(['A, High: 3', 'A, Low: 1', 'B, High: 4', 'B, Low: 2', 'B, Low: 2']);
    press('Home');
    press('Enter');
    expect(onBarClick).toHaveBeenCalledExactlyOnceWith(data[2], 2);
  });

  it('makes bars a keyboard-reachable set of buttons with onBarClick (issue 311)', () => {
    const onBarClick = vi.fn();
    render(<BarChart data={SAMPLE_DATA} onBarClick={onBarClick} />);

    const bars = screen.getAllByRole('button');
    expect(bars.map((b) => b.getAttribute('aria-label'))).toEqual(['ALPHA: 45', 'BETA: 90', 'GAMMA: 30']);
    // One tab stop.
    expect(bars.map((b) => b.getAttribute('tabindex'))).toEqual(['0', '-1', '-1']);

    bars[0].focus();
    fireEvent.keyDown(bars[0], { key: 'ArrowRight' });
    expect(document.activeElement).toBe(bars[1]);
    expect(bars[1].getAttribute('tabindex')).toBe('0');
    expect(bars[0].getAttribute('tabindex')).toBe('-1');

    fireEvent.keyDown(bars[1], { key: 'End' });
    expect(document.activeElement).toBe(bars[2]);
    fireEvent.keyDown(bars[2], { key: 'ArrowRight' });
    expect(document.activeElement).toBe(bars[2]);

    fireEvent.keyDown(bars[2], { key: 'Enter' });
    expect(onBarClick).toHaveBeenCalledWith(SAMPLE_DATA[2], 2);
    fireEvent.keyDown(bars[2], { key: 'Home' });
    fireEvent.keyDown(bars[0], { key: ' ' });
    expect(onBarClick).toHaveBeenLastCalledWith(SAMPLE_DATA[0], 0);
  });

  it('gives a responsive chart its height in an auto-height parent (issue 306)', () => {
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    );
    const { container } = render(
      <div>
        <BarChart responsive height={240} data={SAMPLE_DATA} />
      </div>,
    );

    // Its own height, and not its parent's, which is none.
    expect(container.querySelector('svg')!.getAttribute('height')).toBe('240');
    expect(container.querySelector<HTMLElement>('[data-slot="barchart"]')!.parentElement!.style.height).toBe('');
    vi.unstubAllGlobals();
  });

  it('turns sideways when the names do not fit under the bars, and keeps them whole', () => {
    const services = ['checkout-api', 'notifications', 'identity', 'image-resizer'].map((label, i) => ({ label, value: 10 - i }));
    const across = (width: number) => {
      const bars = [...render(<BarChart data={services} width={width} />).container.querySelectorAll('rect.visx-bar')];
      return new Set(bars.map((bar) => bar.getAttribute('x'))).size === 1;
    };
    expect(across(640)).toBe(false);
    expect(across(280)).toBe(true);
    expect(screen.getAllByText('notifications')).toHaveLength(2);
  });

  it('prints a long value as exactly as there is room for, and reads it out in full', () => {
    const { container } = render(<BarChart data={[{ label: 'A', value: 12840 }, { label: 'B', value: 9320 }]} />);
    expect(screen.getByText('12.8k')).toBeDefined();
    expect(container.querySelector('desc')!.textContent).toBe('A: 12,840, B: 9,320');
    expect([...container.querySelectorAll('title')].map((title) => title.textContent)).toEqual(['A: 12,840', 'B: 9,320']);
  });

  it('writes its numbers for the locale', () => {
    render(<LocaleProvider locale="de"><BarChart data={[{ label: 'A', value: 12840 }]} /></LocaleProvider>);
    expect(screen.getByText('12,8k')).toBeDefined();
  });

  it('is taller when there are more names across than it has lines for', () => {
    const many = Array.from({ length: 30 }, (_, i) => ({ label: `name ${i}`, value: i }));
    const { container } = render(<BarChart orientation="horizontal" data={many} height={200} />);
    expect(Number(container.querySelector('svg')!.getAttribute('height'))).toBeGreaterThanOrEqual(600);
  });

  it('reads a small value out in full', () => {
    const { container } = render(<BarChart data={[{ label: 'A', value: 0.0004 }, { label: 'B', value: 0.1 + 0.2 }]} />);
    expect(container.querySelector('desc')!.textContent).toBe('A: 0.0004, B: 0.3');
  });
  it('draws no target past the ends of an axis it is given, and still names it', () => {
    const lines = (value: number) => {
      const { container } = render(<BarChart data={[{ label: 'a', value: 40 }]} valueDomain={[0, 100]} target={{ value, label: 'Limit' }} />);
      expect(container.querySelector('[data-part="key"]')?.textContent).toContain(`Limit: ${value}`);
      return container.querySelectorAll('[data-part="target"]').length;
    };
    expect([80, 100, 200].map(lines)).toEqual([1, 1, 0]);
  });
});
