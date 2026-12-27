import type { Query } from './query';
import { FIELDS, duration, money } from './rows';
import type { Run } from './rows';

/** One value for each page, for a pager that draws them. */
export interface Profile {
  values: readonly number[];
  /** What a tall bar means. */
  says: string;
  /** Where a page starts in the current order: `starts at 24m 08s`. */
  landmark?: (page: number) => string;
}

/** The sorted number on each page, or how many runs failed there when the order is not a number's. */
export function profileOf(found: readonly Run[], size: number, sort: Query['sort']): Profile {
  const pages = Array.from({ length: Math.ceil(found.length / size) }, (_, i) => found.slice(i * size, (i + 1) * size));
  if (sort?.field === 'duration' || sort?.field === 'cost') {
    const key = sort.field;
    const say = key === 'duration' ? duration : money;
    return {
      values: pages.map((page) => Math.max(...page.map((r) => r[key]))),
      says: `Each bar is a page, as tall as its highest ${FIELDS.find((f) => f.key === key)!.label.toLowerCase()}`,
      landmark: (page) => (pages[page - 1] ? `starts at ${say(pages[page - 1]![0]![key])}` : ''),
    };
  }
  return { values: pages.map((page) => page.filter((r) => r.status === 'failed').length), says: 'Each bar is a page, taller where more runs failed' };
}
