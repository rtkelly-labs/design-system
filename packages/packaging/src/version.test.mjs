import { describe, expect, it } from 'vitest';

import { withVersion } from './version.mjs';

const MANIFEST = `{
  "name": "@scope/kit",
  "version": "1.2.3",
  "exports": {
    ".": "./dist/index.js"
  },
  "config": {
    "version": "untouched"
  }
}
`;

describe('withVersion', () => {
  it('replaces the version and leaves every other byte', () => {
    const next = withVersion(MANIFEST, '1.3.0');
    expect(next).toBe(MANIFEST.replace('"version": "1.2.3"', '"version": "1.3.0"'));
    expect(JSON.parse(next).config.version).toBe('untouched');
  });

  it('takes a prerelease', () => {
    expect(JSON.parse(withVersion(MANIFEST, '1.3.0-dev.12.abc1234')).version).toBe('1.3.0-dev.12.abc1234');
  });

  it.each(['v1.3.0', '1.3', '^1.3.0', 'latest', '1.3.0 ', ''])('refuses "%s"', (version) => {
    expect(() => withVersion(MANIFEST, version)).toThrow(/is not a version/);
  });

  it('refuses a manifest with no version, rather than writing nothing and saying it did', () => {
    expect(() => withVersion('{\n  "name": "x"\n}\n', '1.0.0')).toThrow(/no top-level "version"/);
  });
});
