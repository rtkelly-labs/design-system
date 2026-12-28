import { type CSSProperties, forwardRef, type HTMLAttributes } from 'react';

import { FLUID, type FluidOptions } from '../lib/backgrounds/fluid';
import { backdropCeiling } from '../lib/backgrounds/legibility';
import { stillMarks } from '../lib/backgrounds/still';
import { type Background, loopMoment, type SceneOptions, sceneOptions } from '../lib/backgrounds/types';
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
  /**
   * Which moment of the loop the drawing in the page shows, 0 to 1 (default 0). It is where the loop
   * starts again, so 1 is the same picture as 0.
   *
   * For a video or a capture, pass the frame: `at={frame / framesInLoop}`. The same `at` is always the
   * same drawing. `animated` plays by the clock instead and cannot be captured frame by frame.
   */
  at?: number;
  /** Play the loop. Without it the background is a still that needs no script. */
  animated?: boolean;
  /**
   * Float the drawing on a liquid that the pointer stirs: passing over leaves a wake, and holding
   * and dragging pulls it along. It drifts back, and draws nothing once it has. `true` is slight
   * enough to sit behind a talk; a higher `strength` makes it something to play with. For a finger to stir and still scroll the page, put `touch-pan-y touch-pinch-zoom` on the container.
   */
  fluid?: boolean | Partial<FluidOptions>;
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
 * it, with or without `animated`.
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
    at = 0,
    animated = false,
    fluid = false,
    paused = false,
    loopSeconds = 12,
    scene,
    className,
    style,
    ...props
  },
  ref,
) {
  const options = sceneOptions(background, scene);
  const ceiling = use === 'art' ? 1 : backdropCeiling(ground, accent === 'ink' || accentTo === 'ink');
  const roles = { from: inkVar(accent), to: inkVar(accentTo), ground: surfaceVar(ground), ceiling };
  const weight = background.weight[use];
  return (
    <div
      ref={ref}
      data-slot="generated-background"
      aria-hidden="true"
      className={cn(
        'group/background pointer-events-none absolute inset-0 overflow-hidden opacity-(--background-dark) light:opacity-(--background-light)',
        className,
      )}
      style={
        {
          '--background-dark': Math.min(1, weight.dark * brightness),
          '--background-light': Math.min(1, weight.light * brightness),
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
        viewBox={`0 0 ${options.width} ${options.height}`}
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 size-full group-data-live/background:invisible"
        dangerouslySetInnerHTML={{ __html: stillMarks(background, options, roles, loopMoment(at)) }}
      />
      {animated || fluid ? (
        <GeneratedBackgroundMotion
          show={{
            name: background.name,
            options,
            ceiling,
            duration: (loopSeconds * 1000) / background.pace,
            loops: animated,
            fluid: fluid ? { ...FLUID, ...(fluid === true ? {} : fluid) } : null,
          }}
          paused={paused}
        />
      ) : null}
    </div>
  );
});
