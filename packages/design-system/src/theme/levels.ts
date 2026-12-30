/**
 * The theme ladder — the single place a level name or a level's colour is written.
 *
 * Everything else in the system derives from this file: the CSS in
 * `theme.generated.css`, the runtime provider, the Storybook toolbar, the
 * walkthrough matrix, and the contrast gate. Adding a level here is a type
 * error everywhere it has not been handled; adding a *role* is a type error in
 * every level at once. That is the guarantee — not a convention.
 *
 * ## Why a ladder and not a polarity, at two levels
 *
 * The ladder ran to four rungs — `midnight`, `dim`, `bright`, `white` — on the
 * argument that two themes can share a polarity and still want different
 * grounds. That argument was sound; the assumption under it was not. Nothing
 * consumed the fourth rung and nothing reached the second, so three of the four
 * were paid for and never collected. The pair is `slate`, which
 * was `midnight` until its ground stopped being one, and `sketch`.
 *
 * Polarity nevertheless stays a *declared property of a level* rather than the
 * axis, and this is worth stating because the collapse is usually assumed to
 * end it. It does not, because **neither level is named for its polarity**:
 * `slate` has polarity `dark`, `sketch` has polarity `light`. So
 * {@link SYSTEM_LEVEL} still has a real job — mapping two media states onto two
 * names that are neither of them — and a `Record<Polarity, T>` remains a
 * different type from a `Record<ThemeLevel, T>`. Had the levels been called
 * `dark` and `light` the two would have collapsed into one thing and polarity
 * could have gone with them.
 *
 * Both polarity variants therefore survive: `dark:` and `light:` each span a
 * polarity rather than naming a level, so neither collides with a level
 * variant. `slate` names a ground; `sketch` names a surface and a way of
 * drawing on it. Neither is a synonym for its polarity, which is the property
 * that keeps a third level cheap.
 *
 * ## Why every value is a literal
 *
 * The previous token layer derived surfaces, text and borders from two poles
 * with `color-mix()` percentages. Percentages tuned against near-black do not
 * hold at the light end — `border-subtle` at 28% is a visible hairline on
 * black and invisible on paper. Literals also make the ladder *checkable*:
 * `pnpm check:contrast` can compute every text-on-surface ratio without a
 * browser — 386 pairs, 193 per Level, including every Hue against every
 * ground, which is what makes hand-tuned literals sustainable rather than
 * twenty times the manual review. Stated per Level deliberately: 440 was
 * written here in the commit that collapsed four Levels to two, so the total
 * was stale the moment it was typed.
 *
 * The one exception is `surface.overlay`, which is a scrim and needs alpha.
 */

import type { BorderTone, Delta, DeltaGround, Emphasis, FilledIntent, Hue, HueRef, Intent, Surface, Syntax, SyntaxHueRef, TextTone } from '../lib/theme';

/**
 * The ladder, ordered from darkest to lightest. Order is meaningful: it is what
 * `cycleLevel` steps through and what the Storybook toolbar and walkthrough
 * matrix render in.
 */
export const THEME_LEVELS = ['slate', 'sketch'] as const;

/** A level of the ladder. */
export type ThemeLevel = (typeof THEME_LEVELS)[number];

/**
 * Whether a level reads as dark-on-light or light-on-dark. Declared per level
 * rather than inferred, because it drives things a luminance calculation should
 * not silently decide: the `color-scheme` property (which controls native form
 * controls, scrollbars and the caret), the `dark:`/`light:` Tailwind variants,
 * and the `prefers-color-scheme` mapping.
 */
export type Polarity = 'dark' | 'light';

/**
 * The three colours that do **not** vary by level.
 *
 * Every other colour in this module is declared once per level and swaps with
 * it. These do not, and that invariance is the whole point: `#ffffff` means
 * *white*, not "whatever this level calls its lightest ground". The
 * `--color-black` / `--color-white` compat aliases are the counter-example —
 * they track `surface.base` and `text.primary`, so `--color-black` resolves to
 * `#ffffff` on the `white` level. A token named for an appearance, holding the
 * opposite appearance.
 *
 * Use these when true black or true white is genuinely meant: a print surface,
 * an SVG fill, a scrim. Not as a page ground — that is `surface.base`.
 */
export const FIXED_COLOURS = {
  black: '#000000',
  white: '#ffffff',
  transparent: 'transparent',
} as const;

export type FixedColour = keyof typeof FIXED_COLOURS;

