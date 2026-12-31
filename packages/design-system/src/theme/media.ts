/**
 * The Medium axis — the single place a spatial or temporal value is written.
 *
 * Companion to `levels.ts`, and deliberately its mirror image. A Level varies
 * *colour* and is selected at runtime by `data-theme`; a Medium varies
 * *geometry and time* and is selected at build time by which artifact is being
 * emitted. No token varies on both, and a token that varies on neither is
 * invariant and lives in `FIXED_COLOURS`. See
 * `docs/adr/0004-two-axes-level-and-medium.md`.
 *
 * ## What a Medium is
 *
 * A unit system and a time base. Not a format — that is a Target, and the two
 * do not correspond: four Targets (VS Code, Zed, Shiki, a terminal) share one
 * host geometry and declare no scale at all, while `graphic` is emitted to
 * several formats. **Developer themes are not a Medium**; a theme may not set
 * an editor's line height or a terminal's cell size.
 *
 * ## Why this file exists at all
 *
 * Everything the token layer declared before this varied by Level, so #49 —
 * spacing, type scale, motion, z-index — had nowhere to land. It kept having to
 * guess whether its values were fields on `LevelDefinition` or a flat sibling
 * record, and both answers are wrong: a Level-keyed scale authors every spacing
 * value twice for two Levels that must agree, and a single flat record forces a
 * 1080p frame and a 16px page to share a type scale, which they cannot.
 */

/**
 * Every Medium, in the order they are emitted.
 *
 * Adding one is a compile error at every `Record<Medium, T>` until each answers
 * it — the same guarantee `THEME_LEVELS` provides on the other axis, and the
 * reason the enumeration is reversible at a known cost rather than a guess.
 */
export const MEDIA = ['web', 'video', 'graphic'] as const;

export type Medium = (typeof MEDIA)[number];

/** The Medium `theme.css` and the `@theme` block carry. Exactly one, per ADR 0004. */
export const CSS_MEDIUM: Medium = 'web';

/**
 * A type step. `size` and `lineHeight` travel together because pinning a font
 * size without its leading is what let a badge inherit an article's unitless
 * 1.5 — recorded in `Button.tsx` and the reason an arbitrary size appears there
 * rather than `text-xs`.
 *
 * Units are the Medium's own: CSS `rem` on `web`, frame-relative `px` on
 * `video`, `viewBox` units on `graphic`. A number here means "in this Medium's
 * unit", which is why the field is a number and not a string.
 */
interface TypeStep {
  readonly size: number;
  readonly lineHeight: number;
}

/** The type scale's steps, smallest first. Named, not indexed, so a step can be removed. */
type TypeStepName = 'caption' | 'body' | 'lead' | 'title' | 'display' | 'hero';

/**
 * The control-height steps, smallest first (ADR 0011): `xs` 28px, `sm` 32px,
 * `md` 40px, `lg` 48px at the `web` Medium, border included. Every inline
 * control — `Button`, `Input`, `Select`, `FilterBar`, `Pagination`,
 * `TimeRangePicker` — takes the same four, so controls that share a line share
 * a size.
 */
export const CONTROL_SIZES = ['xs', 'sm', 'md', 'lg'] as const;

export type ControlSize = (typeof CONTROL_SIZES)[number];

/**
 * The attribute a container declares a control step with (ADR 0012). Every
 * control inside it given no `size` takes that step; the nearest declaration
 * wins. Named for the scale it selects from, not bare `data-size`: `size`
 * already means unrelated things on `Avatar`, `Spinner` and `NerdIcon`.
 */
export const CONTROL_SIZE_ATTRIBUTE = 'data-control-size';

/** How close together a reader can have a page. `standard` is as it was drawn. */
export const READER_DENSITIES = ['compact', 'standard', 'roomy'] as const;

export type ReaderDensity = (typeof READER_DENSITIES)[number];

/**
 * What a reader's text size adds to every size of text, in rem. The same for
 * all of them, so the smallest gains the most and a title still fits a phone.
 * A control has room for it at every density.
 */
export const READER_TEXT_BOOST = { standard: 0, large: 0.125, larger: 0.25 } as const;

export type ReaderText = keyof typeof READER_TEXT_BOOST;

/**
 * The step whose space a control has at a density (ADR 0018): the one below its
 * own, its own, or the one above. The ends of the scale stay where they are.
 */
export function stepAtDensity(size: ControlSize, density: ReaderDensity): ControlSize {
  const at = CONTROL_SIZES.indexOf(size) + READER_DENSITIES.indexOf(density) - 1;
  return CONTROL_SIZES[Math.min(Math.max(at, 0), CONTROL_SIZES.length - 1)]!;
}

