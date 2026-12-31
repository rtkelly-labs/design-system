/**
 * Contrast arithmetic over the ladder.
 *
 * Every colour in `levels.ts` is a literal, so contrast can be computed as data
 * — no browser, no screenshot, no rendering. `pnpm check:contrast` walks every
 * level and fails CI on a violation, which is the thing that makes the ladder
 * maintainable: every level times every role pair is a matrix nobody eyeballs
 * reliably twice.
 *
 * The gate on default Levels (`slate`, `sketch`) is WCAG 2.1 relative
 * luminance. APCA is the better predictor of perceived contrast, but it is not
 * yet normative and its thresholds are not stable; WCAG ratios are what an
 * audit will be run against. So on default Levels APCA and text hierarchy are
 * computed alongside and reported, never gated — keeping the standard visual
 * craft free from extra perceptual constraints. It is reported because WCAG 2
 * overrates light text on a dark ground: slate's `text.muted` passed at
 * 5.90:1 while scoring Lc -41, the weakest text pair in the system (#372).
 *
 * Accessibility Mode (`data-a11y-contrast="high"` and the reader colour sets,
 * ADR 0018) is the reader's explicit contract for legible contrast: those
 * ladders gate WCAG floors, CVD colour separation, text-hierarchy monotonicity
 * (`primary >= secondary >= muted`), and perceptual APCA `|Lc|` floors.
 */

import type { Delta, DeltaGround, Emphasis, FilledIntent, Hue, Intent, Syntax, SyntaxHueRef, TextTone } from '../lib/theme';
import { READER_COLOR_SETS } from './levels.ts';
import type { LevelDefinition, ReaderColorSet, ThemeLevel } from './levels';
import { readerLadder } from './preferences.ts';

export interface Rgb {
  r: number;
  g: number;
  b: number;
  /** 0–1. Colours without an alpha channel parse as 1. */
  a: number;
}

const HEX = /^#([0-9a-f]{3,8})$/i;
// Digits can match in only one way, so a long value that is not a colour is refused as fast as a short one.
const NUMBER = String.raw`(\d+(?:\.\d+)?|\.\d+)`;
const RGB_COMMAS = new RegExp(String.raw`^rgba?\(\s*${NUMBER}\s*,\s*${NUMBER}\s*,\s*${NUMBER}(?:\s*,\s*${NUMBER})?\s*\)$`, 'i');
const RGB_SPACES = new RegExp(String.raw`^rgba?\(\s*${NUMBER}\s+${NUMBER}\s+${NUMBER}(?:\s*/\s*${NUMBER})?\s*\)$`, 'i');

/** Parse `#rgb`, `#rrggbb`, `#rrggbbaa`, `rgb()` and `rgba()`. */
export function parseColor(value: string): Rgb {
  const input = value.trim();

  const hex = HEX.exec(input);
  if (hex) {
    const digits = hex[1]!;
    const expand = (s: string) => Number.parseInt(s.length === 1 ? s + s : s, 16);
    if (digits.length === 3 || digits.length === 4) {
      return {
        r: expand(digits[0]!),
        g: expand(digits[1]!),
        b: expand(digits[2]!),
        a: digits.length === 4 ? expand(digits[3]!) / 255 : 1,
      };
    }
    if (digits.length === 6 || digits.length === 8) {
      return {
        r: expand(digits.slice(0, 2)),
        g: expand(digits.slice(2, 4)),
        b: expand(digits.slice(4, 6)),
        a: digits.length === 8 ? expand(digits.slice(6, 8)) / 255 : 1,
      };
    }
  }

  const fn = RGB_COMMAS.exec(input) ?? RGB_SPACES.exec(input);
  if (fn) {
    return {
      r: Number(fn[1]),
      g: Number(fn[2]),
      b: Number(fn[3]),
      a: fn[4] === undefined ? 1 : Number(fn[4]),
    };
  }

  throw new Error(`Unparseable colour: ${value}`);
}

/**
 * Flatten a possibly-translucent colour onto an opaque backdrop.
 *
 * Contrast is a property of what the eye receives, so a token with alpha has to
 * be composited before it can be measured. Without this step a scrim at 70%
 * would score against its own nominal colour and pass regardless of the surface
 * it actually sits on.
 */
export function composite(foreground: Rgb, backdrop: Rgb): Rgb {
  if (foreground.a >= 1) return foreground;
  const a = foreground.a;
  return {
    r: foreground.r * a + backdrop.r * (1 - a),
    g: foreground.g * a + backdrop.g * (1 - a),
    b: foreground.b * a + backdrop.b * (1 - a),
    a: 1,
  };
}

