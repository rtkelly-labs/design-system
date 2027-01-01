/**
 * The rules about form, movement and wording that can be read in the source: `DESIGN.md` §1, §5, §6, §8 and §11.
 *
 * The counterpart of `tokenRules.ts` and `typeRules.ts`, and run by the same `ds-lint` at budget zero. This
 * package's own sources and apps are held to them by `pnpm check:form`.
 *
 * A rule here says nothing about a case it cannot settle. A name such as `API` in capitals is left alone, and
 * so is a gradient written out in CSS, since hatching is one. What passes is not therefore right.
 */

import type { RuleIntent } from './intents.ts';
import { exceptionsIn, scanRules, type Finding } from './tokenRules.ts';

export interface FormRule {
  id:
    | 'radius'
    | 'blur'
    | 'softShadow'
    | 'gradient'
    | 'scrimText'
    | 'glidingLoop'
    | 'fontStack'
    | 'typedIcon'
    | 'foreignIcon'
    | 'emojiHeading'
    | 'typedCapitals'
    | 'terminalMarks'
    | 'exclamation'
    | 'marketing';
  label: string;
  /** What it enforces, and so why. */
  intent: RuleIntent;
  /** Global, so callers must use `match`/`matchAll`, which reset `lastIndex`. */
  pattern: RegExp;
  fix: string;
}

/** An element whose whole content is `text`. */
const holding = (text: string) =>
  new RegExp(String.raw`<([A-Za-z][\w.]*)\b(?:=>|[^<>])*>\s*(?:${text})\s*</\1\s*>`, 'g');

/** An element that shows code, where a character is what it is. */
const SHOWS_CODE = /<(code|pre|kbd|samp|Kbd|InlineCode|CodeBlock)\b(?:=>|[^<>])*(?<!\/)>[\s\S]*?<\/\1\s*>/g;

/** A tag, or what is between two. A tag can hold the `>` of an arrow function. */
const TAG_OR_TEXT = /(<\/?[A-Za-z](?:=>|[^<>])*>)|[^<]+|</g;
/** The source without the words in its code. The tags stay, since a class on one is still a class. */
const withoutCode = (source: string) => source.replace(SHOWS_CODE, (element) => element.replace(TAG_OR_TEXT, (part, tag) => tag ?? part.replace(/[^\n]/g, ' ')));

/** The characters that stand in for an icon. By number, because no face the package ships draws the heavy ones. */
const TICKS = String.raw`[\xD7\u2713-\u2717${String.fromCodePoint(0x2718)}]`;

/** A shadow whose third length, the blur, is not zero. A colour or a `var()` in that place is not a blur. */
const BLURRED = String.raw`-?[\d.]+(?:px|rem)?SEP-?[\d.]+(?:px|rem)?SEP(?!0(?:px|rem)?(?![\d.]))[\d.]+(?:px|rem)?`;
const blurredBy = (separator: string) => BLURRED.replaceAll('SEP', separator);

