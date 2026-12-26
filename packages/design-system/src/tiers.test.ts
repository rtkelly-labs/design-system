import { describe, expect, it } from 'vitest';
import { analyse } from './slots/exports';
import { ATOM_COMPOSITION, COMPONENT_TIERS, STORY_TIERS, TIERS, TIER_TESTS, componentsIn, doubtfulCalls } from './tiers';

/**
 * The half of the tier contract that needs the running module: which exports are standalone
 * components, which are parts, which are providers. `scripts/check-tiers.mjs` has the source half
 * (story tags, atom imports, stale entries).
 */
describe('atomic tiers', async () => {
  const { exports } = await analyse();
  const byName = new Map(exports.map((e) => [e.name, e]));

  it('gives every standalone exported component exactly one tier', () => {
    const missing = exports.filter((e) => e.class === 'component' && !COMPONENT_TIERS[e.name]).map((e) => e.name);
    expect(missing, 'add each to COMPONENT_TIERS in src/tiers.ts, then run `pnpm tiers:update`').toEqual([]);
  });

  it('tiers a part through its parent, never on its own', () => {
    const parts = exports.filter((e) => e.class === 'part');
    expect(parts.filter((e) => COMPONENT_TIERS[e.name]).map((e) => e.name), 'a part takes its parent’s tier').toEqual([]);
    expect(parts.filter((e) => !e.parent || !COMPONENT_TIERS[e.parent]).map((e) => `${e.name} (of ${e.parent})`)).toEqual([]);
  });

  it('tiers a provider only when a story documents it', () => {
    const providers = exports.filter((e) => e.class === 'provider');
    expect(providers.filter((e) => e.stories.length > 0 && !COMPONENT_TIERS[e.name]).map((e) => e.name)).toEqual([]);
    expect(providers.filter((e) => e.stories.length === 0 && COMPONENT_TIERS[e.name]).map((e) => e.name)).toEqual([]);
  });

  it('names only things the package exports', () => {
    const stale = Object.keys(COMPONENT_TIERS).filter((name) => {
      const found = byName.get(name);
      return !found || found.class === 'nonvisual' || found.class === 'part';
    });
    expect(stale).toEqual([]);
  });

  it('uses the closed vocabulary, and keeps tokens for decisions with no markup', () => {
    expect(Object.keys(TIER_TESTS)).toEqual([...TIERS]);
    for (const entry of [...Object.values(COMPONENT_TIERS), ...Object.values(STORY_TIERS)]) expect(TIERS).toContain(entry.tier);
    expect(componentsIn('token')).toEqual([]);
  });

  it('states a reason for every doubtful call and every atom exemption', () => {
    expect(doubtfulCalls().filter((call) => !call.why).map((call) => call.name)).toEqual([]);
    for (const [atom, imports] of Object.entries(ATOM_COMPOSITION)) {
      expect(COMPONENT_TIERS[atom]?.tier, atom).toBe('atom');
      for (const reason of Object.values(imports)) expect(reason.length).toBeGreaterThan(0);
    }
  });
});