/** One step of the control scale. Every field is in the Medium's own unit. */
interface ControlStep {
  /** The border box, edge included. */
  readonly height: number;
  /** Padding at the start and end of the control's content. */
  readonly inset: number;
  /** Font size of the control's text. */
  readonly size: number;
  /** Line height of that text, absolute rather than a ratio. */
  readonly leading: number;
  /** The side of a glyph drawn in the control — an icon, a chevron. */
  readonly glyph: number;
  /**
   * The space between two items on a line of this step, and between two lines of
   * it in a column — a step of this Medium's own spacing scale (ADR 0012). A row
   * of `md` controls is `md`'s gap apart unless its container says another step.
   */
  readonly gap: number;
}

/** Motion. `graphic` has no time base, so its durations are zero rather than absent. */
interface Motion {
  /** Milliseconds on `web` (wall clock); frames on `video` (frame clock). */
  readonly instant: number;
  readonly quick: number;
  readonly considered: number;
  /** A CSS easing function on `web`; the same curve as a name elsewhere. */
  readonly easing: string;
}

/**
 * Every geometric and temporal value a Medium must answer.
 *
 * Adding a field here is a compile error in all three Media until each one
 * answers it — the property a bare record cannot provide, and the same
 * discipline `LevelDefinition` keeps for colour.
 */
export interface MediumDefinition {
  readonly label: string;
  readonly description: string;

  /**
   * The unit a number in this definition is measured in. Documentation rather
   * than arithmetic: nothing multiplies by it, but a reader of an emitted
   * artifact needs to know whether `4` is a CSS pixel or a frame pixel.
   */
  readonly unit: 'rem' | 'px' | 'viewBox';

  /** Spacing scale, in this Medium's unit. The brutalist grid is a 4-step. */
  readonly spacing: readonly number[];

  readonly type: Readonly<Record<TypeStepName, TypeStep>>;

  /** Font weights this Medium uses. Brutalism leans on 700/900, not 400/500. */
  readonly weight: Readonly<Record<'regular' | 'bold' | 'black', number>>;

  /**
   * Border width. The load-bearing weight is 2 on `web` — edges are drawn, not
   * implied — and a video frame needs more to survive compression.
   */
  readonly borderWidth: Readonly<Record<'hairline' | 'edge' | 'heavy', number>>;

  /**
   * Hard offset shadows. Three steps, and no blur field: a blurred shadow is a
   * different design language, so its absence is the decision.
   */
  readonly shadowOffset: Readonly<Record<'sm' | 'md' | 'lg', number>>;

  /**
   * Radius. Zero is a value on this scale, not the absence of one — which is
   * what makes `src/styles.css`'s `border-radius: 0px !important` a reset that
   * reaches the whole consumer document (#54) rather than a token.
   */
  readonly radius: Readonly<Record<'none' | 'soft', number>>;

  readonly motion: Motion;

  /** Stacking layers. A `graphic` has no stacking context to speak of. */
  readonly layer: Readonly<Record<'base' | 'raised' | 'overlay' | 'top', number>>;

  /** Focus-ring geometry. The colour is a Level's business, the width is this one's. */
  readonly focusRing: Readonly<Record<'width' | 'offset', number>>;

  /**
   * The control-height scale: one set of steps every inline control shares —
   * `Button`, `Input`, `Select`, `FilterBar`, `Pagination`, `TimeRangePicker`
   * — so two of them on one line are the same height and share a centre line.
   * See `docs/adr/0011-one-control-height-scale.md`.
   *
   * `height` is the border box, the edge included. `leading` is an absolute
   * line height in this Medium's unit rather than `TypeStep`'s unitless ratio,
   * because a control's line box is fixed inside a fixed height: what has to
   * hold is `leading + 2 × borderWidth.edge ≤ height`, which `media.test.ts`
   * asserts, and that comparison needs one unit.
   */
  readonly control: Readonly<Record<ControlSize, ControlStep>>;

  /**
   * The contrast floor a Gate enforces *for this Medium*.
   *
   * The asymmetry ADR 0004 says is most likely to be got wrong later: colour
   * values do not vary by Medium, but the floors they must clear do. A
   * projected frame, a compression-damaged video and an unantialiased terminal
   * cell are not the browser's legibility problem.
   *
   * `web` restates the numbers already in `MINIMUM_RATIO`, so nothing moves on
   * merge; the other two are stricter because they have to be.
   */
  readonly contrastFloor: Readonly<Record<'role' | 'hue' | 'hueBright', number>>;
}

