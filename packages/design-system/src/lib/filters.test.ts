import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { describeFilter, formatFilter, lookupField, matchFilters, parseFilter, tryParseFilter } from './filters';
import type { Filter } from './filters';

describe('parseFilter', () => {
  it('reads each operator, tolerating whitespace', () => {
    expect(parseFilter('service=checkout')).toEqual({ key: 'service', operator: '=', value: 'checkout' });
    expect(parseFilter('  status != 500 ')).toEqual({ key: 'status', operator: '!=', value: '500' });
    expect(parseFilter('msg~timeout')).toEqual({ key: 'msg', operator: '~', value: 'timeout' });
    expect(parseFilter('msg !~ health')).toEqual({ key: 'msg', operator: '!~', value: 'health' });
  });

  it('unquotes values and keeps their spaces', () => {
    expect(parseFilter('route="/v1/orders"')).toEqual({ key: 'route', operator: '=', value: '/v1/orders' });
    expect(parseFilter('msg ~ " connection reset "')).toEqual({ key: 'msg', operator: '~', value: ' connection reset ' });
    expect(parseFilter('msg="say \\"hi\\""')).toEqual({ key: 'msg', operator: '=', value: 'say "hi"' });
    expect(parseFilter('attributes.http.route=/a=b')).toEqual({ key: 'attributes.http.route', operator: '=', value: '/a=b' });
  });

  it('treats plain or wholly quoted text as free text, and empty as nothing', () => {
    expect(parseFilter('connection reset')).toEqual({ key: '*', operator: '~', value: 'connection reset' });
    expect(parseFilter('"a=b"')).toEqual({ key: '*', operator: '~', value: 'a=b' });
    expect(parseFilter('   ')).toBeNull();
    expect(tryParseFilter('')).toBeNull();
  });

  it('rejects an operator with no key or no value, saying why', () => {
    expect(parseFilter('=value')).toBeNull();
    expect(tryParseFilter('=value')).toEqual({ ok: false, error: expect.stringContaining('field name before =') });
    expect(tryParseFilter('service=')).toEqual({ ok: false, error: expect.stringContaining('value after service=') });
    expect(tryParseFilter('http route = x')).toMatchObject({ ok: false });
  });

  it('reads a comparison with a number, tolerating whitespace', () => {
    expect(parseFilter('duration>5')).toEqual({ key: 'duration', operator: '>', value: '5' });
    expect(parseFilter('duration >= 5')).toEqual({ key: 'duration', operator: '>=', value: '5' });
    expect(parseFilter('cost<0.25')).toEqual({ key: 'cost', operator: '<', value: '0.25' });
    expect(parseFilter('delta <= -3')).toEqual({ key: 'delta', operator: '<=', value: '-3' });
  });

  it('says what a comparison is missing', () => {
    expect(tryParseFilter('duration>')).toEqual({ ok: false, error: 'Add a value after duration>.' });
    expect(tryParseFilter('>5')).toEqual({ ok: false, error: 'Add a field name before >, as in duration>5.' });
    expect(tryParseFilter('duration>5m')).toEqual({ ok: false, error: expect.stringContaining('“5m” is not a plain number') });
    expect(tryParseFilter('duration>=fast')).toEqual({ ok: false, error: expect.stringContaining('“fast” is not a plain number') });
    expect(tryParseFilter('http status > 500')).toEqual({ ok: false, error: expect.stringContaining('“http status” is not a field name') });
  });

  it.each(['List<string>', '<div>', '</div>', 'a -> b', 'a->5', 'took 5 > 3', 'x <y'])('leaves %s as text', (text) => {
    expect(parseFilter(text)).toEqual({ key: '*', operator: '~', value: text });
  });
});

