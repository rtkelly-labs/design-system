import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { AlertList } from './components/AlertList';
import { DocsHeader } from './components/docs/DocsHeader';
import { BeforeAfter } from './components/docs/figures/BeforeAfter';
import { MetricStrip } from './components/docs/figures/MetricStrip';
import { IdChip } from './components/IdChip';
import { ChangeCount } from './components/review/ChangeCount';
import { DeltaValue } from './components/review/DeltaValue';
import { StatCard } from './components/StatCard';
import { Swatch } from './components/Swatch';

/**
 * On a right-to-left line a browser moves the sign of `+77` and the unit of `94 ms` to the other end, unless the
 * figure is kept apart from the line (ADR 0025). jsdom draws nothing, so this asks for what keeps it apart.
 */
const keptApart = (root: HTMLElement, text: string) => {
  const holds = [...root.querySelectorAll('bdi, [dir="auto"], [dir="ltr"]')].map((element) => element.textContent?.trim());
  expect(holds).toContain(text);
};

describe('a figure keeps its own order right to left (ADR 0025)', () => {
  it.each([
    ['ChangeCount, added', <ChangeCount added={77} removed={50} />, '+77'],
    ['ChangeCount, removed', <ChangeCount added={77} removed={50} />, '−50'],
    ['DeltaValue, before', <DeltaValue before={94} after={81} unit="ms" />, '94 ms'],
    ['DeltaValue, change', <DeltaValue before={94} after={81} />, '−13'],
    ['StatCard', <StatCard title="p95" value="14.2 ms" change="-3.1 ms" />, '-3.1 ms'],
    ['AlertList, a value and its threshold', <AlertList label="Alerts" now={5} alerts={[{ id: 'a', name: 'Latency', severity: 'critical', state: 'firing', since: 3, value: '1.8s', threshold: '1.2s' }]} />, '1.8s / 1.2s'],
    ['IdChip', <IdChip value="4bf92f35" />, '4bf92f35'],
    ['Swatch', <Swatch value="#bd0010" name="#bd0010" />, '#bd0010'],
    ['MetricStrip', <MetricStrip items={[{ label: 'Change', value: '+8.4%' }]} />, '+8.4%'],
    ['BeforeAfter', <BeforeAfter fromLabel="Before" toLabel="After" items={[{ label: 'p95', from: '160 ms', to: '142 ms' }]} />, '160 ms'],
    ['DocsHeader, its shortcut', <DocsHeader title="Docs" onSearch={() => {}} searchShortcut="⌘K" />, '⌘K'],
  ])('%s', (_, element, text) => {
    keptApart(render(element).container, text);
  });
});