/**
 * The Hue vocabulary, in wheel order starting at red.
 *
 * Ten is the ceiling, not a comfortable middle: the tightest pair already sits
 * at deltaE 0.049 on the light levels, and an eleventh candidate was dropped
 * during derivation for landing 13 degrees from the measured blue at deltaE
 * 0.024. Adding one means checking the separation gate, not just this array.
 */
export const PALETTE_HUES = [
  'red',
  'orange',
  'yellow',
  'green',
  'teal',
  'cyan',
  'blue',
  'violet',
  'magenta',
  'pink',
] as const satisfies readonly Hue[];

/**
 * Every colour a level must define. Adding a field here is a compile error in
 * all four levels until each one answers it — the property that a bare string
 * union cannot provide.
 */
export interface LevelDefinition {
  /**
   * The name people read, in a theme menu, the Storybook toolbar and the reports. Print this, never the id: `slate` is
   * shown as Slate.
   */
  readonly label: string;
  /** One line on what the level is for. Rendered in the sandbox. */
  readonly description: string;
  readonly polarity: Polarity;
  readonly surface: Readonly<Record<Surface, string>>;
  readonly text: Readonly<Record<TextTone, string>>;
  readonly border: Readonly<Record<BorderTone, string>>;
  readonly accent: Readonly<Record<Emphasis, string>>;
  readonly intent: Readonly<Record<Intent, string>>;
  /**
   * Change, as a comparison reports it: a line or record added, removed, or
   * moved. Separate from `intent` on purpose. An added line is not a success
   * and a removed one is not a danger; whether a change is acceptable is a
   * policy's call, and a renderer that paints it green or red has made that
   * call for the reader. The two groups may share a Hue, as `added` and
   * `intent.success` do, or `removed` and `intent.danger`, without sharing a
   * meaning: the Role a renderer asks for says which job the colour is doing.
   */
  readonly delta: Readonly<Record<Delta, string>>;
  /**
   * The grounds a diff paints behind changed rows, and behind a hunk header.
   * Literal tints rather than `color-mix()` for the reason given in the
   * module header. `text.primary` and the matching `delta` role must both
   * clear the text floor on each, which `check:contrast` asserts.
   */
  readonly deltaGround: Readonly<Record<DeltaGround, string>>;
  /** Source code, by what each token is. See {@link Syntax}. */
  readonly syntax: Readonly<Record<Syntax, string>>;
  /** Which Hue each {@link Syntax} Role takes. */
  readonly syntaxHue: Readonly<Record<Syntax, SyntaxHueRef>>;
  /** What a code block is drawn on. Not a step of `surface`: it is recessed on one Level and a white sheet on the other. */
  readonly codeGround: string;
  /**
   * DECISION (owner, 2026-12, DESIGN.md §6): warning and danger are drawn as a
   * ground with their word on it, not as an ink. `statusGround` is the fill,
   * `statusInk` the text on it; `check:contrast` measures each pair. Danger's
   * ground is `intent.danger` on every Level. Warning's is `intent.warning` on
   * `slate`; on `sketch` it is a highlighter amber, because Sketch's warning
   * ink is a dark olive that reads as dirt when filled.
   */
  readonly statusGround: Readonly<Record<FilledIntent, string>>;
  /** The ink printed on each {@link LevelDefinition.statusGround}. */
  readonly statusInk: Readonly<Record<FilledIntent, string>>;
  /**
   * The Hue vocabulary — appearance, not job. Declared *below* the Roles above
   * and referenced by them, never derived from them. Only a Target with no
   * notion of jobs addresses these: a terminal's sixteen ANSI slots, half a
   * JetBrains scheme, a generated diagram needing N distinguishable colours.
   *
   * Every entry clears 5.5:1 against the tightest of this level's three
   * grounds — above WCAG AA, so an editor still has room to tint the ground
   * behind it. `bright` fills the upper eight ANSI slots at a 4.5:1 floor,
   * since those carry emphasis rather than body text.
   */
  readonly palette: Readonly<Record<Hue, string>>;
  /** The `bright` half of each Hue. ANSI's upper eight, and nothing else yet. */
  readonly paletteBright: Readonly<Record<Hue, string>>;
  /**
   * Which Hue each Role is. **The declared lookup ADR 0001 requires.**
   *
   * The ADR rejects deriving this by inspecting hex — ambiguous when two Roles
   * share a value, lossy when no Hue sits on a Role's. So it is declared, and
   * `check:contrast` asserts the Role's value actually equals the Hue's. That
   * assertion is the point: without it the two vocabularies drift silently,
   * which is the failure the ADR's rejected "both, independently declared"
   * option was rejected for — and which this repo shipped for exactly one
   * commit, with two pinks on `slate` 0.036 apart.
   */
  readonly accentHue: Readonly<Record<Emphasis, HueRef>>;
  /** As `accentHue`, for the meaning Roles. */
  readonly intentHue: Readonly<Record<Intent, HueRef>>;
  /** As `accentHue`, for the change Roles. */
  readonly deltaHue: Readonly<Record<Delta, HueRef>>;
  /** Colour of the hard offset shadows. Normally tracks `border.strong`. */
  readonly shadow: string;
}

