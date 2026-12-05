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
  marker: '#ffb454',
} as const;

/**
 * A quieter dark for tools: charcoal rather than navy, text and rules off pure
 * white, accents levelled to one lightness. Keyed by the custom property each
 * value replaces.
 */
export const CHARCOAL: Readonly<Record<string, string>> = {
  '--ds-surface-sunken': '#0c0d0f',
  '--ds-surface-base': '#121316',
  '--ds-surface-raised': '#1e2027',
  '--ds-text-primary': '#e4e4e7',
  '--ds-text-secondary': '#b9bbc6',
  '--ds-text-muted': '#8f92a0',
  '--ds-text-inverse': '#121316',
  '--ds-border-strong': '#7c7f8d',
  '--ds-border-default': '#3d404b',
  '--ds-border-subtle': '#282a31',
  '--ds-shadow-color': '#050506',
  '--ds-accent-primary': '#38c8e0',
  '--ds-accent-secondary': '#b9a6ff',
  '--ds-accent-tertiary': '#f78fc4',
  '--ds-accent-quiet': '#8f92a0',
  '--ds-intent-info': '#7cb0ff',
  '--ds-intent-success': '#56d98a',
  '--ds-intent-warning': '#dcb548',
  '--ds-intent-danger': '#ff8585',
};
