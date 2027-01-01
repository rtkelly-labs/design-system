import { describe, expect, it } from 'vitest';
import { lengthened } from './pseudoGerman';

describe('lengthened', () => {
  it('doubles a short text, and adds about a third to a long one', () => {
    expect(lengthened('Copy')).toBe('Copykeit');
    expect(lengthened('Close dialog')).toBe('Close dialogübersicht');
    const long = 'These requests took longer than the target, which is the slowest that a reader will wait for.';
    expect(lengthened(long).length / long.length).toBeGreaterThan(1.2);
    expect(lengthened(long).length / long.length).toBeLessThan(1.4);
  });

  it('keeps figures, marks and units, and the case of a word in capitals', () => {
    expect(lengthened('2,490 requests.')).toMatch(/^2,490 requests\p{L}+\.$/u);
    expect(lengthened('12m')).toBe('12m');
    expect(lengthened('ERROR')).toBe('ERRORKEIT');
  });

  it('does not lengthen a word twice', () => {
    expect(lengthened(lengthened('Copy'))).toBe(lengthened('Copy'));
  });
});