/**
 * Surfaces do not move in the same direction on every level, and that is the
 * point of declaring them.
 *
 * On the dark levels a raised card sits *above* the page and so lightens. On
 * `bright` — a warm desk with paper on it — a raised card is a fresh white
 * sheet, so it also lightens, but past the ground rather than away from black.
 * On `white` there is nowhere lighter to go, so elevation is carried by the
 * hard border and shadow while the panel itself takes a faint cool grey. A
 * single derived formula cannot express those three behaviours; four literal
 * ramps can.
 */
export const LEVELS: Readonly<Record<ThemeLevel, LevelDefinition>> = {
  slate: {
    label: 'Slate',
    description: 'Coloured chalk on slate. The dark half of the pair.',
    polarity: 'dark',
    surface: {
      // DECISION (owner, 2026-12): on this Level elevation is carried by tone
      // first. A raised surface is visibly lighter than the page, and the
      // offset shadow is darker than the surface that casts it. `sketch` keeps
      // elevation in the shadow. Do not point `shadow` back at the ink.
      //
      // DECISION (owner, 2026-12): the ground is slate, a cool grey, and not
      // indigo. Was #12121f. The accents did not move: on indigo they read as
      // light on a screen, on slate as chalk.
      base: '#1e2428',
      // 1.2:1 on the page: on this Level the tone carries elevation, and the
      // shadow follows it.
      raised: '#2a3237',
      sunken: '#171c20',
      overlay: 'rgba(23, 28, 32, 0.82)',
    },
    text: {
      // Was #ffffff, 19.6:1. The floor has no ceiling, but pure white on
      // near-black blooms; off-white is 12.2:1 and the steps below follow it.
      primary: '#e4e4e7',
      secondary: '#b9b9bf',
      // Was #8b8ba3: 5.90:1, but APCA Lc -41, the weakest text pair in the
      // system. WCAG 2 overrates light-on-dark. Lifted again with the ground,
      // to hold 4.5:1 on `raised`.
      muted: '#9a9aa1',
      inverse: '#1e2428',
    },
    border: {
      // Was the ink itself, so the frame round every cell was the brightest
      // thing on the screen. 4.4:1: clear on every control, under the text.
      strong: '#818c92',
      // Was #9d9db4, the same colour as muted text. Now the least that clears
      // 3:1 on `raised`, because chips and small controls are outlined in it.
      default: '#737e84',
      // DECISION (owner, 2026-12): a plain divider is quiet, about 1.7:1 on the
      // page, and is drawn in this tone. A divider is not content.
      subtle: '#414b51',
    },
    accent: {
      primary: '#38c8e0', // palette.cyan
      secondary: '#ca95fe', // palette.violet
      // Was palette.pink, 0.080 from intent.danger. Magenta is 0.139 away.
      tertiary: '#ee92ea', // palette.magenta
      quiet: '#9999b0',
    },
    intent: {
      // One lightness band (OKLab L 0.75 to 0.79), so hue carries the meaning
      // and none of the four outshines the others. The neon green was L 0.87.
      info: '#38c8e0',
      success: '#68da78', // palette.green
      warning: '#dcb548', // palette.yellow
      danger: '#ff8585', // palette.red
    },
    delta: {
      added: '#68da78',
      removed: '#ff8585', // red, the same Hue as intent.danger, as on sketch
      // DECISION (owner, 2026-12): a move is neither good nor bad, so it has no
      // hue. It is drawn in text.secondary and told apart by its mark. Was
      // palette.violet, which is also syntax.keyword and accent.secondary, so a
      // keyword and a moved line were one colour.
      moved: '#b9b9bf', // text.secondary
    },
    deltaGround: {
      added: '#17321f',
      removed: '#3a2329',
      hunk: '#26303f',
    },
    // DECISION (owner, 2026-12): five hues, chosen for how code reads. They are
    // not toned down for colour blindness: a reader who needs that chooses it,
    // and gets the set in READER_COLORS below.
    syntax: {
      keyword: '#ca95fe', // palette.violet
      string: '#68da78', // palette.green
      constant: '#fe9b45', // palette.orange
      function: '#47c5ff', // palette.blue
      type: '#ff8bbf', // palette.pink
      comment: '#9a9aa1', // text.muted
      punctuation: '#b9b9bf', // text.secondary
    },
    syntaxHue: {
      keyword: 'violet',
      string: 'green',
      constant: 'orange',
      function: 'blue',
      type: 'pink',
      comment: 'neutral',
      punctuation: 'neutral',
    },
    codeGround: '#171c20', // surface.sunken
    // The levelled intents, filled, with the page's own ground as the ink.
    statusGround: {
      warning: '#dcb548', // intent.warning
      danger: '#ff8585', // intent.danger
    },
    statusInk: {
      warning: '#1e2428', // text.inverse
      danger: '#1e2428', // text.inverse
    },
    accentHue: {
      primary: 'cyan',
      secondary: 'violet',
      tertiary: 'magenta',
      quiet: 'neutral',
    },
    intentHue: {
      info: 'cyan',
      success: 'green',
      warning: 'yellow',
      danger: 'red',
    },
    deltaHue: {
      added: 'green',
      removed: 'red',
      moved: 'neutral',
    },
    palette: {
      red: '#ff8585', // 16deg — levelled from #ff586e
      orange: '#fe9b45', // 58deg — was #ff8c00, stronger than the hues beside it in code
      yellow: '#dcb548', // 92deg — levelled from #facc15 (brand)
      green: '#68da78', // 142deg — levelled from #39ff14 (brand)
      teal: '#34d399', // 163deg — kept — 364 commits
      cyan: '#38c8e0', // 212deg — levelled from #22d3ee (brand)
      blue: '#47c5ff', // 233deg — was #38bdf8, a sky blue by heritage
      violet: '#ca95fe', // 306deg — was #b9a6ff, pale and near the text
      magenta: '#ee92ea', // 328deg — levelled from #ff1cff
      pink: '#ff8bbf', // 354deg — was #fd81bc; clears 5.5:1 on the slate `raised`
    },
    paletteBright: {
      red: '#ff939b',
      orange: '#ffba85',
      yellow: '#ffeaab',
      green: '#c0ffb8',
      teal: '#00f7ae',
      cyan: '#88ebff',
      blue: '#8cd7ff',
      violet: '#ddd4ff',
      magenta: '#ff88fd',
      pink: '#ff8ebe',
    },
    // Was #ffffff: an outline, not a shadow. Darker than what casts it; see
    // the decision at `surface.base`.
    shadow: '#0a0d0f',
  },

  sketch: {
    label: 'Sketch',
    description: 'Warm paper, pen ink and blue-grey pencil. The light half of the pair.',
    polarity: 'light',
    surface: {
      base: '#f5f3ec', // sketch paper
      raised: '#ffffff', // FIXED_COLOURS.white — a fresh sheet on the desk
      sunken: '#efeadf', // the binding ground: every value below is solved against this
      overlay: 'rgba(35, 38, 46, 0.72)',
    },
    text: {
      primary: '#23262e', // sketch ink
      secondary: '#33373f',
      // Blue-grey, like the ink: these greys were brown, at the same lightness. Darker
      // leaves muted too close to `secondary` for the two to read as two.
      muted: '#4b5767',
      inverse: '#f5f3ec',
    },
    border: {
      strong: '#23262e',
      default: '#778495',
      subtle: '#bdc4cc'
    },
    accent: {
      primary: '#1450d7', // palette.blue
      // Were palette.green and palette.red, which are intent.success and
      // intent.danger: a default Button painted in tertiary read as destructive.
      // An accent does not share a colour with success, warning or danger on
      // either Level. Violet and pink: neither is near green, and the nearest
      // status colour to either is 0.118 away.
      secondary: '#7719b6', // palette.violet
      tertiary: '#b4006c', // palette.pink
      quiet: '#576475',
    },
    intent: {
      info: '#1450d7',
      success: '#006b2e',
      // Was palette.orange, 0.100 from danger: brown beside red. Yellow is 0.187.
      warning: '#705a00', // palette.yellow
      danger: '#bd0010',
    },
    delta: {
      added: '#006b2e',
      removed: '#bd0010',
      moved: '#33373f', // text.secondary; see the decision on slate
    },
    deltaGround: {
      added: '#dcefdc',
      removed: '#f6dcd8',
      hunk: '#e7e2d4',
    },
    // The same five hues as slate, in pen.
    syntax: {
      keyword: '#7719b6', // palette.violet
      string: '#006b2e', // palette.green
      constant: '#974503', // palette.orange
      function: '#1450d7', // palette.blue
      type: '#b4006c', // palette.pink
      comment: '#4b5767', // text.muted
      punctuation: '#33373f', // text.secondary
    },
    syntaxHue: {
      keyword: 'violet',
      string: 'green',
      constant: 'orange',
      function: 'blue',
      type: 'pink',
      comment: 'neutral',
      punctuation: 'neutral',
    },
    // DECISION (owner, 2026-12): code is on a white sheet and prose stays on the
    // paper. Recessed cream dulled the pens.
    codeGround: '#ffffff', // surface.raised
    // A highlighter over pen ink: amber under the ordinary body ink, and the
    // danger red under white, so the two are drawn the same way.
    statusGround: {
      warning: '#f2c94c', // highlighter amber
      danger: '#bd0010', // intent.danger
    },
    statusInk: {
      warning: '#23262e', // text.primary
      danger: '#ffffff', // FIXED_COLOURS.white
    },
    accentHue: {
      primary: 'blue',
      secondary: 'violet',
      tertiary: 'pink',
      quiet: 'neutral',
    },
    intentHue: {
      info: 'blue',
      success: 'green',
      warning: 'yellow',
      danger: 'red',
    },
    deltaHue: {
      added: 'green',
      removed: 'red',
      moved: 'neutral',
    },
    palette: {
      red: '#bd0010', // 16deg — was #dc2626, 4.03:1 — failed WCAG AA
      orange: '#974503', // 58deg — was #9a4708, 5.34:1
      yellow: '#705a00', // 92deg — new — no light yellow was ever authored
      green: '#006b2e', // 142deg — was #15803d, 4.18:1 — failed
      teal: '#006859', // 163deg — new
      cyan: '#006675', // 212deg — new
      blue: '#1450d7', // 233deg — was #2563eb, 4.31:1 — failed
      violet: '#7719b6', // 307deg — was #7d00f4, a third stronger than any other pen
      magenta: '#a300ad', // 328deg — new
      pink: '#b4006c', // 354deg — new
    },
    paletteBright: {
      red: '#8f002a',
      orange: '#6c3700',
      yellow: '#534200',
      green: '#024f00',
      teal: '#004d34',
      cyan: '#004b56',
      blue: '#004e6d',
      violet: '#5b0a8a', // was #6000bd, 0.06 from blue with deuteranopia
      magenta: '#7f0080',
      pink: '#8a0052',
    },
    shadow: '#23262e',
  },
};

