import type { ReactElement } from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AppShell } from '../components/AppShell';
import { BarChart } from '../components/BarChart';
import { Calendar } from '../components/calendar';
import { DatePicker } from '../components/DatePicker';
import { LogViewer } from '../components/LogViewer';
import { Select } from '../components/Select';
import { Tabs, TabsList, TabsTab } from '../components/Tabs';
import { TreeView } from '../components/TreeView';

/**
 * jsdom draws no ring, and no browser CI runs leaves it off, so what is held here is what each
 * component asks for. Seen in WebKit: without it a click and then an arrow key shows no focus.
 */
const asked = () => {
  const focus = vi.spyOn(HTMLElement.prototype, 'focus');
  const drawn = vi.spyOn(SVGElement.prototype, 'focus');
  return () => [...focus.mock.calls, ...drawn.mock.calls].map(([options]) => options?.focusVisible ?? false);
};

afterEach(() => vi.restoreAllMocks());

const day = (value = '2026-03-18') => <Calendar value={value} today="2026-03-11" locale="en-GB" onChoose={() => {}} />;
const LOGS = ['first', 'second'].map((message, index) => ({ id: message, time: index * 1000, severity: 'info' as const, message }));

const CASES: [name: string, element: ReactElement, start: () => Element, key: string][] = [
  ['Calendar', day(), () => screen.getByRole('button', { name: /18 March/ }), 'ArrowRight'],
  ['TreeView', <TreeView key="tree" label="Files" items={[{ id: 'a', label: 'a' }, { id: 'b', label: 'b' }]} />, () => screen.getAllByRole('treeitem')[0]!, 'ArrowDown'],
  ['Tabs', <Tabs key="tabs" defaultValue="a"><TabsList label="Views"><TabsTab value="a">A</TabsTab><TabsTab value="b">B</TabsTab></TabsList></Tabs>, () => screen.getAllByRole('tab')[0]!, 'ArrowRight'],
  ['BarChart', <BarChart key="bars" data={[{ label: 'A', value: 1 }, { label: 'B', value: 2 }]} onBarClick={() => {}} />, () => screen.getByRole('button', { name: 'A: 1' }), 'ArrowRight'],
  ['LogViewer', <LogViewer key="logs" entries={LOGS} />, () => screen.getAllByRole('listitem')[0]!.querySelector('button')!, 'ArrowDown'],
  ['AppShell', <AppShell key="shell" label="Menu" groups={[{ label: 'Pages', items: [{ id: 'a', label: 'A', href: '/a' }] }]} defaultOpen>Page</AppShell>, () => screen.getByRole('textbox'), 'ArrowDown'],
];

describe('focus that a key moves asks for its ring', () => {
  it.each(CASES)('in %s', (_name, element, start, key) => {
    render(element);
    const from = start();
    act(() => (from as HTMLElement).focus());
    const rings = asked();
    fireEvent.keyDown(from, { key });
    expect(document.activeElement).not.toBe(from);
    expect(rings()).toEqual([true]);
  });

  it('in Select', async () => {
    render(<Select label="Region" options={[{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }]} defaultValue="a" />);
    await act(async () => { fireEvent.keyDown(screen.getByRole('combobox'), { key: 'ArrowDown' }); });
    const from = document.activeElement!;
    const rings = asked();
    await act(async () => { fireEvent.keyDown(from, { key: 'ArrowDown' }); });
    expect(document.activeElement).toBe(screen.getByRole('option', { name: 'B' }));
    expect(rings()).toContain(true);
  });

  it.each([true, false])('and focus a calendar gives back as it closes keeps the ring it had: %s', async (ringed) => {
    render(<DatePicker label="Day" defaultValue="2026-03-18" locale="en-GB" />);
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Choose a date' })); });
    const from = screen.getByRole('button', { name: /18 March/ });
    act(() => from.focus());
    const matches = from.matches.bind(from);
    vi.spyOn(from, 'matches').mockImplementation((selector) => (selector === ':focus-visible' ? ringed : matches(selector)));
    const rings = asked();
    await act(async () => { fireEvent.click(from); });
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Choose a date' }));
    expect(rings()[0]).toBe(ringed);
  });

  it('but focus that a press moves does not', () => {
    render(day());
    const rings = asked();
    fireEvent.click(screen.getByRole('button', { name: /2 April/ }));
    expect(document.activeElement?.getAttribute('aria-label')).toMatch(/2 April/);
    expect(rings()).toEqual([false]);
  });
});
