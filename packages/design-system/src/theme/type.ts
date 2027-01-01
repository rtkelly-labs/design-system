/**
 * Type roles (ADR 0017): what a piece of text *is*, and in one place how that looks.
 *
 * Two layers. The **settings** are the faces, strengths and word spaces a role is built from; they
 * are custom properties (`--ds-font-body`, `--ds-font-mono`, `--ds-weight-bold` …), so a level, a
 * page or one container can swap them. The **roles** are the only names a component writes:
 * `type-label`, `type-code`. A component never names a font, a size or a weight of its own.
 *
 * Every value here is a default for whoever uses the system to change. What is fixed is the names.
 *
 * This is to type what `accent` and `intent` are to colour (ADR 0001). `scripts/build-tokens.mjs`
 * emits it into `theme.css`.
 */

/** Which font a role is set in. Code is a face of its own, so it can be swapped alone. */
export type TypeFace = 'heading' | 'text' | 'code';

/** How strongly a role is drawn. The numbers behind the words are settings. */
export type TypeStrength = 'normal' | 'strong';

/**
 * A size, in `rem`, and its line height, which always travel together. No line is tighter than 1.15:
 * the font can be swapped, and a taller one would run into the line below.
 */
export type TypeSize = readonly [size: number, lineHeight: number];

/**
 * What a page is for, declared once on it with `data-type-set`. `page` is one you read, and the
 * default; `dense` is one you work in, such as settings, a form or a dashboard.
 */
export const TYPE_SETS = ['page', 'dense'] as const;
export type TypeSet = (typeof TYPE_SETS)[number];

/** The attribute a container declares its set with. The nearest declaration wins. */
export const TYPE_SET_ATTRIBUTE = 'data-type-set';

export interface TypeRoleDefinition {
  /** What it is for, in the words a component author would look for. */
  readonly use: string;
  readonly face: TypeFace;
  readonly strength: TypeStrength;
  readonly size: Readonly<Record<TypeSet, TypeSize>>;
  /** The sets it is in capitals in. Capitals are signposts (DESIGN.md §1): a title, a status, and a group label where the page is worked in. */
  readonly capitals?: readonly TypeSet[];
  /** Extra space between letters, in `em`: where it is in capitals, or everywhere for a role that never is. Negative draws large figures together, as one number. */
  readonly tracking?: number;
  /** Figures of one width, so columns of numbers line up. */
  readonly figures?: true;
}

export type TypeRole = 'heading-1' | 'heading-2' | 'heading-3' | 'heading-4' | 'body' | 'label' | 'note' | 'data' | 'stat' | 'code' | 'status' | 'group';

/**
 * The number of a heading is how large it is drawn, and not its tag: the page's outline picks `h2` or
 * `h3`, and where the heading sits picks the level.
 *
 * Nothing is below 0.8125rem (13px) in any set: Barlow is as tall there as Inter was at 12px.
 */
export const TYPE_ROLES: Readonly<Record<TypeRole, TypeRoleDefinition>> = {
  'heading-1': { use: 'The one title of a page', face: 'heading', strength: 'strong', capitals: TYPE_SETS, size: { page: [2.25, 1.15], dense: [1.5, 1.2] } },
  'heading-2': { use: 'A section title', face: 'heading', strength: 'strong', size: { page: [1.75, 1.2], dense: [1.25, 1.3] } },
  'heading-3': { use: 'A dialog, panel or large card title', face: 'heading', strength: 'strong', size: { page: [1.25, 1.3], dense: [1.125, 1.3] } },
  'heading-4': { use: 'A small card, note or tier title', face: 'heading', strength: 'strong', size: { page: [1, 1.4], dense: [0.875, 1.4] } },
  body: { use: 'Text that is read in sentences', face: 'text', strength: 'normal', size: { page: [1, 1.6], dense: [0.875, 1.5] } },
  label: { use: 'The name of a field, control or figure', face: 'text', strength: 'strong', size: { page: [0.8125, 1.4], dense: [0.8125, 1.4] } },
  note: { use: 'Help, captions and messages beside something', face: 'text', strength: 'normal', size: { page: [0.8125, 1.4], dense: [0.8125, 1.4] } },
  data: { use: 'Table cells, times and counts that line up', face: 'text', strength: 'normal', figures: true, size: { page: [0.875, 1.4], dense: [0.8125, 1.4] } },
  stat: { use: 'One large number', face: 'heading', strength: 'strong', figures: true, tracking: -0.025, size: { page: [1.875, 1.2], dense: [1.5, 1.2] } },
  code: { use: 'Code, ids, paths and commands', face: 'code', strength: 'normal', size: { page: [0.875, 1.5], dense: [0.8125, 1.5] } },
  status: { use: 'A state, from a fixed list', face: 'text', strength: 'strong', capitals: TYPE_SETS, tracking: 0.06, size: { page: [0.8125, 1.3], dense: [0.8125, 1.3] } },
  group: { use: 'The name of the set of controls or links under it', face: 'text', strength: 'strong', capitals: ['dense'], tracking: 0.06, size: { page: [0.8125, 1.3], dense: [0.8125, 1.3] } },
};

/** What can be changed about a role, each as `--ds-role-<role>-<field>`. Every role has every one. */
export const TYPE_ROLE_FIELDS = ['face', 'size', 'leading', 'strength', 'tracking', 'word', 'case', 'figures'] as const;

/** The setting each face and strength reads. Swap the property and every role on it follows. */
export const FACE_SETTING: Readonly<Record<TypeFace, string>> = { heading: '--ds-font-display', text: '--ds-font-body', code: '--ds-font-mono' };
export const STRENGTH_SETTING: Readonly<Record<TypeStrength, string>> = { normal: '--ds-ink-weight', strong: '--ds-weight-bold' };

/**
 * Whether a long word in a heading is hyphenated, by the language of the page: `auto` turns it on.
 * Unset, a heading does as the text round it, which is off unless the page says otherwise. Only a word
 * of twelve letters or more is, so one that fits on the next line goes there whole; Safari has no such
 * limit.
 */
export const HEADING_HYPHENS = '--ds-heading-hyphens';

/**
 * The space added between words. Barlow's own is 0.20 of the em, and small words ran together. In
 * `rem`, so every size gains the same pixel; code keeps its own, because its columns line up.
 */
export const WORD_SPACE: Readonly<Record<'text' | 'code', string>> = { text: '0.06rem', code: '0rem' };
