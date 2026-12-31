import { describe, expect, it } from 'vitest';
import { en } from './en';
import { counted, number, plural } from './plural';

describe('the English catalogue', () => {
  it('has only strings and functions, one level under each component', () => {
    for (const [name, section] of Object.entries(en)) {
      for (const [key, message] of Object.entries(section)) expect(['string', 'function'], `${name}.${key}`).toContain(typeof message);
    }
  });

  it('writes a count as English does', () => {
    expect(plural(1, 'span', 'spans')).toBe('span');
    expect(plural(0, 'span', 'spans')).toBe('spans');
    expect(number(1204)).toBe('1,204');
    expect(counted(1, 'span', 'spans')).toBe('1 span');
    expect(counted(1204, 'span', 'spans')).toBe('1,204 spans');
  });
});