/** The colour sets a reader can choose instead of the standard one. */
export const READER_COLOR_SETS = ['red-green', 'blue-yellow', 'none'] as const;

export type ReaderColorSet = (typeof READER_COLOR_SETS)[number];

/**
 * What one reader set changes on one Level. Only the parts where colour is
 * doing the telling apart: code, and the two sides of a diff. Inks are named by
 * Hue. `syntaxInk` is for the reader whom no Hue on the Level serves.
 */
export interface ReaderColors {
  /** The Hue each code Role takes. `neutral` is the ordinary ink, and the weight and slant in `theme.css` do the work. */
  readonly syntaxHue: Readonly<Record<Exclude<Syntax, 'comment' | 'punctuation'>, SyntaxHueRef>>;
  /** An exact ink for a Role, in place of its Hue, where the Level's own shades sit too close for this reader. */
  readonly syntaxInk?: Readonly<Partial<Record<Exclude<Syntax, 'comment' | 'punctuation'>, string>>>;
  /** The Hue each change takes, where the standard red and green would merge. `neutral` is `text.secondary`. */
  readonly deltaHue?: Readonly<Record<Delta, HueRef>>;
  /** The tints to match. */
  readonly deltaGround?: Readonly<Pick<Record<DeltaGround, string>, 'added' | 'removed'>>;
}

