/**
 * Fake data, deterministic by construction.
 *
 * A seeded PRNG and a fixed epoch, so the server render, the client hydration,
 * every rebuild and every screenshot see the same rows. No `Math.random`, no
 * `Date.now`, and no locale-dependent formatting anywhere a render can reach:
 * each one is a hydration mismatch, and in a blind trial it is also a visible
 * difference between two panes that has nothing to do with the design.
 */

/** mulberry32: small, fast, and good enough for fixtures. */
export function seeded(seed: number) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    int: (min: number, max: number) => min + Math.floor(next() * (max - min + 1)),
    pick: <T,>(items: readonly T[]): T => items[Math.floor(next() * items.length)] as T,
    hex: (length: number) =>
      Array.from({ length }, () => Math.floor(next() * 16).toString(16)).join(''),
  };
}

/** Monday 14 September 2026, 08:00 UTC. Everything is an offset from here. */
export const EPOCH = Date.UTC(2026, 8, 14, 8, 0, 0);
