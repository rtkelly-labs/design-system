import { expect, it } from 'vitest';
import { PAGES, markup, pageOf } from './mix';

const mixOf = (key: string) => PAGES.find((p) => p.key === key)!.mix;

it('names the page a mix belongs to, by its chart as well', () => {
  for (const { key, mix } of PAGES) expect(pageOf(mix)?.key).toBe(key);
  expect(pageOf({ ...mixOf('explore'), search: 'quiet', sorted: 'quiet', pager: 'quiet' })).toBeUndefined();
});

it('says what differs from the part around it', () => {
  // The status marks and the sorted column follow the table, and the table follows the view.
  expect(markup(mixOf('report'))).toContain('<DataRows weight="strong" statusWeight="quiet" />');
  expect(markup(mixOf('triage'))).toContain('<DataRows statusWeight="strong" />');
  expect(markup(mixOf('loud'))).toContain('<DataRows />');
});