const NO_COLOUR: ReaderColors = {
  syntaxHue: { keyword: 'neutral', string: 'neutral', constant: 'neutral', function: 'neutral', type: 'neutral' },
};

/**
 * DECISION (owner, 2026-12, ADR 0018): the standard colours are designed for how
 * they look, and a reader with a colour vision deficiency chooses one of these
 * in the page's settings. When the two pull apart, the set changes and the
 * standard does not, with an exact ink if the palette has none that works. Each set was searched for in the Level's own palette:
 * the five that stay furthest apart, from each other and from plain text, as
 * that reader sees them. `check:contrast` measures every set as it measures a
 * Level, and `auditReaderColors` holds the distances.
 *
 * `red-green` covers both protanopia and deuteranopia; `blue-yellow` is
 * tritanopia; `none` is achromatopsia, where no choice of hue can help.
 */
export const READER_COLORS: Readonly<Record<ThemeLevel, Readonly<Record<ReaderColorSet, ReaderColors>>>> = {
  slate: {
    'red-green': {
      syntaxHue: { keyword: 'violet', string: 'green', constant: 'orange', function: 'bright.yellow', type: 'bright.pink' },
      // The palette's orange is 0.055 from its green with deuteranopia.
      syntaxInk: { constant: '#ff8c00' },
      // Red and green are 0.04 apart with deuteranopia. Blue and orange are 0.28.
      deltaHue: { added: 'blue', removed: 'orange', moved: 'neutral' },
      deltaGround: { added: '#15304a', removed: '#40290f' },
    },
    'blue-yellow': {
      syntaxHue: { keyword: 'violet', string: 'bright.teal', constant: 'bright.orange', function: 'blue', type: 'red' },
    },
    none: NO_COLOUR,
  },
  sketch: {
    'red-green': {
      syntaxHue: { keyword: 'bright.violet', string: 'bright.teal', constant: 'yellow', function: 'blue', type: 'pink' },
      deltaHue: { added: 'blue', removed: 'orange', moved: 'neutral' },
      deltaGround: { added: '#d9e6fa', removed: '#f8e0c8' },
    },
    'blue-yellow': {
      syntaxHue: { keyword: 'bright.violet', string: 'bright.green', constant: 'yellow', function: 'blue', type: 'pink' },
    },
    none: NO_COLOUR,
  },
};

