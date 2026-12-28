/**
 * A background as a file of its own: an SVG with its ground and its colours
 * written in, for where there is no page to take them from. A social image, a
 * README, a video frame, a slide in someone else's software.
 */

import { parseColor } from '../../theme/contrast';
import { DEFAULT_LEVEL, LEVELS } from '../../theme/levels';
import type { ThemeLevel } from '../../theme/levels';
import type { AccentToken, Surface } from '../theme';
import type { Mix } from './ink';
import { backdropCeiling } from './legibility';
import { svgMarks } from './svgPen';
import { type Background, loopMoment, type SceneOptions, sceneOptions } from './types';

export interface BackgroundSvgOptions {
  /** The theme its colours come from (default 'slate'). A file cannot follow the reader's. */
  level?: ThemeLevel;
  /** Its colour, as a Role (default 'primary'), or the ink text is set in. */
  accent?: AccentToken | 'ink';
  /** A second Role to run to across whatever the background is about. */
  accentTo?: AccentToken | 'ink';
  /** The surface it is drawn on, which fills the file (default 'base'). */
  ground?: Exclude<Surface, 'overlay'>;
  /** `art` is full strength (default). `backdrop` is quiet enough to set text on. */
  use?: 'backdrop' | 'art';
  /** Multiplies the background's own default brightness (default 1). */
  brightness?: number;
  /** Which moment of the loop, 0 to 1 (default 0). */
  at?: number;
  /** Width, height, seed, density and the rest, over the background's defaults. The file is `width` by `height`. */
  scene?: Partial<SceneOptions>;
}

const toLinear = (v: number): number => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const toEncoded = (v: number): number => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);

function toOklab(colour: string): readonly [number, number, number] {
  const { r, g, b } = parseColor(colour);
  const [lr, lg, lb] = [toLinear(r / 255), toLinear(g / 255), toLinear(b / 255)];
  const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb);
  const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb);
  const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

function toHex([lightness, a, b]: readonly [number, number, number]): string {
  const l = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (lightness - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const channels = [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
  const byte = (v: number) => Math.round(Math.min(1, Math.max(0, toEncoded(Math.max(0, v)))) * 255);
  return `#${channels.map((v) => byte(v).toString(16).padStart(2, '0')).join('')}`;
}

/** What CSS does with `color-mix(in oklab, …)`, as a value: most software that opens an SVG has no `color-mix`. */
export const mixInOklab: Mix = (a, b, amount) => {
  const from = toOklab(a);
  const to = toOklab(b);
  const between = (i: 0 | 1 | 2) => from[i] + (to[i] - from[i]) * amount;
  return toHex([between(0), between(1), between(2)]);
};

/**
 * A background as the text of an SVG file, at one moment of its loop.
 *
 * It holds no `var()`, no class and no `color-mix`, so it opens anywhere. The
 * same options always give the same text. In a page use `GeneratedBackground`,
 * which follows the theme.
 */
export function backgroundSvg(background: Background, options: BackgroundSvgOptions = {}): string {
  const { level = DEFAULT_LEVEL, accent = 'primary', accentTo = accent, ground = 'base', use = 'art', brightness = 1, at = 0 } = options;
  const { accent: accents, intent, polarity, surface, text } = LEVELS[level];
  const inks: Record<AccentToken | 'ink', string> = { ...accents, ...intent, ink: text.primary };
  const scene = sceneOptions(background, options.scene);
  const ceiling = use === 'art' ? 1 : backdropCeiling(ground, accent === 'ink' || accentTo === 'ink');
  const roles = { from: inks[accent], to: inks[accentTo], ground: surface[ground], ceiling };
  const opacity = Math.min(1, background.weight[use][polarity] * brightness);
  const { width, height } = scene;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`
    + `<rect width="${width}" height="${height}" fill="${roles.ground}"/>`
    + `<g opacity="${opacity}">${svgMarks(background, scene, roles, loopMoment(at), mixInOklab)}</g></svg>`
  );
}