describe('formatFilter', () => {
  const cases: Filter[] = [
    { key: 'service', operator: '=', value: 'checkout' },
    { key: 'status', operator: '!=', value: '500' },
    { key: 'route', operator: '~', value: ' padded ' },
    { key: 'msg', operator: '!~', value: '"quoted"' },
    { key: 'msg', operator: '=', value: '' },
    { key: '*', operator: '~', value: 'timeout' },
    { key: '*', operator: '~', value: 'a=b' },
    { key: '*', operator: '~', value: 'duration>5' },
    { key: '*', operator: '~', value: 'List<string>' },
    { key: 'duration', operator: '>=', value: '5' },
    { key: '*', operator: '!~', value: 'health' },
  ];

  it.each(cases)('round-trips %o', (filter) => {
    if (filter.value === '') {
      // An empty value formats, but is not something a person can type.
      expect(formatFilter(filter)).toBe('msg=""');
      return;
    }
    expect(parseFilter(formatFilter(filter))).toEqual(filter);
  });

  it('writes the compact form and the readable one', () => {
    expect(formatFilter({ key: 'service', operator: '=', value: 'checkout' })).toBe('service=checkout');
    expect(describeFilter({ key: 'service', operator: '=', value: 'checkout' })).toBe('service = checkout');
    expect(describeFilter({ key: '*', operator: '~', value: 'timeout' })).toBe('“timeout”');
  });
});

describe('matchFilters', () => {
  const span = {
    service: 'checkout',
    status: 500,
    msg: 'Upstream TIMEOUT after 3s',
    tags: ['retry', 'payments'],
    'attributes.http.route': '/v1/orders',
    attributes: { db: { system: 'postgres' } },
  };

  it('ANDs filters, and an empty list matches', () => {
    expect(matchFilters(span, [])).toBe(true);
    expect(matchFilters(span, [{ key: 'service', operator: '=', value: 'checkout' }, { key: 'status', operator: '=', value: '500' }])).toBe(true);
    expect(matchFilters(span, [{ key: 'service', operator: '=', value: 'checkout' }, { key: 'status', operator: '!=', value: '500' }])).toBe(false);
  });

  it('takes several = on one field as a choice', () => {
    const either: Filter[] = [{ key: 'service', operator: '=', value: 'cart' }, { key: 'service', operator: '=', value: 'checkout' }];
    expect(matchFilters(span, either)).toBe(true);
    expect(matchFilters({ service: 'web' }, either)).toBe(false);
    // Only `=`: everything else still narrows, and a choice does not excuse another field.
    expect(matchFilters(span, [...either, { key: 'status', operator: '=', value: '200' }])).toBe(false);
    expect(matchFilters(span, [{ key: 'msg', operator: '~', value: 'timeout' }, { key: 'msg', operator: '~', value: 'refused' }])).toBe(false);
    expect(matchFilters({ service: 'cart' }, [{ key: 'service', operator: '!=', value: 'cart' }, { key: 'service', operator: '!=', value: 'web' }])).toBe(false);
    expect(matchFilters(span, [...either, { key: 'service', operator: '!=', value: 'checkout' }])).toBe(false);
  });

  it('compares numbers, and numbers written as text, as numbers', () => {
    const at = (operator: Filter['operator'], value: string) => matchFilters({ duration: 10, size: '10' }, [{ key: 'duration', operator, value }, { key: 'size', operator, value }]);
    expect([at('>', '9'), at('>', '10'), at('>=', '10'), at('<', '11'), at('<', '10'), at('<=', '10')]).toEqual([true, false, true, true, false, true]);
  });

  it('never matches a comparison on something that is not a number', () => {
    expect(matchFilters({ name: 'zebra', note: '', ok: true }, [{ key: 'name', operator: '>', value: '5' }])).toBe(false);
    expect(matchFilters({ note: '' }, [{ key: 'note', operator: '<', value: '5' }])).toBe(false);
    expect(matchFilters({}, [{ key: 'duration', operator: '<', value: '5' }])).toBe(false);
    expect(matchFilters({ duration: 5 }, [{ key: 'duration', operator: '<', value: 'x' }])).toBe(false);
  });

  it('compares equality exactly and containment case-insensitively', () => {
    expect(matchFilters(span, [{ key: 'service', operator: '=', value: 'Checkout' }])).toBe(false);
    expect(matchFilters(span, [{ key: 'msg', operator: '~', value: 'timeout' }])).toBe(true);
    expect(matchFilters(span, [{ key: 'msg', operator: '!~', value: 'Timeout' }])).toBe(false);
  });

  it('treats a missing field as passing only the negative operators', () => {
    expect(matchFilters(span, [{ key: 'region', operator: '=', value: 'eu' }])).toBe(false);
    expect(matchFilters(span, [{ key: 'region', operator: '!=', value: 'eu' }])).toBe(true);
    expect(matchFilters(span, [{ key: 'region', operator: '!~', value: 'eu' }])).toBe(true);
  });

  it('matches array elements', () => {
    expect(matchFilters(span, [{ key: 'tags', operator: '=', value: 'retry' }])).toBe(true);
    expect(matchFilters(span, [{ key: 'tags', operator: '!=', value: 'retry' }])).toBe(false);
  });

  it('looks up a flat dotted key first, then a path', () => {
    expect(lookupField(span, 'attributes.http.route')).toBe('/v1/orders');
    expect(lookupField(span, 'attributes.db.system')).toBe('postgres');
    expect(lookupField({ attributes: { 'http.route': '/x' } }, 'attributes.http.route')).toBe('/x');
    expect(matchFilters(span, [{ key: 'attributes.db.system', operator: '=', value: 'postgres' }])).toBe(true);
  });

  it('searches every value, nested included, for free text', () => {
    expect(matchFilters(span, [{ key: '*', operator: '~', value: 'POSTGRES' }])).toBe(true);
    expect(matchFilters(span, [{ key: '*', operator: '~', value: '500' }])).toBe(true);
    expect(matchFilters(span, [{ key: '*', operator: '~', value: 'redis' }])).toBe(false);
    expect(matchFilters(span, [{ key: '*', operator: '!~', value: 'redis' }])).toBe(true);
  });
});

