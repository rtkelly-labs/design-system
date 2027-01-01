import { describe, expect, it } from 'vitest';
import { compareText, formatDateTime, formatNumber } from './format';

describe('format', () => {
  it('writes a number for the locale, and for English with none', () => {
    expect(formatNumber(1204.5)).toBe('1,204.5');
    expect(formatNumber(1204.5, 'de')).toBe('1.204,5');
    expect(formatNumber(0.35, 'en-US', { style: 'currency', currency: 'USD' })).toBe('$0.35');
    expect(formatNumber(1204.56, undefined, { maximumFractionDigits: 0 })).toBe('1,205');
  });

  it('writes a date for the locale', () => {
    const may4 = Date.UTC(2026, 4, 4);
    expect(formatDateTime(may4, undefined, { month: 'short', day: 'numeric', timeZone: 'UTC' })).toBe('May 4');
    expect(formatDateTime(may4, 'de', { month: 'short', day: 'numeric', timeZone: 'UTC' })).toBe('4. Mai');
  });

  it('puts text in the order of the locale', () => {
    expect(['z', 'ä', 'a'].sort(compareText('de'))).toEqual(['a', 'ä', 'z']);
    expect(['z', 'ä', 'a'].sort(compareText('sv'))).toEqual(['a', 'z', 'ä']);
  });

  it('makes each formatter once', () => {
    expect(compareText('de')).toBe(compareText('de'));
  });
});