/**
 * The three Media.
 *
 * `web`'s values are the ones already shipping — the 4px grid, the 2px edge,
 * the 2/4/6 offset shadows, zero radius — read out of the components rather
 * than chosen here, so declaring them changes no rendering.
 */
export const MEDIA_DEFINITIONS: Readonly<Record<Medium, MediumDefinition>> = {
  web: {
    label: 'Web',
    description: 'CSS pixels, reflowing, user-zoomable. Wall clock.',
    unit: 'rem',
    spacing: [0, 0.25, 0.5, 0.75, 1, 1.5, 2, 3, 4, 6, 8],
    type: {
      // 13px: Barlow is as tall here as Inter was at 12, and nothing people read is set smaller.
      caption: { size: 0.8125, lineHeight: 1.4 },
      body: { size: 1, lineHeight: 1.6 },
      lead: { size: 1.125, lineHeight: 1.55 },
      title: { size: 1.5, lineHeight: 1.2 },
      display: { size: 2.25, lineHeight: 1.05 },
      hero: { size: 3, lineHeight: 0.95 },
    },
    weight: { regular: 400, bold: 700, black: 900 },
    borderWidth: { hairline: 1, edge: 2, heavy: 4 },
    shadowOffset: { sm: 2, md: 4, lg: 6 },
    radius: { none: 0, soft: 0 },
    motion: { instant: 0, quick: 150, considered: 300, easing: 'cubic-bezier(0.4, 0, 0.2, 1)' },
    layer: { base: 0, raised: 10, overlay: 100, top: 1000 },
    focusRing: { width: 2, offset: 2 },
    contrastFloor: { role: 4.5, hue: 5.5, hueBright: 4.5 },
    // 28 / 32 / 40 / 48px, all on the 4px grid. `sm` and `md` are the squares
    // the icon buttons already were (32 and 40), and the type steps are the
    // ones `Button` already wore at each size, so its labels do not change.
    control: {
      // The gap is the step's inset less 4px: 4 / 8 / 12 / 16, `space-1` to `space-4`.
      xs: { height: 1.75, inset: 0.5, size: 0.8125, leading: 1, glyph: 0.75, gap: 0.25 },
      sm: { height: 2, inset: 0.75, size: 0.875, leading: 1.25, glyph: 0.875, gap: 0.5 },
      md: { height: 2.5, inset: 1, size: 1, leading: 1.5, glyph: 1, gap: 0.75 },
      lg: { height: 3, inset: 1.25, size: 1.125, leading: 1.75, glyph: 1.25, gap: 1 },
    },
  },

  video: {
    label: 'Video',
    description: 'A fixed 1920×1080 frame. No reflow, no zoom. Frame clock.',
    unit: 'px',
    // A 1080p frame is read at distance and often at half scale in a PR player,
    // so the grid is coarser and the smallest step is larger than the web's.
    spacing: [0, 8, 16, 24, 32, 48, 64, 96, 128, 192, 256],
    // The evaluation's note, in numbers: "the type scale a 1080p frame needs
    // and a 16px web page does not". Nothing here is the web's scale scaled.
    type: {
      caption: { size: 24, lineHeight: 1.35 },
      body: { size: 32, lineHeight: 1.5 },
      lead: { size: 40, lineHeight: 1.45 },
      title: { size: 56, lineHeight: 1.15 },
      display: { size: 88, lineHeight: 1.05 },
      hero: { size: 128, lineHeight: 0.95 },
    },
    weight: { regular: 500, bold: 700, black: 900 },
    // Compression eats a 2px edge. 4 is the thinnest line that survives a
    // re-encode intact, which is why this is not the web's number.
    borderWidth: { hairline: 2, edge: 4, heavy: 8 },
    shadowOffset: { sm: 6, md: 12, lg: 18 },
    radius: { none: 0, soft: 0 },
    // Frames, not milliseconds. At 30fps `quick` is 5 frames. Durations must be
    // whole frames or a render lands mid-transition and the still is a smear —
    // which is what the web's wall-clock transitions do in a video.
    motion: { instant: 0, quick: 5, considered: 12, easing: 'easeInOutCubic' },
    layer: { base: 0, raised: 10, overlay: 100, top: 1000 },
    focusRing: { width: 4, offset: 4 },
    // A projected or compressed frame loses local contrast, so every floor
    // rises. This is the per-Medium indexing ADR 0004 calls for.
    contrastFloor: { role: 5.5, hue: 7, hueBright: 5.5 },
    // On the frame's 8px grid, sized against its own type and its 4px edge.
    control: {
      xs: { height: 56, inset: 16, size: 24, leading: 32, glyph: 24, gap: 8 },
      sm: { height: 64, inset: 24, size: 28, leading: 36, glyph: 28, gap: 16 },
      md: { height: 80, inset: 32, size: 32, leading: 44, glyph: 32, gap: 24 },
      lg: { height: 96, inset: 40, size: 40, leading: 52, glyph: 40, gap: 32 },
    },
  },

  graphic: {
    label: 'Graphic',
    description: 'A fixed viewBox. No reflow. No time base at all.',
    unit: 'viewBox',
    spacing: [0, 2, 4, 8, 12, 16, 24, 32, 48, 64, 96],
    type: {
      caption: { size: 8, lineHeight: 1.3 },
      body: { size: 12, lineHeight: 1.4 },
      lead: { size: 14, lineHeight: 1.4 },
      title: { size: 20, lineHeight: 1.2 },
      display: { size: 32, lineHeight: 1.05 },
      hero: { size: 48, lineHeight: 1 },
    },
    weight: { regular: 400, bold: 700, black: 900 },
    // A stroke in viewBox units scales with the drawing, so 1 is a real
    // hairline here rather than a sub-pixel risk.
    borderWidth: { hairline: 0.5, edge: 1, heavy: 2 },
    shadowOffset: { sm: 1, md: 2, lg: 3 },
    radius: { none: 0, soft: 0 },
    // No time base. Zero rather than absent, so `Record<Medium, T>` stays
    // total and a caller cannot forget to handle this Medium.
    motion: { instant: 0, quick: 0, considered: 0, easing: 'none' },
    layer: { base: 0, raised: 1, overlay: 2, top: 3 },
    focusRing: { width: 1, offset: 1 },
    // A diagram is often reproduced in print or at thumbnail size, and unlike
    // a video it cannot rely on motion to carry meaning.
    contrastFloor: { role: 5.5, hue: 7, hueBright: 5.5 },
    control: {
      xs: { height: 14, inset: 4, size: 6, leading: 8, glyph: 6, gap: 2 },
      sm: { height: 16, inset: 6, size: 7, leading: 9, glyph: 7, gap: 4 },
      md: { height: 20, inset: 8, size: 8, leading: 10, glyph: 8, gap: 8 },
      lg: { height: 24, inset: 10, size: 9, leading: 12, glyph: 10, gap: 12 },
    },
  },
};

