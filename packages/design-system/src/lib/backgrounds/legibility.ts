import type { Surface } from '../theme';

/**
 * The strongest a mark may be behind text, by the ground it is on: at or under
 * what leaves `text.secondary` at 4.5:1 for every accent on both Levels.
 * `legibility.test.ts` holds these to the palette.
 */
const CEILING: Readonly<Record<Surface, number>> = { base: 0.25, raised: 0.18, sunken: 0.29, overlay: 0.18 };
/** Ink is further from the ground than any accent, so it has to be fainter. */
const INK_SHARE = 0.79;

export const backdropCeiling = (ground: Surface, inked: boolean): number =>
  CEILING[ground] * (inked ? INK_SHARE : 1);
