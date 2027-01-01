/**
 * What the design intends, as far as a rule can enforce it. Each is a heading of `DESIGN.md`, word for word.
 *
 * Every rule names one, so that a finding says why as well as what. `intents.test.ts` holds the headings to the
 * document, and `pnpm rules` prints each intent with its rules.
 */

interface IntentEntry {
  /** The heading, without its number. */
  says: string;
  /** The numbered section it is in. */
  section: number;
}

export const INTENTS = {
  edges: { says: 'Edges are drawn', section: 1 },
  budget: { says: 'Emphasis is a budget', section: 1 },
  capitals: { says: 'Capitals are signposts', section: 1 },
  plain: { says: 'Say exactly what happens', section: 1 },
  themes: { says: 'Two themes, not a light-and-dark pair', section: 2 },
  colour: { says: 'Colour is addressed by job, never by appearance', section: 3 },
  ground: { says: 'A ground says what sits on it', section: 5 },
  icon: { says: 'One icon has one meaning', section: 6 },
  line: { says: 'The container decides the line', section: 6 },
  part: { says: 'A part is placed, not restyled', section: 6 },
  type: { says: 'Type is asked for by role', section: 7 },
  character: { says: 'A character carries information', section: 7 },
  motion: { says: 'Motion is the form, moving', section: 8 },
  space: { says: 'Space first, and a box last', section: 10 },
} as const satisfies Record<string, IntentEntry>;

/** What a rule is for. Not `Intent` in `theme.ts`, which is what a colour says: both are public. */
export type RuleIntent = keyof typeof INTENTS;

export const DESIGN_DOC = 'https://github.com/umbound/design-system/blob/main/DESIGN.md';

/** `Edges are drawn (DESIGN.md §1)`, for the end of a message. */
export const citeIntent = (intent: RuleIntent) => `${INTENTS[intent].says} (DESIGN.md §${INTENTS[intent].section})`;
