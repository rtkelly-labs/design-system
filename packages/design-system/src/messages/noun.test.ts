import { expect, it } from 'vitest';
import { nounForm } from './noun';

it('takes one or several from a pair', () => {
  expect([0, 1, 2].map((count) => nounForm(['file', 'files'], count, 'en'))).toEqual(['files', 'file', 'files']);
});

it('takes the form of the plural category, in a language with more than two', () => {
  const file = { one: 'plik', few: 'pliki', many: 'plików', other: 'pliku' };
  expect([1, 2, 5, 22, 1.5].map((count) => nounForm(file, count, 'pl'))).toEqual(['plik', 'pliki', 'plików', 'pliki', 'pliku']);
});

it('takes `other` for a category that has no form', () => {
  expect(nounForm({ other: 'ファイル' }, 1, 'en')).toBe('ファイル');
});
