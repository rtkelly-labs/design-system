import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import manifest from '../../package.json' with { type: 'json' };
import { PACKAGE, readPackageInfo } from './packageInfo';

describe('readPackageInfo', () => {
  it('is what package.json says', () => {
    expect(PACKAGE).toEqual({ name: manifest.name, version: manifest.version });
  });

  it.each([
    [{ version: '1.2.3' }, /`name`; got undefined/],
    [{ name: '', version: '1.2.3' }, /`name`; got ""/],
    [{ name: '@a/b' }, /`version`.*got undefined/],
    [{ name: '@a/b', version: '' }, /`version`.*got ""/],
    [{ name: '@a/b', version: '{version}' }, /`version`.*got "\{version\}"/],
  ])('fails on %j, and says which is missing', (source, message) => {
    expect(() => readPackageInfo(source)).toThrow(message);
  });
});

const DIR = join(process.cwd(), 'src/stories');
const stories = readdirSync(DIR, { recursive: true, encoding: 'utf8' })
  .filter((file) => /\.(tsx?|mdx)$/.test(file) && !file.includes('packageInfo'))
  .map((file) => [file, readFileSync(join(DIR, file), 'utf8')] as const);

describe('the stories', () => {
  it('do not type the package name into an install command, or a version of this package', () => {
    const typed = stories
      .filter(([file]) => !file.endsWith('.mdx'))
      .flatMap(([file, text]) => [...text.matchAll(/(?:add|install) @rtkelly-labs\/design-system\b|\bv\d+\.\d+[^\n]*MIT|MIT[^\n]*\bv\d+\.\d+/g)].map((m) => `${file}: ${m[0]}`));
    expect(typed, 'use PACKAGE from packageInfo.ts').toEqual([]);
  });

  it('install this package in MDX, where a code fence cannot hold a value', () => {
    const named = stories.filter(([file]) => file.endsWith('.mdx')).flatMap(([, text]) => [...text.matchAll(/(?:pnpm|npm|yarn) (?:add|install) (@\S+)/g)].map((m) => m[1]));
    expect(named.length).toBeGreaterThan(0);
    expect(new Set(named)).toEqual(new Set([PACKAGE.name]));
  });
});