describe('comparisons at the edges', () => {
  it('reads a quoted number after every comparison', () => {
    for (const operator of ['>', '>=', '<', '<='] as const) {
      expect(parseFilter(`duration${operator}"5"`)).toEqual({ key: 'duration', operator, value: '5' });
    }
    expect(parseFilter('List<"5">')).toEqual({ key: '*', operator: '~', value: 'List<"5">' });
  });

  it('gives back a field that ends in < or >', () => {
    for (const text of ['a> =5', 'a< =5', '> =5']) {
      const filter = parseFilter(text)!;
      expect(filter.operator).toBe('=');
      expect(parseFilter(formatFilter(filter))).toEqual(filter);
    }
  });

  it('gives back a comparison over any field', () => {
    for (const operator of ['>', '>=', '<', '<='] as const) {
      const filter = { key: '*', operator, value: '5' };
      expect(parseFilter(formatFilter(filter))).toEqual(filter);
    }
  });

  it('leaves a sum between numbers as text', () => {
    expect(parseFilter('3>2')).toEqual({ key: '*', operator: '~', value: '3>2' });
  });

  it('gives a choice on each field that has several =', () => {
    const filters = ['a=1', 'b=1', 'a=2', 'b=2'].map((text) => parseFilter(text)!);
    expect(matchFilters({ a: 2, b: 1 }, filters)).toBe(true);
    expect(matchFilters({ a: 2, b: 3 }, filters)).toBe(false);
  });
});

describe('for any text', () => {
  // Mostly the characters the grammar gives a meaning to.
  const typed = fc.string({ unit: fc.constantFrom('a', 'b', '5', '.', ' ', '=', '!', '~', '<', '>', '"', '\\', '*', '-'), maxLength: 12 });

  it('writes a filter back as text that reads as the same filter', async () => {
    await fc.assert(fc.property(typed, (text) => {
      const filter = parseFilter(text);
      if (filter) expect(parseFilter(formatFilter(filter)), formatFilter(filter)).toEqual(filter);
    }), { numRuns: 3000 });
  });

  it('gives a filter, a reason, or nothing for blank text', async () => {
    await fc.assert(fc.property(typed, (text) => {
      const result = tryParseFilter(text);
      expect(result === null).toBe(text.trim() === '');
      if (result && !result.ok) expect(result.error).not.toBe('');
    }));
  });

  it('takes a value or refuses it, and the opposite operator does the other', async () => {
    await fc.assert(fc.property(typed, typed, (held, value) => {
      const has = (operator: Filter['operator']) => matchFilters({ field: held }, [{ key: 'field', operator, value }]);
      expect(has('=')).toBe(!has('!='));
      expect(has('~')).toBe(!has('!~'));
    }));
  });
});
