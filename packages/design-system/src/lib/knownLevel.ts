import { DEFAULT_LEVEL, isThemeLevel, THEME_LEVELS } from '../theme/levels';
import type { ThemeLevel } from '../theme/levels';

/** Written as the bare member expression bundlers replace, as in `ButtonGroup.tsx`. */
declare const process: { env: { NODE_ENV?: string } };

const warned = new Set<string>();

/**
 * `level` if this version has it, and {@link DEFAULT_LEVEL} if it does not.
 *
 * The types stop an unknown name in TypeScript that is checked. A bundler does
 * not check types, so a page that still names a renamed level used to reach
 * `LEVELS[level].polarity`, throw, and draw nothing at all. A page in the wrong
 * colours that says why is the better failure.
 *
 * `source` is what the caller wrote, for the warning: `<ThemeProvider defaultLevel>`.
 */
export function knownLevel(level: ThemeLevel, source: string): ThemeLevel {
  if (isThemeLevel(level)) return level;
  if (process.env.NODE_ENV !== 'production') {
    const key = `${source}:${String(level)}`;
    if (!warned.has(key)) {
      warned.add(key);
      console.warn(
        `[design-system] ${source}: there is no theme level "${String(level)}". Using "${DEFAULT_LEVEL}". ` +
          `The levels are ${THEME_LEVELS.map((name) => `"${name}"`).join(' and ')}; CHANGELOG.md lists renames.`,
      );
    }
  }
  return DEFAULT_LEVEL;
}
