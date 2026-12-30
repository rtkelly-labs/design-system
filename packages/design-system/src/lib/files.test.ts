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
