/**
 * Colours that are NOT in the design system: candidates under comparison.
 *
 * This is the one file in `src/` allowed to hold a colour literal
 * (`scripts/check-tokens.mjs` skips `src/proposals/candidates.ts` and nothing
 * else). A value leaves this file in one of two ways: it is written into
 * design-system's `levels.ts` and read from there, or it is deleted.
 */

/** Sketch warning as a ground rather than an ink: the colour of a highlighter, with body text on it. */
export const WARNING_FILLS = {
  highlighter: '#f2c94c',
} as const;