export const FORM_RULES: readonly FormRule[] = [
  {
    id: 'radius',
    label: 'Rounded corners',
    intent: 'edges',
    // `rounded-lg` and the rest of the named scale are zero in the theme, so only what escapes it is found.
    pattern: /(?<![\w-])rounded(?:-(?:[trblse]|[tb][lr]|[se][se]))?-(?:full|\[(?!0(?:px|r?em|%)?\])[^\]\s]*\])|\bborder(?:-[a-z-]+)?-radius\s*:(?!\s*(?:0(?:px|r?em|%)?(?:[\s/]+0(?:px|r?em|%)?)*\s*(?:!important\s*)?(?:[;}]|$)|var\(--ds-|inherit))[^;}\n]+|\bborder(?:[A-Z]\w+)?Radius\s*[:=]\s*\{?\s*(?:['"`](?!0(?:px|r?em|%)?(?:[\s/]+0(?:px|r?em|%)?)*['"`]|var\(--ds-|inherit)[^'"`\n]+['"`]|(?!0(?![\d.]))[\d.]+)/gm,
    fix: 'Corners are square. Leave the radius out.',
  },
  {
    id: 'blur',
    label: 'Blur and glass',
    intent: 'edges',
    // `blur` alone is also an event and a method, so it is found only where a class is written.
    pattern: /(?<![\w-])(?:backdrop-)?blur-(?:xs|sm|md|lg|[23]?xl|\[(?!0(?:px|r?em)?\]))[^\s'"`]*|(?<![\w-])backdrop-blur(?![\w-])|(?<=\bclass(?:Name)?=\{?['"`](?:[^'"`\n]*[\s:])?)blur(?![\w-])|(?<![\w.])blur\(\s*(?!0(?![\d.]))[\d.][^)]*\)/g,
    fix: 'Nothing is blurred. Put what is behind on a solid ground, such as bg-surface-raised.',
  },
  {
    id: 'softShadow',
    label: 'Blurred shadows',
    intent: 'edges',
    pattern: new RegExp(
      String.raw`(?<![\w-])(?:drop-)?shadow-\[(?:inset_)?${blurredBy('_')}[^\]\s]*\]|(?<![\w-])drop-shadow-(?:xs|sm|md|lg|[23]?xl)\b|\b(?:box-shadow|boxShadow)\s*[:=]\s*\{?\s*['"\`]?(?:inset\s+)?${blurredBy(String.raw`\s+`)}[^;}\n]*`,
      'g',
    ),
    fix: 'A shadow is a hard offset: shadow-hard-sm, shadow-hard-md or shadow-hard-lg.',
  },
  {
    id: 'gradient',
    label: 'Gradient fills',
    intent: 'edges',
    pattern: /(?<![\w-])bg-(?:(?:gradient-to|linear|radial|conic)-[^\s'"`]+|(?:radial|conic)(?![\w-]))/g,
    fix: 'Fill with one role. On sketch a shape is hatched: see `drawing` in the Level.',
  },
  {
    id: 'scrimText',
    label: 'Words on the scrim',
    intent: 'ground',
    // It is see-through, so it comes out dark on one theme and mid-grey on the other, and no one ink reads on both.
    pattern: /(?<=['"`])(?=[^'"`\n]*(?<![\w-])bg-surface-overlay(?![\w-]))(?=[^'"`\n]*(?<![\w-])text-(?:content|accent|intent)-)[^'"`\n]+/g,
    fix: 'surface.overlay goes behind a dialog and holds no words. Use bg-surface-raised or bg-surface-sunken.',
  },
  {
    id: 'glidingLoop',
    label: "Tailwind's own looping animations",
    intent: 'motion',
    pattern: /(?<![\w-])animate-(?:spin|pulse|bounce|ping)(?![\w-])/g,
    fix: 'A loop goes in steps: Spinner, Skeleton or Progress, or animate-ds-blink motion-reduce:animate-none for a live dot.',
  },
  {
    id: 'fontStack',
    label: 'A font stack of its own',
    intent: 'type',
    // The statement face is the one other face there is (`DESIGN.md` §10), and it falls back to the display stack.
    pattern: /\bfont-family\s*:(?!\s*['"]?(?:var\(--|inherit|Big[ _]Shoulders[ _]Display['"]?,\s*var\(--))[^;}\]\n]+|\bfontFamily\s*[:=]\s*\{?\s*(['"`])(?!var\(--|inherit|['"]?Big Shoulders Display['"]?,\s*var\(--)[^'"`\n]+\1/g,
    fix: 'Use a type role, such as type-body or type-code, or var(--ds-font-body) where it must be a value.',
  },
  {
    id: 'typedIcon',
    label: 'An icon typed as a character',
    intent: 'icon',
    pattern: new RegExp(String.raw`${holding(TICKS).source}|(?<![\w-])content-\[['"]${TICKS}['"]\]|\bcontent\s*:\s*['"]${TICKS}['"]`, 'g'),
    fix: 'Use CloseIcon, CheckIcon or FailedIcon.',
  },
  {
    id: 'foreignIcon',
    label: 'Icons from another set',
    intent: 'icon',
    pattern: /\bfrom\s*['"](?:lucide-react|react-icons|react-feather|@heroicons\/|@mui\/icons-material|@tabler\/icons|@phosphor-icons\/|@fortawesome\/|@radix-ui\/react-icons)[^'"]*['"]/g,
    fix: 'Import the icon from @umbound/design-system, or draw one with createIcon or drawIcon.',
  },
  {
    id: 'emojiHeading',
    label: 'Emoji as a section marker',
    intent: 'character',
    pattern: /<(h[1-6])\b(?:=>|[^<>])*>\s*\p{Emoji_Presentation}|^#{1,6} \p{Emoji_Presentation}/gmu,
    fix: 'Leave the emoji out: the size and the space above say that a section starts.',
  },
  {
    id: 'typedCapitals',
    label: 'Words typed in capitals',
    intent: 'capitals',
    // Two or more words, or one of five letters with a vowel in it: `HTTPS` is a name and `FAILED` is not.
    // A file that is named in capitals keeps them.
    pattern: holding(String.raw`(?!README|LICENSE|CHANGELOG)(?=[A-Z]*[AEIOU])[A-Z]{5,}|[A-Z]{2,}(?: [A-Z]{2,})+|DONE|LIVE|OPEN|FAIL|PASS`),
    fix: 'Type the word normally. The component draws the capitals where they belong, and a screen reader may spell out typed ones.',
  },
  {
    id: 'terminalMarks',
    label: 'Terminal marks round a label',
    intent: 'character',
    pattern: holding(String.raw`\[ ?[A-Za-z][^\]<{]*\]|// [^<{\n]+|> [A-Za-z][^<{\n]*`),
    fix: 'Leave the marks out. They belong in a Terminal, where they are what is being drawn.',
  },
  {
    id: 'exclamation',
    label: 'Exclamation marks',
    intent: 'plain',
    pattern: new RegExp(String.raw`${holding(String.raw`(?:[^<>{}\s][^<>{}]*)?[a-z]!`).source}|\b(?:title|label|description|heading|message|subtitle|placeholder)\s*[=:]\s*\{?\s*(["'\`])(?:(?!\2)[^\n])*[a-z]!\2`, 'g'),
    fix: 'Say what happened, with a full stop or nothing.',
  },
  {
    id: 'marketing',
    label: 'Marketing words',
    intent: 'plain',
    pattern: /\b(?:seamless(?:ly)?|effortless(?:ly)?|blazing(?:ly)?[ -]fast|supercharged?|game[ -]chang(?:er|ing)|cutting[ -]edge|world[ -]class|next[ -]generation|delightful(?:ly)?)\b/gi,
    fix: 'Say what it does, or how fast: a fact, not a compliment.',
  },
];

/**
 * A line containing this marker is an exception, written at the site with its reason after the colon, as
 * `ds-allow-type:` is for type.
 */
export const FORM_EXCEPTION_MARKER = 'ds-allow-form:';

/** Every breach of the form rules in one file's source, exceptions excluded. */
export function scanFormRules(source: string): Finding<FormRule['id']>[] {
  // `@font-face` names a face so that a stack can use it.
  const code = withoutCode(source).replace(/@font-face\s*\{[^}]*\}/g, (block) => block.replace(/[^\n]/g, ''));
  // By line, because a marker inside code is gone from `code`.
  const excepted = new Set(formExceptions(source).map((one) => one.line));
  return scanRules(code, FORM_RULES).filter((finding) => !excepted.has(finding.line));
}

/** Every line that claims an exception, with the reason it gives. */
export const formExceptions = (source: string) => exceptionsIn(source, FORM_EXCEPTION_MARKER);