/** WCAG 2.1 relative luminance. */
export function relativeLuminance(color: Rgb): number {
  const channel = (value: number) => {
    const c = value / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(color.r) + 0.7152 * channel(color.g) + 0.0722 * channel(color.b);
}

/**
 * WCAG contrast ratio between two colours, 1–21.
 *
 * The foreground is composited onto the background first, so translucent
 * tokens are measured as they render.
 */
export function contrastRatio(foreground: string, background: string): number {
  const bg = parseColor(background);
  const fg = composite(parseColor(foreground), bg);
  const lighter = Math.max(relativeLuminance(fg), relativeLuminance(bg));
  const darker = Math.min(relativeLuminance(fg), relativeLuminance(bg));
  return (lighter + 0.05) / (darker + 0.05);
}

/**
 * APCA lightness contrast (Lc), per APCA-W3 0.0.98G — roughly -108 to 106.
 *
 * Signed by polarity: positive is dark text on a light ground, negative is
 * light on dark, and the magnitude is what compares across the two. Unlike a
 * WCAG ratio it is not symmetric, which is the point: the same pair of colours
 * reads differently depending on which one is the text.
 *
 * Constants are the published 0.0.98G set; the luminance is APCA's own simple
 * 2.4 power curve, not WCAG's piecewise one. Reported without gating on default
 * Levels; gated on Accessibility Mode ladders (ADR 0018) — see the module
 * comment.
 */
export function apcaContrast(foreground: string, background: string): number {
  const bg = parseColor(background);
  const fg = composite(parseColor(foreground), bg);
  const y = (c: Rgb) =>
    0.2126729 * (c.r / 255) ** 2.4 + 0.7151522 * (c.g / 255) ** 2.4 + 0.072175 * (c.b / 255) ** 2.4;
  const clamp = (lum: number) => (lum > 0.022 ? lum : lum + (0.022 - lum) ** 1.414);
  const text = clamp(y(fg));
  const ground = clamp(y(bg));
  if (Math.abs(ground - text) < 0.0005) return 0;
  if (ground > text) {
    const sapc = (ground ** 0.56 - text ** 0.57) * 1.14;
    return sapc < 0.1 ? 0 : (sapc - 0.027) * 100;
  }
  const sapc = (ground ** 0.65 - text ** 0.62) * 1.14;
  return sapc > -0.1 ? 0 : (sapc + 0.027) * 100;
}

/**
 * The bar each role has to clear, and why it differs.
 *
 * `text` and the accents clear WCAG AA for body copy, because they are read.
 * `borderStrong` and `borderDefault` clear the 3:1 non-text bar of WCAG 1.4.11,
 * because they are the load-bearing edges this system draws components with.
 * `borderSubtle` is a decorative divider — 1.4.11 does not cover it, so the bar
 * is only that it must be *visible* rather than accessible as a control.
 * Setting it to AA would force every hairline in the system to read as a rule.
 */
/**
 * The Hue vocabulary, in wheel order. Declared here rather than imported so the
 * gate stays runnable by `scripts/check-contrast.mjs` without a `.ts` import
 * extension — and `satisfies` still makes a missing or misspelled Hue a
 * compile error, which is the property that matters.
 */
/**
 * Above this, a colour declared `'neutral'` is not one. `accent.quiet` measures
 * 0.036 on `slate` and 0.027 on `sketch` — both warm or cool greys with a
 * deliberate tint, which is why the bar is not zero.
 */
export const MAXIMUM_NEUTRAL_CHROMA = 0.045;

export interface HueAgreementCheck {
  readonly level: ThemeLevel;
  readonly role: string;
  readonly declared: SyntaxHueRef;
  readonly value: string;
  /** The Hue's value, or null when the Role is declared `'neutral'`. */
  readonly expected: string | null;
  readonly passes: boolean;
  readonly detail: string;
}

/** OKLab coordinates `[L, a, b]` for any colour {@link parseColor} accepts. */
export function oklab(value: string): readonly [number, number, number] {
  const { r: rr, g: gg, b: bb } = parseColor(value);
  const decode = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  const r = decode(rr / 255);
  const g = decode(gg / 255);
  const b = decode(bb / 255);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

/** OKLab chroma. Only used to prove a `'neutral'` really is one. */
function oklabChroma(value: string): number {
  const [, a, b] = oklab(value);
  return Math.hypot(a, b);
}

const PALETTE_HUES_ORDER = [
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

export const MINIMUM_RATIO = {
  text: 4.5,
  /** `text.inverse` sits on an accent fill, not on a surface. */
  textInverse: 4.5,
  accent: 4.5,
  intent: 4.5,
  /**
   * A Hue, above WCAG AA deliberately. An editor draws selection, current-line,
   * find-match and diff backgrounds *behind* the same tokens, so a palette
   * solved to exactly 4.5:1 has no room left to tint the ground. At 4.5 the
   * light palette has one sRGB step of headroom; at 5.5 it has twenty-two.
   * See #78.
   */
  palette: 5.5,
  /**
   * These numbers are the **web** Medium's, and that indexing is the point.
   *
   * ADR 0004 names this the asymmetry most likely to be got wrong later:
   * *colour values do not vary by Medium, but the floors they must clear do.* A
   * projected 1080p frame, a compression-damaged video and an unantialiased
   * terminal cell are not the browser's legibility problem, and until now this
   * was one set of numbers for every surface the system emits to.
   *
   * `MEDIA_DEFINITIONS[medium].contrastFloor` carries the per-Medium values;
   * `auditContrast` takes a Medium and reads them. The constants here remain as
   * the web Medium's, so nothing moves on merge and a caller that does not care
   * about Media keeps working.
   */
  /** `bright` Hues carry emphasis, not body text, so AA is the right bar. */
  paletteBright: 4.5,
  borderStrong: 3,
  borderDefault: 3,
  borderSubtle: 1.4,
  /**
   * A modal's dialog against the scrimmed page behind it. Not an accessibility
   * threshold — an assertion that the scrim does the one job it exists for.
   */
  overlaySeparation: 3,
  /**
   * A selection device — the accent `fill` behind a chosen tab, or the 4px
   * accent `edge` beside it — against the surface it sits on. WCAG 1.4.11's
   * non-text bar: the device is a UI component boundary, not text.
   */
  stateDevice: 3,
} as const;

export interface ContrastCheck {
  level: ThemeLevel;
  /** e.g. `text.muted on surface.raised`. */
  pair: string;
  foreground: string;
  background: string;
  ratio: number;
  /** APCA Lc for the same pair. Reported without gating on default Levels; gated on Accessibility Mode ladders (ADR 0018). Null where the pair is a separation rather than a foreground on a ground. */
  apca: number | null;
  minimum: number;
  passes: boolean;
}

const READABLE_PAIR_PREFIXES = [
  'text.',
  'accent.',
  'intent.',
  'delta.',
  'syntax.',
  'diff ',
  'status mark:',
  'select.',
] as const;

/**
 * Whether a {@link ContrastCheck} represents readable text, code, status, or
 * role ink — as opposed to borders, raw palette swatches, or scrim separation.
 */
export function isReadableTextPair(check: Pick<ContrastCheck, 'pair' | 'apca'>): boolean {
  return check.apca !== null && READABLE_PAIR_PREFIXES.some((prefix) => check.pair.startsWith(prefix));
}

/**
 * Every pair worth asserting, for every level.
 *
 * Text, accents and intents are checked against `base`, `raised` *and*
 * `sunken`, because a component is free to sit on any of the three and a token
 * that only works on the page ground is a bug waiting for the first card.
 *
 * The ladder is passed in rather than imported so this module is pure colour
 * arithmetic over data — it can audit a consumer's own overrides, and it stays
 * runnable from a plain Node script with no bundler in the path.
 */
/**
 * Does every Role actually hold the value of the Hue it says it is?
 *
 * `check:contrast` cannot answer this, and that is not an oversight in it — a
 * Role and a Hue are both foregrounds, both clear their own floors, and a
 * mismatch between them is not a contrast fault. It is a *drift* fault, and it
 * is the one ADR 0001 rejects its third option over:
 *
 *   > the two sets then drift silently, and there is no arithmetic that can
 *   > catch a `palette.cyan` that no longer matches the `accent.primary` it is
 *   > supposed to be.
 *
 * This is that arithmetic. It exists because the repo shipped the fault: after
 * `palette` landed, `slate`'s `accent.tertiary` sat at `#ec4899` (5.12:1,
 * clearing the 4.5 Role floor) while `palette.pink` sat at `#f955a4` (5.90:1,
 * clearing the 5.5 Hue floor). Both gates passed. The two values are 0.036
 * apart in OKLab — indistinguishable, so no screenshot would have caught it
 * either.
 *
 * A Role declared `'neutral'` is asserted to *be* neutral rather than skipped,
 * because "declared as not-a-hue" and "quietly wrong" must not look the same.
 */
export function auditHueAgreement(
  ladder: Readonly<Record<ThemeLevel, LevelDefinition>>,
): HueAgreementCheck[] {
  const results: HueAgreementCheck[] = [];

  for (const level of Object.keys(ladder) as ThemeLevel[]) {
    const def = ladder[level];

    const check = (role: string, value: string, ref: SyntaxHueRef) => {
      if (ref === 'neutral') {
        const chroma = oklabChroma(value);
        results.push({
          level,
          role,
          declared: ref,
          value,
          expected: null,
          passes: chroma <= MAXIMUM_NEUTRAL_CHROMA,
          detail: `chroma ${chroma.toFixed(3)} (max ${MAXIMUM_NEUTRAL_CHROMA})`,
        });
        return;
      }
      const bright = ref.startsWith('bright.');
      const hue = (bright ? ref.slice('bright.'.length) : ref) as Hue;
      const expected = (bright ? def.paletteBright : def.palette)[hue];
      results.push({
        level,
        role,
        declared: ref,
        value,
        expected,
        passes: value.toLowerCase() === expected.toLowerCase(),
        detail: `palette.${ref} is ${expected}`,
      });
    };

    for (const [role, ref] of Object.entries(def.accentHue)) {
      check(`accent.${role}`, def.accent[role as Emphasis], ref);
    }
    for (const [role, ref] of Object.entries(def.intentHue)) {
      check(`intent.${role}`, def.intent[role as Intent], ref);
    }
    for (const [role, ref] of Object.entries(def.deltaHue)) {
      check(`delta.${role}`, def.delta[role as Delta], ref);
    }
    for (const [role, ref] of Object.entries(def.syntaxHue)) {
      check(`syntax.${role}`, def.syntax[role as Syntax], ref);
    }
  }

  return results;
}

/** The three floors a Medium supplies. See `MediumDefinition.contrastFloor`. */
export interface ContrastFloor {
  readonly role: number;
  readonly hue: number;
  readonly hueBright: number;
}

/** The web Medium's floors, restated so the default call is unchanged. */
export const WEB_FLOOR: ContrastFloor = {
  role: MINIMUM_RATIO.text,
  hue: MINIMUM_RATIO.palette,
  hueBright: MINIMUM_RATIO.paletteBright,
};

export function auditContrast(
  ladder: Readonly<Record<ThemeLevel, LevelDefinition>>,
  /**
   * The Medium's floors. Passed in rather than read from `media.ts`, because
   * this module has to stay importable by `scripts/check-contrast.mjs`, and a
   * runtime import there needs a `.ts` extension that `tsc` rejects. The script
   * owns the Medium; this module owns the arithmetic.
   */
  floor: ContrastFloor = WEB_FLOOR,
): ContrastCheck[] {
  const results: ContrastCheck[] = [];

  for (const [level, def] of Object.entries(ladder) as [ThemeLevel, LevelDefinition][]) {
    const grounds = [
      ['surface.base', def.surface.base],
      ['surface.raised', def.surface.raised],
      ['surface.sunken', def.surface.sunken],
    ] as const;

    const check = (pair: string, foreground: string, background: string, minimum: number) => {
      const ratio = contrastRatio(foreground, background);
      results.push({
        level,
        pair,
        foreground,
        background,
        ratio,
        apca: apcaContrast(foreground, background),
        minimum,
        passes: ratio >= minimum,
      });
    };

    for (const [groundName, ground] of grounds) {
      for (const tone of ['primary', 'secondary', 'muted'] as const satisfies readonly TextTone[]) {
        check(`text.${tone} on ${groundName}`, def.text[tone], ground, floor.role);
      }
      for (const tone of ['primary', 'secondary', 'tertiary', 'quiet'] as const satisfies readonly Emphasis[]) {
        check(`accent.${tone} on ${groundName}`, def.accent[tone], ground, floor.role);
      }
      for (const tone of ['info', 'success', 'warning', 'danger'] as const satisfies readonly Intent[]) {
        check(`intent.${tone} on ${groundName}`, def.intent[tone], ground, floor.role);
      }
      for (const tone of ['added', 'removed', 'moved'] as const satisfies readonly Delta[]) {
        check(`delta.${tone} on ${groundName}`, def.delta[tone], ground, floor.role);
      }
      // ADR 0001: gate `palette` once per Hue rather than once per Role that
      // consumes it. Separate the palette, not each of its consumers.
      for (const hue of PALETTE_HUES_ORDER) {
        check(`palette.${hue} on ${groundName}`, def.palette[hue], ground, floor.hue);
        check(
          `palette.bright.${hue} on ${groundName}`,
          def.paletteBright[hue],
          ground,
          floor.hueBright,
        );
      }
      check(`border.strong on ${groundName}`, def.border.strong, ground, MINIMUM_RATIO.borderStrong);
      check(`border.default on ${groundName}`, def.border.default, ground, MINIMUM_RATIO.borderDefault);
      check(`border.subtle on ${groundName}`, def.border.subtle, ground, MINIMUM_RATIO.borderSubtle);
    }

    // Code sits on its own ground, on any surface as inline code, and on a diff's tints.
    const codeGrounds = [
      ['codeGround', def.codeGround],
      ...grounds,
      ['deltaGround.added', def.deltaGround.added],
      ['deltaGround.removed', def.deltaGround.removed],
    ] as const;
    for (const [groundName, ground] of codeGrounds) {
      for (const [role, value] of Object.entries(def.syntax)) check(`syntax.${role} on ${groundName}`, value, ground, floor.role);
    }
    check('text.primary on codeGround', def.text.primary, def.codeGround, floor.role);

    // `text.inverse` is what a filled accent button prints in, so it is measured
    // against the accents rather than against a surface.
    // `quiet` is in this list because `Tag` ships `bg-accent-quiet
    // text-content-inverse`. It was omitted while the other three were checked,
    // so a palette edit to `quiet` would have gone unmeasured — a coverage gap
    // rather than a live defect, but the README claims every pair is audited.
    for (const tone of ['primary', 'secondary', 'tertiary', 'quiet'] as const satisfies readonly Emphasis[]) {
      check(
        `text.inverse on accent.${tone}`,
        def.text.inverse,
        def.accent[tone],
        floor.role,
      );
    }
    // `FileChangeTree` prints its change mark in `text.inverse` on a `delta` fill.
    for (const tone of ['added', 'removed', 'moved'] as const satisfies readonly Delta[]) {
      check(`text.inverse on delta.${tone}`, def.text.inverse, def.delta[tone], floor.role);
    }
    check('text.inverse on text.secondary', def.text.inverse, def.text.secondary, floor.role);
    // `Button variant="danger"` prints `text.inverse` on `intent.danger` when
    // hovered or focused, so the pair is measured here rather than assumed.
    for (const tone of ['info', 'success', 'warning', 'danger'] as const satisfies readonly Intent[]) {
      check(
        `text.inverse on intent.${tone}`,
        def.text.inverse,
        def.intent[tone],
        floor.role,
      );
    }
    // A diff row: the line in `text.primary`, its sign in the matching `delta`
    // role, both on that row's ground. The hunk header is `text.secondary`.
    for (const tone of ['added', 'removed'] as const satisfies readonly DeltaGround[]) {
      check(`diff row: text.primary on deltaGround.${tone}`, def.text.primary, def.deltaGround[tone], floor.role);
      check(`diff sign: delta.${tone} on deltaGround.${tone}`, def.delta[tone], def.deltaGround[tone], floor.role);
    }
    check('diff hunk: text.secondary on deltaGround.hunk', def.text.secondary, def.deltaGround.hunk, floor.role);
    // DESIGN.md §6: a warning or danger mark is its word printed on a fill.
    for (const tone of ['warning', 'danger'] as const satisfies readonly FilledIntent[]) {
      check(`status mark: statusInk.${tone} on statusGround.${tone}`, def.statusInk[tone], def.statusGround[tone], floor.role);
    }
    // `Select`'s open list (#164), named for the component because it used to
    // be the one surface the palette did not reach: the operating system
    // painted it. The rows are `text.primary` on `surface.raised`; a disabled
    // row is `text.muted`; the highlighted row is `text.inverse` on the field's
    // accent fill, and the chosen row's mark is that accent on the list. The
    // accent is whichever the caller passes, so every Emphasis and Intent is
    // measured rather than only the default. The values repeat pairs above —
    // the point is that removing one of those cannot silently un-gate the list.
    check('select.option: text.primary on surface.raised', def.text.primary, def.surface.raised, floor.role);
    check('select.option disabled: text.muted on surface.raised', def.text.muted, def.surface.raised, floor.role);
    check('select.placeholder: text.muted on surface.base', def.text.muted, def.surface.base, floor.role);
    const listAccents = [
      ...(['primary', 'secondary', 'tertiary', 'quiet'] as const satisfies readonly Emphasis[]).map(
        (tone) => [`accent.${tone}`, def.accent[tone]] as const,
      ),
      ...(['info', 'success', 'warning', 'danger'] as const satisfies readonly Intent[]).map(
        (tone) => [`intent.${tone}`, def.intent[tone]] as const,
      ),
    ];
    for (const [name, fill] of listAccents) {
      check(`select.option highlighted: text.inverse on ${name}`, def.text.inverse, fill, floor.role);
      check(`select.option selected mark: ${name} on surface.raised`, fill, def.surface.raised, floor.role);
    }

    // A scrim's job is to separate the dialog from the page behind it. Nothing
    // renders text on the scrim, so the assertion is about separation — and it
    // can be satisfied by either edge of the dialog, because this system draws
    // components with a load-bearing 2px border as often as with a fill. On a
    // dark level the fill barely differs from the scrim and the white border
    // does the work; on a light level the white fill does it and the dark
    // border is the one that disappears. Requiring both would fail every level.
    const scrimOverBase = composite(
      parseColor(def.surface.overlay),
      parseColor(def.surface.base),
    );
    const scrim = `rgb(${Math.round(scrimOverBase.r)}, ${Math.round(scrimOverBase.g)}, ${Math.round(scrimOverBase.b)})`;
    const separation = Math.max(
      contrastRatio(def.surface.raised, scrim),
      contrastRatio(def.border.strong, scrim),
    );
    results.push({
      level,
      pair: 'dialog (fill or border) against scrimmed page',
      foreground: `${def.surface.raised} / ${def.border.strong}`,
      background: scrim,
      ratio: separation,
      apca: null,
      minimum: MINIMUM_RATIO.overlaySeparation,
      passes: separation >= MINIMUM_RATIO.overlaySeparation,
    });
  }

  return results;
}

/**
 * How far apart the text tones sit, in APCA Lc, on each ground.
 *
 * Reported without gating on default Levels; monotonicity
 * (`primary >= secondary >= muted`) is gated on Accessibility Mode ladders
 * (ADR 0018). It is the other half of tuning `text.muted`: darkening it for
 * legibility is free until it lands so close to `text.secondary` that the two
 * stop reading as two tones. #372 measured `#4f4a3d` on sketch at 7 Lc from
 * secondary, which is why its muted stays at the lightness it has.
 */
export interface TextHierarchyStep {
  level: ThemeLevel;
  ground: string;
  /** Lc magnitude of primary, secondary and muted on this ground. */
  lc: Readonly<Record<'primary' | 'secondary' | 'muted', number>>;
  /** secondary minus muted, in Lc magnitude. */
  mutedStep: number;
  /** Whether primary >= secondary >= muted in APCA |Lc|. */
  monotonic: boolean;
}

export function auditTextHierarchy(
  ladder: Readonly<Record<ThemeLevel, LevelDefinition>>,
): TextHierarchyStep[] {
  const steps: TextHierarchyStep[] = [];
  for (const [level, def] of Object.entries(ladder) as [ThemeLevel, LevelDefinition][]) {
    for (const ground of ['base', 'raised', 'sunken'] as const) {
      const lc = (tone: 'primary' | 'secondary' | 'muted') =>
        Math.abs(apcaContrast(def.text[tone], def.surface[ground]));
      const tones = { primary: lc('primary'), secondary: lc('secondary'), muted: lc('muted') };
      const monotonic = tones.primary >= tones.secondary && tones.secondary >= tones.muted;
      steps.push({ level, ground: `surface.${ground}`, lc: tones, mutedStep: tones.secondary - tones.muted, monotonic });
    }
  }
  return steps;
}

/** How a component may mark a selected item. */
export type SelectionDevice = 'fill' | 'edge' | 'surface pair';

export interface SelectionDeviceCheck {
  level: ThemeLevel;
  device: SelectionDevice;
  /** e.g. `accent.primary on surface.raised`. */
  pair: string;
  foreground: string;
  background: string;
  ratio: number;
  minimum: number;
  /** For `fill` and `edge`: the device is usable. For `surface pair`: it would be, and that is the trap. */
  passes: boolean;
}

/**
 * The state rule, as arithmetic.
 *
 * Selected state is carried by an accent **fill** or an accent **edge**, never
 * by swapping one surface for another. The reason is not taste: the surfaces
 * exist to *layer* — a strip behind its tabs, a panel over a page — so they
 * are deliberately close in lightness, and on the light rungs they are a few
 * percent apart. A widget that marks its chosen tab `surface.base` among
 * `surface.raised` siblings reads acceptably on `slate` and is invisible on
 * `bright`. That is how the bug ships: it passes review on the dark rung the
 * reviewer happens to be on.
 *
 * So this audits both halves. The fill and edge devices — the accent against
 * every surface a tab can sit on — must clear the non-text bar on every level,
 * which is what makes the rule safe to follow. The surface pairs are measured
 * too, and reported, so the number that makes them unusable is in the gate's
 * output rather than in someone's memory. They are not expected to pass; a
 * level on which they *did* would be the one where a surface-pair widget
 * slips through.
 */
export function auditSelectionDevices(
  ladder: Readonly<Record<ThemeLevel, LevelDefinition>>,
): SelectionDeviceCheck[] {
  const results: SelectionDeviceCheck[] = [];

  for (const [level, def] of Object.entries(ladder) as [ThemeLevel, LevelDefinition][]) {
    const grounds = [
      ['surface.base', def.surface.base],
      ['surface.raised', def.surface.raised],
    ] as const;

    const check = (
      device: SelectionDevice,
      pair: string,
      foreground: string,
      background: string,
    ) => {
      const ratio = contrastRatio(foreground, background);
      results.push({
        level,
        device,
        pair,
        foreground,
        background,
        ratio,
        minimum: MINIMUM_RATIO.stateDevice,
        passes: ratio >= MINIMUM_RATIO.stateDevice,
      });
    };

    for (const [groundName, ground] of grounds) {
      // `quiet` is the de-emphasised step, not a fifth colour — a tab it
      // marks is meant to recede, so it is not a selection device.
      for (const tone of ['primary', 'secondary', 'tertiary'] as const satisfies readonly Emphasis[]) {
        check('fill', `accent.${tone} fill on ${groundName}`, def.accent[tone], ground);
        check('edge', `accent.${tone} edge on ${groundName}`, def.accent[tone], ground);
      }
    }

    check('surface pair', 'surface.raised against surface.base', def.surface.raised, def.surface.base);
    check('surface pair', 'surface.sunken against surface.base', def.surface.sunken, def.surface.base);
    check('surface pair', 'surface.sunken against surface.raised', def.surface.sunken, def.surface.raised);
  }

  return results;
}

/**
 * DECISION (owner, 2026-12): minimum contrast is not the only way a Level goes
 * wrong. `slate` cleared every floor above and still drew its frames, its
 * dividers and its shadow as bright as its text, with one colour outshining
 * the rest. These are the ceilings and distances that would have caught it.
 * Each number is a regression floor set just outside the shipped values, not a
 * standard.
 */
export const RESTRAINT = {
  /** `text.primary` on `surface.base`. Pure white on near-black was 19.6:1. */
  maximumTextRatio: 16,
  /** How far below `text.muted` a `border.default` must sit, as a ratio on every surface (`base`, `raised`, `sunken`). */
  ruleBelowMuted: 0.5,
  /** OKLab distance between any accent and any of success, warning, danger. */
  minimumAccentStatusDistance: 0.1,
  /**
   * OKLab distance from `syntax.keyword` to a name (`function`, `type`). They
   * stand side by side with nothing else to tell them apart; a string has its
   * quotes. Measured with full colour vision: a reader without it has a set of
   * their own, held by {@link auditReaderColors}.
   */
  minimumSyntaxDistance: 0.1,
  /** OKLab lightness spread across accents and intents on a dark Level. */
  maximumLightnessSpread: 0.1,
  /** `surface.raised` against `surface.base` on a dark Level, where tone carries elevation. */
  minimumDarkElevationStep: 1.2,
} as const;

export interface RestraintCheck {
  readonly level: ThemeLevel;
  readonly rule: 'text ceiling' | 'quiet rules' | 'accent distance' | 'syntax distance' | 'lightness band' | 'shadow direction' | 'elevation step';
  readonly detail: string;
  readonly passes: boolean;
}

/** How far apart two colours are, in OKLab. */
function distance(a: string, b: string): number {
  const x = oklab(a);
  const y = oklab(b);
  return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]);
}

/** Colour blindness, complete, over linear RGB (Machado, Oliveira and Fernandes, 2009). */
const VISION = {
  protanopia: [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]],
  deuteranopia: [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.01182, 0.04294, 0.968881]],
  tritanopia: [[1.255528, -0.076749, -0.178779], [-0.078411, 0.930809, 0.147602], [0.004733, 0.691367, 0.3039]],
} as const;

