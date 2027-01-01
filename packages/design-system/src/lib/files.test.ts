import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { matchesAccept, sortFiles } from './files';

const file = (name: string, type = '', bytes = 1) => new File([new Uint8Array(bytes)], name, { type });

describe('matchesAccept', () => {
  it.each([
    ['report.CSV', '', '.csv', true],
    ['photo.png', 'image/png', 'image/*', true],
    ['photo.png', 'image/png', '.csv, image/png', true],
    ['photo.png', 'image/png', 'image/jpeg,.jpg', false],
    ['csv', '', '.csv', false],
    ['imagery.txt', 'imagery/x', 'image/*', false],
    ['anything', '', '', true],
    ['anything', '', undefined, true],
    ['anything', '', '*/*', true],
  ])('%s (%s) against %s', (name, type, accept, taken) => {
    expect(matchesAccept({ name, type }, accept)).toBe(taken);
  });
});

describe('sortFiles', () => {
  it('says which rule each refused file broke', () => {
    const [ok, big, wrong, folder] = [file('a.csv', '', 10), file('b.csv', '', 11), file('c.exe'), file('d.csv')];
    const { taken, refused } = sortFiles([ok, big, wrong, folder], { accept: '.csv', maxBytes: 10, multiple: true }, new Set([folder]));
    expect(taken).toEqual([ok]);
    expect(refused.map(({ file: { name }, reason }) => [name, reason])).toEqual([['b.csv', 'size'], ['c.exe', 'type'], ['d.csv', 'folder']]);
  });

  it('takes the first that fits where it takes one', () => {
    const { taken, refused } = sortFiles([file('a.exe'), file('b.csv'), file('c.csv')], { accept: '.csv' });
    expect(taken.map(({ name }) => name)).toEqual(['b.csv']);
    expect(refused.map(({ reason }) => reason)).toEqual(['type', 'count']);
  });
});

describe('for any files', () => {
  const some = fc.array(fc.tuple(fc.constantFrom('a.csv', 'b.CSV', 'c.png', 'd'), fc.constantFrom('', 'text/csv', 'image/png'), fc.integer({ min: 0, max: 20 })), { maxLength: 8 })
    .map((all) => all.map(([name, type, bytes]) => file(name, type, bytes)));
  const rules = fc.record({ accept: fc.constantFrom('', '.csv', 'image/*', '.csv, image/png'), maxBytes: fc.integer({ min: 0, max: 20 }), multiple: fc.boolean() });

  it('takes or refuses each one, in the order given, and takes none that breaks a rule', async () => {
    await fc.assert(fc.property(some, rules, (files, rule) => {
      const { taken, refused } = sortFiles(files, rule);
      const turnedAway = new Set(refused.map((each) => each.file));
      const legal = files.filter((each) => matchesAccept(each, rule.accept) && each.size <= rule.maxBytes);
      expect(taken).toEqual(rule.multiple ? legal : legal.slice(0, 1));
      expect(files.filter((each) => !turnedAway.has(each))).toEqual(taken);
      expect(taken.length + refused.length).toBe(files.length);
    }));
  });
});
