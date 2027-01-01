import { afterEach, describe, expect, it } from 'vitest';
import { inlineKey, isRtl } from './direction';

// jsdom does not take `direction` from `dir`, so the tests set the property.
const inside = (direction: string) => {
  const outer = document.body.appendChild(document.createElement('div'));
  outer.style.direction = direction;
  return outer.appendChild(document.createElement('button'));
};

afterEach(() => document.body.replaceChildren());

describe('direction', () => {
  it('is read from the element, wherever up the tree it was set', () => {
    expect(isRtl(inside('rtl'))).toBe(true);
    expect(isRtl(inside('ltr'))).toBe(false);
    expect(isRtl(document.body.appendChild(document.createElement('div')))).toBe(false);
  });

  it('changes the two arrows over right to left, and no other key', () => {
    const currentTarget = inside('rtl');
    expect(inlineKey({ key: 'ArrowLeft', currentTarget })).toBe('ArrowRight');
    expect(inlineKey({ key: 'ArrowRight', currentTarget })).toBe('ArrowLeft');
    for (const key of ['ArrowUp', 'ArrowDown', 'Home', 'End', 'Enter', 'a']) expect(inlineKey({ key, currentTarget })).toBe(key);
  });

  it('leaves every key as it is left to right', () => {
    const currentTarget = inside('ltr');
    for (const key of ['ArrowLeft', 'ArrowRight', 'Home']) expect(inlineKey({ key, currentTarget })).toBe(key);
  });
});