/**
 * The looping animations the feedback primitives wear — `Spinner`, `Skeleton`
 * and indeterminate `Progress` — as `--animate-ds-<name>` tokens (#302).
 *
 * Each one splits across the two variance classes this file already knows:
 *
 * - its **period** is time, so it is a multiple of the Medium's `considered`
 *   duration rather than a literal. A spinner is not a 300ms interaction, but
 *   its period should still move when the Medium's time base does; `900ms`
 *   would throw that away. The generator writes it as
 *   `calc(var(--ds-duration-considered) * N)`, so it follows `theme.css`'s one
 *   Medium without a second number being authored.
 * - its **keyframe** is a shape, and is the same on every Level and in every
 *   Medium — invariant, declared once, the way `FIXED_COLOURS` is for colour.
 *
 * They were declared in `styles.css` from 0.10.0 on the argument that a
 * keyframe is "not a value on either axis". The consequence was that a
 * consumer on the documented contract — `tailwindcss` then `theme.css`, no
 * `styles.css` — got `animate-ds-spin` in the compiled components and no theme
 * variable to back it, so Tailwind emitted nothing and all three stood still.
 * A utility a component writes is part of the token surface, whatever axis its
 * parts sit on, so it is generated into `theme.css` from here.
 *
 * `spin-slow` is the `prefers-reduced-motion` partner of `spin`, not a
 * decorative alternative: a stopped spinner says "hung", which is the opposite
 * of the thing being communicated, so the rotation survives the preference and
 * its speed does not. `pulse` is what `Skeleton` drops to instead — it changes
 * no geometry, only opacity — and under the preference even that stops. The
 * preference itself is applied at the call site (`motion-reduce:`), not here.
 *
 * `linear` on the rotation is deliberate and is not a missing token: an eased
 * loop accelerates and decelerates once per revolution, which reads as a
 * stutter rather than as work in progress. The two with a beginning and an end
 * take the Medium's easing.
 *
 * `step` is the quadrant `Spinner` draws (`DESIGN.md` §8): four positions held
 * for one `considered` each and jumped between, so `steps` is its easing. Motion
 * steps rather than glides, which is the time-domain form of zero radius.
 * `step-slow` is its reduced-motion partner, a third of the speed, never
 * stopped. `spin` and `spin-slow` no longer draw any component and stay only
 * because `theme.css` is a consumer contract; §8 names them for retirement.
 *
 * `march` is indeterminate `Progress`: a third of the track, a cell, jumping
 * through the track's three cells, one per `considered`. A terminal's
 * `[■  ] [ ■ ] [  ■]`, stepped rather than swept. `march-slow` is its
 * reduced-motion partner, a third of the speed and never stopped, because
 * there the motion is the message.
 *
 * `blink` is `Skeleton` and the live `FreshnessIndicator` dot: lit for two
 * `considered`, dimmed for two. Two held states and
 * a jump, never a fade. Under reduced motion it is removed at the call site,
 * because a placeholder's geometry already says what is coming (§8: motion
 * that carries no information is removed outright).
 *
 * `pulse` and `track`, the eased loops those three wore before §8, no longer
 * draw any component and stay only because `theme.css` is a consumer contract.
 */
