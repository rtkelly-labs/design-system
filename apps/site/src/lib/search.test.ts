import assert from 'node:assert/strict';
import { test } from 'node:test';
import { searchEntries } from './search.ts';
import type { SearchEntry } from './search.ts';

const entry = (over: Partial<SearchEntry> & Pick<SearchEntry, 'id' | 'title'>): SearchEntry => ({
  trail: 'Components',
  href: `/docs/${over.id}`,
  text: '',
  ...over,
});

test('splits camelCase and PascalCase titles while keeping joined matching', () => {
  const entries: SearchEntry[] = [
    entry({
      id: 'guides/using-data-table',
      title: 'Using a data table',
      page: 'Guides',
      trail: 'Guides',
      text: 'How to wire up rows and columns.',
    }),
    entry({
      id: 'components/data-table',
      title: 'DataTable',
      trail: 'Components / Data',
      text: 'A sortable table built on TanStack.',
    }),
    entry({
      id: 'components/bar-chart',
      title: 'BarChart',
      trail: 'Components / Data',
      text: 'A categorical bar chart.',
    }),
    entry({
      id: 'guides/a11y-settings',
      title: 'A11ySettings',
      trail: 'Guides',
      text: 'Accessibility preferences.',
    }),
  ];

  assert.equal(searchEntries(entries, 'data table')[0]?.id, 'components/data-table');
  assert.equal(searchEntries(entries, 'datatable')[0]?.id, 'components/data-table');
  assert.equal(searchEntries(entries, 'DataTable')[0]?.id, 'components/data-table');
  assert.equal(searchEntries(entries, 'datatab')[0]?.id, 'components/data-table');
  assert.equal(searchEntries(entries, 'bar chart')[0]?.id, 'components/bar-chart');
  assert.equal(searchEntries(entries, 'barchart')[0]?.id, 'components/bar-chart');
  assert.equal(searchEntries(entries, 'barch')[0]?.id, 'components/bar-chart');
  assert.equal(searchEntries(entries, 'a11y settings')[0]?.id, 'guides/a11y-settings');
  assert.equal(searchEntries(entries, 'a11ysettings')[0]?.id, 'guides/a11y-settings');
});

test('prefers word-boundary and prefix token matches over mid-word substrings', () => {
  const entries: SearchEntry[] = [
    entry({ id: 'state-text', title: 'State', trail: 'Guides', text: 'Avoid mutable state in renders.' }),
    entry({ id: 'mutable', title: 'Mutable', trail: 'Guides', text: 'When mutation is acceptable.' }),
    entry({ id: 'data-table', title: 'DataTable', trail: 'Components / Data', text: 'Tabular data.' }),
    entry({ id: 'tabs', title: 'Tabs', trail: 'Components / Navigation', text: 'Tabbed views.' }),
    entry({ id: 'focus-text', title: 'Focus order', trail: 'Guides', text: 'Press tab to move focus.' }),
  ];

  assert.deepEqual(
    searchEntries(entries, 'tab').map((e) => e.id),
    ['tabs', 'data-table', 'mutable', 'focus-text', 'state-text'],
  );
});

test('ranks reordered multi-word queries matching all title tokens above body matches', () => {
  const entries: SearchEntry[] = [
    entry({ id: 'overview', title: 'Overview', trail: 'Guides', text: 'Pick a date or display table data.' }),
    entry({ id: 'data-table', title: 'DataTable', trail: 'Components / Data', text: 'Rows and columns.' }),
    entry({ id: 'date-picker', title: 'DatePicker', trail: 'Components / Inputs', text: 'Calendar control.' }),
    entry({ id: 'icon-button', title: 'Icon Button', trail: 'Components / Actions', text: 'Compact action.' }),
  ];

  assert.equal(searchEntries(entries, 'table data')[0]?.id, 'data-table');
  assert.equal(searchEntries(entries, 'picker date')[0]?.id, 'date-picker');
  assert.equal(searchEntries(entries, 'button icon')[0]?.id, 'icon-button');
});