/** The colour a reader with this vision sees, as hex. */
export function simulateVision(hex: string, vision: keyof typeof VISION): string {
  const { r, g, b } = parseColor(hex);
  const [lr, lg, lb] = [r, g, b].map((v) => {
    const c = v / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  const channels = VISION[vision].map(([x, y, z]) => {
    const v = Math.min(1, Math.max(0, x * lr + y * lg + z * lb));
    const c = v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055;
    return Math.round(c * 255).toString(16).padStart(2, '0');
  });
  return `#${channels.join('')}`;
}

/** What a Level may not overdo. See {@link RESTRAINT}. */
export function auditRestraint(
  levels: Readonly<Record<ThemeLevel, LevelDefinition>>,
): RestraintCheck[] {
  const out: RestraintCheck[] = [];
  for (const level of Object.keys(levels) as ThemeLevel[]) {
    const def = levels[level];
    const base = def.surface.base;

    const text = contrastRatio(def.text.primary, base);
    out.push({
      level,
      rule: 'text ceiling',
      detail: `text.primary on surface.base is ${text.toFixed(1)}:1 (max ${RESTRAINT.maximumTextRatio})`,
      passes: text <= RESTRAINT.maximumTextRatio,
    });

    let tightestRule = {
      surface: 'base' as 'base' | 'raised' | 'sunken',
      rule: 0,
      muted: 0,
      margin: Number.POSITIVE_INFINITY,
    };
    for (const surface of ['base', 'raised', 'sunken'] as const) {
      const ground = def.surface[surface];
      const rule = contrastRatio(def.border.default, ground);
      const muted = contrastRatio(def.text.muted, ground);
      const margin = muted - rule;
      if (margin < tightestRule.margin) tightestRule = { surface, rule, muted, margin };
    }
    out.push({
      level,
      rule: 'quiet rules',
      detail: `border.default is ${tightestRule.rule.toFixed(2)}:1 and text.muted ${tightestRule.muted.toFixed(2)}:1 on surface.${tightestRule.surface}`,
      passes: tightestRule.margin >= RESTRAINT.ruleBelowMuted,
    });

    const accents = ['primary', 'secondary', 'tertiary'] as const;
    const statuses = ['success', 'warning', 'danger'] as const;
    let nearest = { d: Number.POSITIVE_INFINITY, pair: '' };
    for (const a of accents) {
      for (const s of statuses) {
        const d = distance(def.accent[a], def.intent[s]);
        if (d < nearest.d) nearest = { d, pair: `accent.${a} and intent.${s}` };
      }
    }
    out.push({
      level,
      rule: 'accent distance',
      detail: `${nearest.pair} are ${nearest.d.toFixed(3)} apart (min ${RESTRAINT.minimumAccentStatusDistance})`,
      passes: nearest.d >= RESTRAINT.minimumAccentStatusDistance,
    });

    let closest = { d: Number.POSITIVE_INFINITY, pair: '' };
    for (const name of ['function', 'type'] as const) {
      const d = distance(def.syntax.keyword, def.syntax[name]);
      if (d < closest.d) closest = { d, pair: `syntax.keyword and syntax.${name}` };
    }
    out.push({
      level,
      rule: 'syntax distance',
      detail: `${closest.pair} are ${closest.d.toFixed(3)} apart (min ${RESTRAINT.minimumSyntaxDistance})`,
      passes: closest.d >= RESTRAINT.minimumSyntaxDistance,
    });

    const shadowDarker = relativeLuminance(parseColor(def.shadow)) < relativeLuminance(parseColor(def.surface.raised));
    out.push({
      level,
      rule: 'shadow direction',
      detail: `shadow ${def.shadow} is ${shadowDarker ? 'darker' : 'lighter'} than surface.raised ${def.surface.raised}`,
      passes: shadowDarker,
    });

    if (def.polarity === 'dark') {
      const lightness = [...accents.map((a) => def.accent[a]), ...statuses.map((s) => def.intent[s])].map(
        (c) => oklab(c)[0],
      );
      const spread = Math.max(...lightness) - Math.min(...lightness);
      out.push({
        level,
        rule: 'lightness band',
        detail: `accents and intents span ${spread.toFixed(3)} in OKLab lightness (max ${RESTRAINT.maximumLightnessSpread})`,
        passes: spread <= RESTRAINT.maximumLightnessSpread,
      });
      const step = contrastRatio(def.surface.raised, base);
      out.push({
        level,
        rule: 'elevation step',
        detail: `surface.raised is ${step.toFixed(2)}:1 on surface.base (min ${RESTRAINT.minimumDarkElevationStep})`,
        passes: step >= RESTRAINT.minimumDarkElevationStep,
      });
    }
  }
  return out;
}

/** The colour vision each hued reader set is for. `none` has no hue to measure. */
const READER_VISIONS = {
  'red-green': ['protanopia', 'deuteranopia'],
  'blue-yellow': ['tritanopia'],
} as const satisfies Partial<Record<ReaderColorSet, readonly (keyof typeof VISION)[]>>;

/** The least distance a reader set may leave, as its reader sees it. Set just outside the shipped values. */
export const READER_DISTANCE = {
  /** Between any two of the five code colours, and from each to plain text. */
  syntax: 0.08,
  /** Between a diff's added and removed inks. */
  delta: 0.2,
} as const;

export interface ReaderColorCheck {
  readonly level: ThemeLevel;
  readonly set: ReaderColorSet;
  readonly what: 'syntax' | 'delta';
  readonly detail: string;
  readonly distance: number;
  readonly passes: boolean;
}

/**
 * Whether each reader set does its job: seen through the vision it is for, are
 * its colours still different colours? The contrast floors are asked separately,
 * by running {@link auditContrast} over {@link readerLadder}.
 */
export function auditReaderColors(
  ladder: Readonly<Record<ThemeLevel, LevelDefinition>>,
): ReaderColorCheck[] {
  const out: ReaderColorCheck[] = [];
  for (const set of Object.keys(READER_VISIONS) as (keyof typeof READER_VISIONS)[]) {
    const levels = readerLadder(ladder, { colors: set });
    for (const level of Object.keys(levels) as ThemeLevel[]) {
      const def = levels[level];
      const { keyword, string, constant, function: fn, type } = def.syntax;
      const code = Object.entries({ keyword, string, constant, function: fn, type, 'plain text': def.text.primary });
      const groups = {
        syntax: code.flatMap(([a, x], i) => code.slice(i + 1).map(([b, y]) => [`${a} and ${b}`, x, y] as const)),
        delta: [['added and removed', def.delta.added, def.delta.removed] as const],
      };
      for (const what of ['syntax', 'delta'] as const) {
        let closest = { d: Number.POSITIVE_INFINITY, pair: '' };
        for (const vision of READER_VISIONS[set]) {
          for (const [pair, a, b] of groups[what]) {
            const d = distance(simulateVision(a, vision), simulateVision(b, vision));
            if (d < closest.d) closest = { d, pair: `${pair}, with ${vision},` };
          }
        }
        out.push({
          level,
          set,
          what,
          distance: closest.d,
          detail: `${closest.pair} are ${closest.d.toFixed(3)} apart (min ${READER_DISTANCE[what]})`,
          passes: closest.d >= READER_DISTANCE[what],
        });
      }
    }
  }
  return out;
}

/**
 * Perceptual APCA `|Lc|` floors gated on Accessibility Mode ladders (ADR 0018).
 *
 * Default Levels (`slate`, `sketch`) report APCA without gating it so visual
 * craft is not distorted by an unratified standard. Accessibility Mode
 * (`data-a11y-contrast="high"` and reader colour sets) is the reader's explicit
 * contract for legible contrast, so those ladders gate both text-hierarchy
 * monotonicity (`primary >= secondary >= muted`) and perceptual `|Lc|` floors:
 *
 * - `readable`: minimum `|Lc|` across all readable text, code, status, accent,
 *   intent, diff, and select pairs in any Accessibility Mode combination (40 Lc).
 * - `highContrastReadable`: minimum `|Lc|` across all readable pairs when High
 *   Contrast is enabled, including syntax on diff tints and filled status marks
 *   (50 Lc).
 * - `highContrastText`: minimum `|Lc|` for `text.primary`, `text.secondary`, and
 *   `text.muted` on surfaces when High Contrast is enabled (60 Lc — APCA's
 *   content-text bar).
 */
export const READER_APCA_FLOOR = {
  readable: 40,
  highContrastReadable: 50,
  highContrastText: 60,
} as const;

export interface ReaderApcaCheck {
  readonly level: ThemeLevel;
  readonly setting: string;
  readonly kind: 'hierarchy' | 'apca';
  readonly pair: string;
  readonly apca: number;
  readonly minimum: number | null;
  readonly detail: string;
  readonly passes: boolean;
}

const SURFACE_TEXT_PAIR = /^text\.(primary|secondary|muted) on surface\./;

/**
 * Perceptual APCA and text-hierarchy gate for Accessibility Mode (ADR 0018).
 *
 * Audits every non-default combination of reader colour sets and high contrast:
 * - Text hierarchy monotonicity (`primary >= secondary >= muted` in APCA `|Lc|`)
 *   on every surface (`base`, `raised`, `sunken`).
 * - Minimum APCA `|Lc|` across all readable text, code, status, accent, intent,
 *   diff, and select pairs ({@link READER_APCA_FLOOR}).
 *
 * Default Levels are intentionally excluded so APCA stays informational there.
 */
export function auditReaderApca(
  ladder: Readonly<Record<ThemeLevel, LevelDefinition>>,
): ReaderApcaCheck[] {
  const out: ReaderApcaCheck[] = [];

  for (const colors of [undefined, ...READER_COLOR_SETS] as const) {
    for (const contrast of [undefined, 'high'] as const) {
      if (!colors && !contrast) continue;
      const setting = [colors, contrast && 'high contrast'].filter(Boolean).join(' + ');
      const modeLadder = readerLadder(ladder, { colors, contrast });

      for (const step of auditTextHierarchy(modeLadder)) {
        const { primary, secondary, muted } = step.lc;
        out.push({
          level: step.level,
          setting,
          kind: 'hierarchy',
          pair: `text hierarchy on ${step.ground}`,
          apca: Math.min(primary, secondary, muted),
          minimum: null,
          detail: step.monotonic
            ? `primary ${primary.toFixed(0)} >= secondary ${secondary.toFixed(0)} >= muted ${muted.toFixed(0)}`
            : `primary ${primary.toFixed(0)}, secondary ${secondary.toFixed(0)}, muted ${muted.toFixed(0)} (expected primary >= secondary >= muted)`,
          passes: step.monotonic,
        });
      }

      for (const check of auditContrast(modeLadder)) {
        if (!isReadableTextPair(check) || check.apca === null) continue;
        const minimum =
          contrast === 'high'
            ? SURFACE_TEXT_PAIR.test(check.pair)
              ? READER_APCA_FLOOR.highContrastText
              : READER_APCA_FLOOR.highContrastReadable
            : READER_APCA_FLOOR.readable;
        const magnitude = Math.abs(check.apca);
        out.push({
          level: check.level,
          setting,
          kind: 'apca',
          pair: check.pair,
          apca: check.apca,
          minimum,
          detail: `Lc ${check.apca.toFixed(0)} (min |Lc| ${minimum})`,
          passes: magnitude >= minimum,
        });
      }
    }
  }

  return out;
}

/** A colour as `#rrggbb`, without its alpha, or `null` when it is not hex, `rgb()` or `rgba()`. */
export function toHex(value: string): string | null {
  let color: Rgb;
  try {
    color = parseColor(value);
  } catch {
    return null;
  }
  const channel = (v: number) => Math.min(255, Math.round(v)).toString(16).padStart(2, '0');
  return `#${channel(color.r)}${channel(color.g)}${channel(color.b)}`;
}

export interface NearColor {
  name: string;
  value: string;
  /** How far away it looks: 0 is the same colour, below about 0.02 few people see a difference, and black to white is 1. */
  distance: number;
}

/**
 * The colours in `colors` that look most like `value`, nearest first.
 *
 * It answers "which token is this?" about a colour from a screenshot or an old
 * stylesheet. Give it one group of a level, such as `LEVELS.sketch.accent`:
 * roles in different groups can share a value, and only you know which job the
 * colour has. Nothing for a `value` that cannot be read, and an entry that
 * cannot be is left out.
 */
export function nearestColors(value: string, colors: Readonly<Record<string, string>>, most = 3): NearColor[] {
  const hex = toHex(value);
  if (!hex) return [];
  return Object.entries(colors)
    .flatMap(([name, one]): NearColor[] => {
      const other = toHex(one);
      return other ? [{ name, value: one, distance: distance(hex, other) }] : [];
    })
    .sort((x, y) => x.distance - y.distance)
    .slice(0, most);
}
