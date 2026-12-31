import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  describeLogEntry,
  filterLogEntries,
  highlightLogText,
  matchLogEntry,
  nearestLogIndex,
  sortLogEntries,
  type LogEntry,
} from './logs';

const NOW = Date.UTC(2026, 9, 22, 14, 0);
const entries: LogEntry[] = [
  { id: 'a', time: NOW + 2000, severity: 'error', message: 'Upstream TIMEOUT after 3000ms', service: 'checkout', traceId: 'abc123', fields: { route: '/pay', retry: 2 } },
  { id: 'b', time: NOW, severity: 'info', message: 'Request started', service: 'web' },
  { id: 'c', time: NOW + 1000, severity: 'debug', message: 'cache hit', service: 'cart', fields: { hit: true } },
  { id: 'd', time: NOW + 1000, severity: 'warn', message: 'slow query', service: 'postgres' },
];

describe('filterLogEntries', () => {
  it('keeps everything with no criteria', () => {
    expect(filterLogEntries(entries)).toHaveLength(4);
  });

  it('matches the query case-insensitively across message, service, ids and fields', () => {
    expect(filterLogEntries(entries, { query: 'timeout' }).map((e) => e.id)).toEqual(['a']);
    expect(filterLogEntries(entries, { query: 'POSTGRES' }).map((e) => e.id)).toEqual(['d']);
    expect(filterLogEntries(entries, { query: 'abc1' }).map((e) => e.id)).toEqual(['a']);
    expect(filterLogEntries(entries, { query: 'hit=true' }).map((e) => e.id)).toEqual(['c']);
    expect(matchLogEntry(entries[0], '  ')).toBe(true);
  });

  it('filters by severity and range, combined with AND', () => {
    expect(filterLogEntries(entries, { severities: ['warn', 'error'] }).map((e) => e.id)).toEqual(['a', 'd']);
    expect(filterLogEntries(entries, { severities: [] })).toEqual([]);
    expect(filterLogEntries(entries, { range: { from: NOW + 500, to: NOW + 1000 } }).map((e) => e.id)).toEqual(['c', 'd']);
    expect(filterLogEntries(entries, { range: { from: NOW + 1000, to: NOW }, severities: ['info'] }).map((e) => e.id)).toEqual(['b']);
  });
});

describe('sortLogEntries', () => {
  it('orders by time, stably, in either direction', () => {
    expect(sortLogEntries(entries).map((e) => e.id)).toEqual(['b', 'c', 'd', 'a']);
    expect(sortLogEntries(entries, 'desc').map((e) => e.id)).toEqual(['a', 'c', 'd', 'b']);
  });
});

describe('highlightLogText', () => {
  it('splits around every case-insensitive match', () => {
    expect(highlightLogText('Timeout: timeout!', 'TIMEOUT')).toEqual([
      { text: 'Timeout', match: true },
      { text: ': ', match: false },
      { text: 'timeout', match: true },
      { text: '!', match: false },
    ]);
  });

  it('returns one run for an empty query or no match', () => {
    expect(highlightLogText('abc', '')).toEqual([{ text: 'abc', match: false }]);
    expect(highlightLogText('abc', 'z')).toEqual([{ text: 'abc', match: false }]);
  });
});

describe('nearestLogIndex', () => {
  const asc = sortLogEntries(entries);
  it('finds the nearest line in either order', () => {
    expect(nearestLogIndex(asc, NOW + 400)).toBe(0);
    expect(nearestLogIndex(asc, NOW + 900)).toBe(1);
    expect(nearestLogIndex(asc, NOW + 1800)).toBe(3);
    const desc = sortLogEntries(entries, 'desc');
    expect(desc[nearestLogIndex(desc, NOW + 1800) as number].id).toBe('a');
    expect(desc[nearestLogIndex(desc, NOW + 100) as number].id).toBe('b');
  });

  it('marks nothing outside the span or without a cursor', () => {
    expect(nearestLogIndex(asc, NOW - 1)).toBeNull();
    expect(nearestLogIndex(asc, NOW + 2001)).toBeNull();
    expect(nearestLogIndex(asc, null)).toBeNull();
    expect(nearestLogIndex([], NOW)).toBeNull();
  });
});

describe('describeLogEntry', () => {
  it('says what the line shows, in its order, then the time zone', () => {
    expect(describeLogEntry(entries[1])).toBe('Oct 22 14:00:00.000, Info, web, Request started, time in UTC');
  });
});

describe('a capital that grows in lower case', () => {
  // `İ` is one character, and two in lower case, so an index into one is not an index into the other.
  it('does not move the mark on the text after it', () => {
    expect(highlightLogText('İstanbul timeout', 'TIMEOUT')).toEqual([{ text: 'İstanbul ', match: false }, { text: 'timeout', match: true }]);
    expect(highlightLogText('İstanbul', 'İST')).toEqual([{ text: 'İst', match: true }, { text: 'anbul', match: false }]);
  });

  it('marks what a search for part of it finds', () => {
    expect(highlightLogText('İstanbul', 'i')).toEqual([{ text: 'İ', match: true }, { text: 'stanbul', match: false }]);
    expect(highlightLogText('aİİb', '\u0307i')).toEqual([{ text: 'a', match: false }, { text: 'İİ', match: true }, { text: 'b', match: false }]);
  });
});

describe('for any lines', () => {
  // Few letters, so a query is often found, and some whose lower case is a different length.
  const words = fc.string({ unit: fc.constantFrom('a', 'A', 'b', 'B', ' ', 'İ', 'ß', 'é', '😀'), maxLength: 16 });
  const lines = fc.array(fc.record({
    id: fc.uuid(),
    time: fc.integer({ min: 0, max: 50 }).map((second) => NOW + second * 1000),
    severity: fc.constantFrom('info' as const, 'error' as const),
    message: words,
  }), { maxLength: 12 });

  it('marks a line that a search finds, and loses or changes none of its text', async () => {
    await fc.assert(fc.property(words, words, (text, query) => {
      const parts = highlightLogText(text, query);
      const needle = query.trim().toLowerCase();
      expect(parts.map((part) => part.text).join('')).toBe(text);
      expect(parts.filter((part) => part.match).every((part) => part.text.toLowerCase().includes(needle))).toBe(true);
      expect(parts.some((part) => part.match)).toBe(needle !== '' && matchLogEntry({ id: 'a', time: NOW, severity: 'info', message: text }, query));
    }), { numRuns: 500 });
  });

  it('sorts without dropping a line, and leaves the list it was given', async () => {
    await fc.assert(fc.property(lines, fc.constantFrom('asc' as const, 'desc' as const), (all, order) => {
      const before = [...all];
      const ordered = sortLogEntries(all, order);
      const times = ordered.map((entry) => entry.time);
      expect(all).toEqual(before);
      expect(new Set(ordered)).toEqual(new Set(all));
      expect(times).toEqual([...times].sort((a, b) => (order === 'asc' ? a - b : b - a)));
    }));
  });

  it('finds a nearest line as near as any, in either order, and none outside the lines', async () => {
    await fc.assert(fc.property(lines, fc.integer({ min: -5, max: 55 }), fc.constantFrom('asc' as const, 'desc' as const), (all, second, order) => {
      const ordered = sortLogEntries(all, order);
      const time = NOW + second * 1000;
      const gaps = ordered.map((entry) => Math.abs(entry.time - time));
      const found = nearestLogIndex(ordered, time);
      const inside = ordered.some((entry) => entry.time <= time) && ordered.some((entry) => entry.time >= time);
      expect(found === null ? null : gaps[found]).toBe(inside ? Math.min(...gaps) : null);
    }));
  });
});