/** The level applied when nothing else has been chosen or persisted. */
export const DEFAULT_LEVEL: ThemeLevel = 'slate';

/**
 * Which level each OS colour-scheme preference maps to. `prefers-color-scheme`
 * is binary, so the ladder has to nominate a representative at each end; making
 * that an explicit constant means it can be changed in one place rather than
 * being an accident of ordering.
 */
export const SYSTEM_LEVEL: Readonly<Record<Polarity, ThemeLevel>> = {
  dark: 'slate',
  light: 'sketch',
};

/**
 * The weight running text is drawn at, by polarity — not by level.
 *
 * Light strokes on a dark ground spread optically and read heavier than they
 * are; dark strokes on a light ground do not, so one weight cannot look the
 * same at both ends. The type was tuned on `slate`, and on `sketch` body copy
 * read thin, most visibly on paper (#372). Same argument as `syntaxEmphasis`:
 * light grounds compress the usable luma band, so weight does work colour cannot.
 *
 * Keyed on Polarity because a Level carries colour and only colour (ADR 0004,
 * asserted in `media.test.ts`), and this is exactly the non-colour,
 * light-vs-dark property the polarity variants exist for. Emitted per level as
 * `--ds-ink-weight` and applied in `styles.css`'s base layer, so any weight
 * utility still wins. Barlow and JetBrains Mono come as static cuts, and both resolve
 * 450 to their 500.
 */
export const INK_WEIGHT: Readonly<Record<Polarity, number>> = {
  dark: 400,
  light: 450,
};

/** Type guard for values arriving from `localStorage`, URLs, or props. */
export function isThemeLevel(value: unknown): value is ThemeLevel {
  return typeof value === 'string' && (THEME_LEVELS as readonly string[]).includes(value);
}

/** The next level on the ladder, wrapping from the lightest back to the darkest. */
export function nextLevel(level: ThemeLevel): ThemeLevel {
  const index = THEME_LEVELS.indexOf(level);
  return THEME_LEVELS[(index + 1) % THEME_LEVELS.length]!;
}

/**
 * Exhaustiveness guard for `switch` statements over a level.
 *
 * Prefer a `Record<ThemeLevel, T>` where the branches are values — it is
 * checked without any call site remembering to add a default. Where control
 * flow genuinely has to branch, end the switch with `assertNever(level)` so
 * adding a fifth level fails the build instead of falling through.
 */
export function assertNever(value: never, message = 'Unhandled theme level'): never {
  throw new Error(`${message}: ${String(value)}`);
}