export interface Loop {
  /** Which entry of `LOOP_KEYFRAMES` it runs. Two loops may share one shape. */
  readonly keyframes: LoopKeyframesName;
  /** The period, as a multiple of the Medium's `motion.considered`. */
  readonly periods: number;
  /** `linear`, the Medium's own `motion.easing`, or `steps`: hold each keyframe, then jump. */
  readonly easing: 'linear' | 'medium' | 'steps';
}

export type LoopKeyframesName = 'spin' | 'pulse' | 'track' | 'quadrant' | 'march' | 'blink';

/** A keyframe as selector → declarations. Emitted as `@keyframes ds-<name>`. */
export type Keyframes = Readonly<Record<string, Readonly<Record<string, string>>>>;

export const LOOP_KEYFRAMES: Readonly<Record<LoopKeyframesName, Keyframes>> = {
  spin: { to: { transform: 'rotate(360deg)' } },
  pulse: { '0%, 100%': { opacity: '1' }, '50%': { opacity: '0.45' } },
  // The indeterminate progress sweep. The indicator is a third of the track,
  // so `-100%` starts it fully off the leading edge and `400%` carries it
  // fully past the trailing one.
  track: { '0%': { transform: 'translateX(-100%)' }, '100%': { transform: 'translateX(400%)' } },
  // One quarter of a square, clockwise round its four positions. The quarter is
  // half the box on each side, so 100% of its own size is one position.
  quadrant: {
    '0%, 100%': { transform: 'translate(0, 0)' },
    '25%': { transform: 'translate(100%, 0)' },
    '50%': { transform: 'translate(100%, 100%)' },
    '75%': { transform: 'translate(0, 100%)' },
  },
  // A cell a third of the track wide, through the track's three cells. Each
  // keyframe is held until the next (`steps`), so each cell shows for a third.
  march: {
    '0%': { transform: 'translateX(0)' },
    '33.333%': { transform: 'translateX(100%)' },
    '66.667%, 100%': { transform: 'translateX(200%)' },
  },
  // Lit, then dimmed, each held for half the period: a cursor's blink.
  blink: { '0%': { opacity: '1' }, '50%, 100%': { opacity: '0.45' } },
};

export const LOOPS: Readonly<Record<'spin' | 'spin-slow' | 'pulse' | 'track' | 'step' | 'step-slow' | 'march' | 'march-slow' | 'blink', Loop>> = {
  spin: { keyframes: 'spin', periods: 3, easing: 'linear' },
  'spin-slow': { keyframes: 'spin', periods: 9, easing: 'linear' },
  pulse: { keyframes: 'pulse', periods: 4, easing: 'medium' },
  track: { keyframes: 'track', periods: 5, easing: 'medium' },
  step: { keyframes: 'quadrant', periods: 4, easing: 'steps' },
  'step-slow': { keyframes: 'quadrant', periods: 12, easing: 'steps' },
  march: { keyframes: 'march', periods: 3, easing: 'steps' },
  'march-slow': { keyframes: 'march', periods: 9, easing: 'steps' },
  blink: { keyframes: 'blink', periods: 4, easing: 'steps' },
};

/** Type guard for a Medium arriving from an emitter flag or an env var. */
export function isMedium(value: unknown): value is Medium {
  return typeof value === 'string' && (MEDIA as readonly string[]).includes(value);
}