test('ranks full title tiers in order: exact > starts-with > all title tokens > mid-word substring', () => {
  const entries: SearchEntry[] = [
    entry({ id: 'midword', title: 'Metadata table', trail: 'Guides' }),
    entry({ id: 'reordered', title: 'Table for data', trail: 'Guides' }),
    entry({ id: 'contains-tokens', title: 'Using a data table', trail: 'Guides' }),
    entry({ id: 'starts-with', title: 'DataTable sorting', trail: 'Guides' }),
    entry({ id: 'exact', title: 'DataTable', trail: 'Components / Data' }),
  ];

  assert.deepEqual(
    searchEntries(entries, 'data table').map((e) => e.id),
    ['exact', 'starts-with', 'contains-tokens', 'reordered', 'midword'],
  );
});

test('ranks pages ahead of sections with equal matches and page title matches ahead of mentions', () => {
  const entries: SearchEntry[] = [
    entry({
      id: 'button-modal-mention',
      title: 'Confirm button',
      page: 'Button',
      trail: 'Components / Actions',
      text: 'Can open a modal dialog.',
    }),
    entry({
      id: 'modal-basic',
      title: 'Basic usage',
      page: 'Modal',
      trail: 'Components / Overlays',
      text: 'Controlled open state.',
    }),
    entry({
      id: 'modal-props',
      title: 'Modal',
      page: 'Modal',
      trail: 'Components / Overlays',
      text: '',
    }),
    entry({
      id: 'modal-page',
      title: 'Modal',
      trail: 'Components / Overlays',
      text: 'A dialog overlay.',
    }),
    entry({
      id: 'guides-modal-section',
      title: 'Modal',
      page: 'Overlays guide',
      trail: 'Guides',
      text: '',
    }),
  ];

  assert.deepEqual(
    searchEntries(entries, 'modal').map((e) => e.id),
    ['modal-page', 'modal-props', 'guides-modal-section', 'modal-basic', 'button-modal-mention'],
  );
});

test('ranks trail matches ahead of body text matches', () => {
  const entries: SearchEntry[] = [
    entry({
      id: 'body-match',
      title: 'Button',
      trail: 'Components / Actions',
      text: 'Submit data to an endpoint.',
    }),
    entry({
      id: 'trail-match',
      title: 'BarChart',
      trail: 'Components / Data',
      text: 'Categorical chart.',
    }),
  ];

  assert.deepEqual(
    searchEntries(entries, 'data').map((e) => e.id),
    ['trail-match', 'body-match'],
  );
});

test('ranks page title matches ahead of trail matches and body text matches', () => {
  const entries: SearchEntry[] = [
    entry({ id: 'text-only', title: 'Input', trail: 'Components / Inputs', text: 'Uses data bindings.' }),
    entry({ id: 'trail-only', title: 'BarChart', trail: 'Components / Data', text: 'Categorical chart.' }),
    entry({
      id: 'page-match',
      title: 'Basic usage',
      page: 'Data',
      trail: 'Guides',
      text: 'Getting started.',
    }),
  ];

  assert.deepEqual(
    searchEntries(entries, 'data').map((e) => e.id),
    ['page-match', 'trail-only', 'text-only'],
  );
});

test('preserves deterministic input order on score ties', () => {
  const entries: SearchEntry[] = [
    entry({ id: 'first', title: 'Alpha', trail: 'Guides', text: 'shared keyword' }),
    entry({ id: 'second', title: 'Beta', trail: 'Guides', text: 'shared keyword' }),
    entry({ id: 'third', title: 'Gamma', trail: 'Guides', text: 'shared keyword' }),
  ];

  assert.deepEqual(
    searchEntries(entries, 'shared').map((e) => e.id),
    ['first', 'second', 'third'],
  );
});

test('returns no results for empty, whitespace, or punctuation-only queries', () => {
  const entries: SearchEntry[] = [entry({ id: 'button', title: 'Button', text: 'Action control' })];

  assert.deepEqual(searchEntries(entries, ''), []);
  assert.deepEqual(searchEntries(entries, '   \t\n  '), []);
  assert.deepEqual(searchEntries(entries, '--- / !@#$%^&*()'), []);
});

test('respects the limit parameter', () => {
  const entries: SearchEntry[] = Array.from({ length: 15 }, (_, i) =>
    entry({ id: `item-${i}`, title: `Item ${i}`, text: 'common term' }),
  );

  assert.equal(searchEntries(entries, 'common').length, 12);
  assert.equal(searchEntries(entries, 'common', 3).length, 3);
  assert.deepEqual(
    searchEntries(entries, 'common', 3).map((e) => e.id),
    ['item-0', 'item-1', 'item-2'],
  );
  assert.deepEqual(searchEntries(entries, 'common', 0), []);
});
