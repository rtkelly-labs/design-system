import { describe, expect, it } from 'vitest';
import { deferred } from './ci-scope.mjs';

const ALL = { browser: true, site: true, samples: true };
const NONE = { browser: false, site: false, samples: false };

describe('deferred', () => {
  it('leaves every suite to the queue for a component, a dependency or a document', () => {
    expect(deferred(['packages/design-system/src/components/Button.tsx'])).toEqual(ALL);
    expect(deferred(['pnpm-lock.yaml', 'packages/design-system/package.json'])).toEqual(ALL);
    expect(deferred(['README.md'])).toEqual(ALL);
  });

  it('runs the browser suites for the tokens, the stylesheets, the backgrounds and the specs', () => {
    for (const file of ['src/theme/levels.ts', 'src/theme.css', 'src/lib/backgrounds/generators/dots.ts', 'tests/a11y.spec.ts', 'tests/story-ready.ts', 'tests/edges.baseline.json', 'playwright.config.ts']) {
      expect(deferred([`packages/design-system/${file}`]), file).toEqual({ ...ALL, browser: false });
    }
  });

  it('leaves them to the queue for a new component, which adds a row to the visual suite', () => {
    expect(deferred(['packages/design-system/tests/visual.spec.ts', 'packages/design-system/src/components/Slider.tsx'])).toEqual(ALL);
  });

  it('runs the site and the samples for their own files, beside any others', () => {
    expect(deferred(['apps/site/src/app/page.tsx', 'README.md'])).toEqual({ ...ALL, site: false });
    expect(deferred(['packages/design-system/src/components/Button.preview.ts'])).toEqual({ ...ALL, site: false });
    expect(deferred(['apps/samples/harness/cli.ts'])).toEqual({ ...ALL, samples: false });
    expect(deferred(['.github/workflows/samples.yml'])).toEqual({ ...ALL, samples: false });
  });

  it("runs the site for the samples' source, which it shows", () => {
    expect(deferred(['apps/samples/src/apps/kanban/board.tsx'])).toEqual({ ...ALL, site: false, samples: false });
  });

  it('runs the site and the samples for the build they are built on, and not for its tests', () => {
    expect(deferred(['packages/packaging/src/preset.mjs'])).toEqual({ ...ALL, site: false, samples: false });
    expect(deferred(['packages/packaging/src/publish.test.mjs'])).toEqual(ALL);
  });

  it('runs everything for a change to CI itself, and when the diff is empty', () => {
    expect(deferred(['.github/workflows/ci.yml'])).toEqual(NONE);
    expect(deferred(['packages/design-system/scripts/ci-scope.mjs'])).toEqual(NONE);
    expect(deferred([])).toEqual(NONE);
  });
});
