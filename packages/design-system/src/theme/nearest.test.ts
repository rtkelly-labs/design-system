import { describe, expect, it } from 'vitest';
import { LEVELS } from './levels';
import { nearestColors, toHex } from './contrast';

describe('toHex', () => {
  it.each([['#ABC', '#aabbcc'], ['rgb(255, 0, 8)', '#ff0008'], ['#11223344', '#112233'], [' #112233 ', '#112233'], ['tomato', null], ['#12', null], ['', null], ['rgb(1..2, 0, 0)', null], ['rgb(., 0, 0)', null], ['rgb(999, .4, 0)', '#ff0000'],
    ['rgba(1 2 3 / 0.5)', '#010203'], ['RGBA( 1 , 2 , 3 , 0.5 )', '#010203'], ['rgb(1,,2,3)', null], ['rgb(1 2, 3)', null], ['rgb(1, 2, 3 / 0.5)', null], ['rgb(1 2 3, 0.5)', null]])('%s', (value, hex) => {
    expect(toHex(value)).toBe(hex);
  });

  it('is quick about a long value it cannot read, since a field asks on every key', () => {
    const start = performance.now();
    expect(toHex(`rgb(${'1'.repeat(100_000)}x)`)).toBeNull();
    expect(performance.now() - start).toBeLessThan(1000);
  });
});

describe('nearestColors', () => {
  const colors = { black: '#000', white: '#fff', red: '#f00', none: 'var(--x)' };

  it('puts the one that looks most alike first, and leaves out what it cannot read', () => {
    expect(nearestColors('#e01010', colors, 9).map((one) => one.name)).toEqual(['red', 'white', 'black']);
    expect(nearestColors('#fff', colors, 1)).toEqual([{ name: 'white', value: '#fff', distance: 0 }]);
    expect(nearestColors('#000', colors, 9).at(-1)!.distance).toBeCloseTo(1);
  });

  it('is nothing for a colour that cannot be read', () => expect(nearestColors('#12', colors)).toEqual([]));

  it('finds every role from its own value', () => {
    for (const { accent } of Object.values(LEVELS)) {
      for (const value of Object.values(accent)) expect(nearestColors(value, accent, 1)[0]).toMatchObject({ value, distance: 0 });
    }
  });
});
