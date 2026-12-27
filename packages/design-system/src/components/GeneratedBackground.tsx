import { type CSSProperties, forwardRef, type HTMLAttributes } from 'react';

import { bleedFor, FLUID, type FluidOptions, withBleed } from '../lib/backgrounds/fluid';
import { backdropCeiling } from '../lib/backgrounds/legibility';
import { stillMarks } from '../lib/backgrounds/still';
import { type Background, type SceneOptions, sceneOptions } from '../lib/backgrounds/types';
import { cn } from '../lib/recipe';
import { type AccentToken, accentVar, type Surface, surfaceVar, textVar } from '../lib/theme';
import { GeneratedBackgroundMotion } from './backgroundMotion';

/** What a background can be drawn in: an accent, or the ink that text is set in. */
export type BackgroundInk = AccentToken | 'ink';

export interface GeneratedBackgroundProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  /** Which background, imported by name: `flowFieldBackground`. */
  background: Background;
  /** Its colour, as a Role (default 'primary'). */
  accent?: BackgroundInk;
  /** A second Role to run to across whatever the background is about: depth, radius, strength. */
  accentTo?: BackgroundInk;
  /** The surface it sits on, which solid shapes are filled with to hide what is behind them (default 'base'). */
  ground?: Surface;
  /**
   * `backdrop` is quiet enough to read text on (default). `art` is full strength, for a
   * background with nothing on top of it.
   */
  use?: 'backdrop' | 'art';
  /**
   * Multiplies the background's own default brightness (default 1). Each has one for dark and one
   * for light, set by how strong its marks are and how much of the frame they cover.
   */
  brightness?: number;
  /** Play the loop. Without it the background is a still that needs no script. */
  animated?: boolean;
  /**
   * Float the drawing on a liquid that the pointer stirs: passing over leaves a wake, and holding
   * and dragging pulls it along. It drifts back, and draws nothing once it has. `true` is slight
   * enough to sit behind a talk; a higher `strength` makes it something to play with. For a finger to stir and still scroll the page, put `touch-pan-y touch-pinch-zoom` on the container.
   */
  fluid?: boolean | Partial<FluidOptions>;
  /**
   * Leave clear space round the words on top, so the drawing passes between them and never under them.
   * Mark each piece of text with `data-clear`, and a button or a card with `data-clear="box"`, anywhere in the
   * container it fills. Whole shapes are left out, and long lines stop at the edge. A number
   * multiplies the space. It needs script, and stays as quiet as a `backdrop` until the words have been
   * measured, so it is safe with `use="art"`.
   */
  clearSpace?: boolean | number;
  /** Hold the frame it is on, and ignore the pointer. Motion that lasts needs a control that sets this. */
  paused?: boolean;
  /** Seconds in one loop at the background's own pace (default 12). */
  loopSeconds?: number;
  /** Seed, density, stroke width, frame and centre, over the background's defaults. */
  scene?: Partial<SceneOptions>;
}

const inkVar = (ink: BackgroundInk): string => (ink === 'ink' ? textVar('primary') : accentVar(ink));

/**
 * A generated drawing that fills its container and sits behind what is in it.
 *
 * It arrives as an SVG in the page, coloured by Roles, so it follows the Level
 * and needs no script. With `animated` a worker then plays the same scene on a
 * canvas laid over it, off the page's thread. It holds still when it is off
 * screen or the reader has asked for less motion. `fluid` lets the pointer stir
 * it, with or without `animated`. `clearSpace` keeps it out from under the words.
 *
 * It fills the nearest positioned ancestor. Content that shares that ancestor
 * needs `relative` to be above it.
 */
export const GeneratedBackground = forwardRef<HTMLDivElement, GeneratedBackgroundProps>(function GeneratedBackground(
  {
    background,
    accent = 'primary',
    accentTo = accent,
    ground = 'base',
    use = 'backdrop',
    brightness = 1,
    animated = false,
    fluid = false,
    clearSpace = false,
    paused = false,
    loopSeconds = 12,
    scene,
    className,
    style,
    ...props
  },
  ref,
) {
  const liquid = fluid ? { ...FLUID, ...(fluid === true ? {} : fluid) } : null;
  const bleed = liquid ? bleedFor(liquid) : 0;
  const options = withBleed(sceneOptions(background, scene), bleed);
  const clears = clearSpace !== false;
  const ceilingFor = (how: typeof use): number =>
    how === 'art' ? 1 : backdropCeiling(ground, accent === 'ink' || accentTo === 'ink');
  // The still knows nothing about where the words are.
  const stillUse = clears ? 'backdrop' : use;
  const roles = { from: inkVar(accent), to: inkVar(accentTo), ground: surfaceVar(ground), ceiling: ceilingFor(stillUse) };
  const opacity = (how: typeof use, level: 'dark' | 'light'): number => Math.min(1, background.weight[how][level] * brightness);
  return (
    <div
      ref={ref}
      data-slot="generated-background"
      aria-hidden="true"
      className={cn(
        'group/background pointer-events-none absolute inset-0 overflow-hidden opacity-(--background-dark) light:opacity-(--background-light)',
        clears && 'data-live:opacity-(--background-live-dark) light:data-live:opacity-(--background-live-light)',
        className,
      )}
      style={
        {
          '--background-dark': opacity(stillUse, 'dark'),
          '--background-light': opacity(stillUse, 'light'),
          ...(clears && { '--background-live-dark': opacity(use, 'dark'), '--background-live-light': opacity(use, 'light') }),
          // Nothing here has text or an outline. These are how the canvas reads the Roles once they resolve.
          color: roles.from,
          textDecorationColor: roles.to,
          outlineColor: roles.ground,
          ...style,
        } as CSSProperties
      }
      {...props}
    >
      <svg
        viewBox={`${bleed} ${bleed} ${options.width - 2 * bleed} ${options.height - 2 * bleed}`}
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 size-full group-data-live/background:invisible"
        dangerouslySetInnerHTML={{ __html: stillMarks(background, options, roles) }}
      />
      {animated || liquid || clears ? (
        <GeneratedBackgroundMotion
          show={{
            name: background.name,
            options,
            ceiling: ceilingFor(use),
            duration: (loopSeconds * 1000) / background.pace,
            loops: animated,
            fluid: liquid,
          }}
          clearSpace={clearSpace === false ? null : Number(clearSpace)}
          paused={paused}
        />
      ) : null}
    </div>
  );
});
