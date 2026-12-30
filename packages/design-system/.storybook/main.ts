import type { StorybookConfig } from '@storybook/react-vite';
import tailwindcss from '@tailwindcss/vite';
// For its check, not its value: a story's modules run in the browser, so without this a package.json with no version
// builds, and the pages that print it break when somebody opens them.
import '../src/stories/packageInfo.ts';
import { storySortOrder } from './sidebar.ts';

/**
 * Composed Storybooks, keyed by the ref id that appears in the sidebar.
 *
 * The blog consumes this package rather than defining tokens of its own, so its
 * Storybook documents a different tier: app-level compositions (Foundations /
 * Atoms / Molecules) built on what ships from here. Composing it means one URL
 * answers both "what does the system provide" and "what does the site do with it".
 *
 * Driven by env, not hardcoded, for two reasons: the URL differs per Vercel
 * environment (production vs the `preview` branch domain), and an unreachable
 * ref renders as a permanently-erroring sidebar entry. Unset — the default for
 * `pnpm storybook` locally — composes nothing and the sidebar is just this repo.
 *
 * The composed Storybook must send `Access-Control-Allow-Origin` on its
 * `index.json`: the manager fetches it cross-origin from the browser.
 */
const REFS: Record<string, { title: string; url: string; expanded: boolean }> = {};

const blogStorybookUrl = process.env.STORYBOOK_REF_BLOG_URL?.trim();
if (blogStorybookUrl) {
  REFS.blog = {
    // Not "Blog" — this repo already has a top-level `Blog/` group of its own
    // (BlogPost, LoremIpsumPost), and two sidebar sections by that name read as
    // a duplicate rather than as two tiers.
    title: 'ryankelly.dev (site)',
    url: blogStorybookUrl.replace(/\/$/, ''),
    // Collapsed by default so this repo's own stories stay the landing view.
    expanded: false,
  };
}

// The whole-page samples (`apps/samples`), which `scripts/assemble-deploy.mjs` serves from the same place under `/samples/`.
const samplesStorybookUrl = process.env.STORYBOOK_REF_SAMPLES_URL?.trim();
if (samplesStorybookUrl) {
  REFS.samples = { title: 'Samples', url: samplesStorybookUrl.replace(/\/$/, ''), expanded: true };
}

const config: StorybookConfig = {
  /**
   * MDX is listed first because `Manifesto.mdx` is the landing page and the
   * order here is the tiebreak the sidebar falls back on. `storySorts`
   * below is what actually pins it, but a glob that never matched `.mdx`
   * at all was the earlier state: an `.mdx` file added to `src/` was ignored
   * silently, with no error and no sidebar entry.
   */
  stories: ['../src/**/*.mdx', '../src/**/*.stories.@(js|jsx|mjs|ts|tsx)'],
  addons: ['@storybook/addon-docs'],
  refs: REFS,
  framework: {
    name: '@storybook/react-vite',
    options: {},
  },
  async viteFinal(config) {
    const { mergeConfig } = await import('vite');
    return mergeConfig(config, {
      plugins: [tailwindcss()],
    });
  },
  docs: {},

  /*
   * Props come from Storybook's own extractor (`features.docgenServer`, on by
   * default since 11), which reads the TypeScript types. It replaced
   * `react-docgen-typescript`, chosen here because the older `react-docgen`
   * emitted a component whose props are a union — `Button` — with no props
   * rather than failing. This one resolves the union, and keeps a prop only if
   * this repo declares it, as the `propFilter` before it did.
   * `check:docgen-props` is what would notice either stopping.
   */
  /**
   * The components manifest: `manifests/components.json` in the build output.
   *
   * Declared rather than left to its default of `true`: on 10.5.5 a real build
   * emitted **no `manifests/` directory at all** until it was.
   *
   * It matters here more than most: this is the most agent-oriented repo in the
   * estate, `AGENTS.md` is a knowledge base of topic docs each introduced with
   * *when* to load it, and the component catalogue was the one part of it that
   * was not machine-readable. An agent could be told `Button` exists and had no
   * way to be told it takes a `variant`.
   *
   * `check:docgen-props` is what makes the manifest worth having: a manifest
   * built from an extractor that silently emits no props would describe the
   * catalogue as propless and look authoritative doing it.
   */
  features: {
    componentsManifest: true,
  },

  /**
   * The sidebar order is an argument, not a filing choice.
   *
   * The landing page is whichever entry sorts first, so the manifesto is
   * pinned rather than left to the alphabet. Before this, Storybook opened on
   * `SaaS/AdminDashboardLayout` — first by title, and the least
   * system-shaped thing in the sidebar.
   *
   * The rest reads outward from the system to its applications: the token
   * surfaces a consumer adopts, then the docs chrome built on them, then the
   * product mockups that only demonstrate. Left to the alphabet, `Blog/`
   * landed first — so a consumer's first impression of a token system was a
   * lorem-ipsum blog post, and two mockups at ~20-25% readiness sat at the
   * same visual weight as `Docs/*` at ~90% (`docs/surface-readiness.md`).
   *
   * The vocabulary lives in `sidebar.ts`, which `check:story-conventions`
   * also reads, so a group or category cannot arrive here without a decision
   * about what this system claims to be.
   */
  storySorts: [{ order: storySortOrder() }],
};

export default config;
