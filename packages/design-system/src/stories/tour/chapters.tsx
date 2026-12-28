import type { ReactNode } from 'react';
import {
  AnsiTarget,
  ContrastGate,
  EmphasisSpecimen,
  FormSpecimen,
  GraphicTarget,
  HueLadder,
  LevelDiptych,
  MediumTable,
  MotionSpecimen,
  RoleLookup,
  StateSpecimen,
  StepSpecimen,
  SurfaceRamp,
  TypeSpecimen,
} from './specimens';

/**
 * The tour: the whole system, seen once, in order.
 *
 * This list is the only place its order and its words are written. Storybook's `Guides/Tour` page
 * and the opening sheets of the compendium both print it. A caption says what to look at in the
 * specimen; the rule itself is in `DESIGN.md`, at `section`.
 */
export interface Chapter {
  id: string;
  title: string;
  /** The `DESIGN.md` section with the rule. */
  section: number;
  caption: string;
  specimen: ReactNode;
  /** False for a specimen that says nothing on paper. */
  print?: false;
}

export const CHAPTERS = [
  {
    id: 'Levels',
    title: 'Two surfaces',
    section: 2,
    caption: 'The same components on each Level. Neither column is computed from the other.',
    specimen: <LevelDiptych />,
  },
  {
    id: 'Surfaces',
    title: 'Four grounds',
    section: 5,
    caption: 'What each ground is for. The overlay is the only one with alpha.',
    specimen: <SurfaceRamp />,
  },
  {
    id: 'Roles',
    title: 'Roles, and the hue each declares',
    section: 3,
    caption: 'A component asks for the role on the left. The hue on the right is declared, not matched by eye.',
    specimen: <RoleLookup />,
  },
  {
    id: 'Hues',
    title: 'Ten hues',
    section: 3,
    caption: 'Base and bright, with the contrast each holds on the hardest of its three grounds.',
    specimen: <HueLadder />,
  },
  {
    id: 'Contrast',
    title: 'The contrast check',
    section: 4,
    caption: 'These counts come from running the check CI runs, on the colours in use now.',
    specimen: <ContrastGate />,
  },
  {
    id: 'Form',
    title: 'Edges and offsets',
    section: 6,
    caption: 'Three hard offsets, and a panel that asks for rounded-lg and is drawn square.',
    specimen: <FormSpecimen />,
  },
  {
    id: 'Emphasis',
    title: 'One strong thing',
    section: 6,
    caption: 'One card needs someone and one action is primary. Everything else is quiet.',
    specimen: <EmphasisSpecimen />,
  },
  {
    id: 'Type',
    title: 'Four type roles',
    section: 7,
    caption: 'Barlow for reading. Mono large and bold, or for code.',
    specimen: <TypeSpecimen />,
  },
  {
    id: 'Steps',
    title: 'One clock, two drawings',
    section: 8,
    caption: 'The loading mark as four stills. The timing is the same on both Levels, and only the drawing differs.',
    specimen: <StepSpecimen />,
  },
  {
    id: 'Motion',
    title: 'Three durations',
    section: 8,
    caption: 'Press Run. The distances match, so the difference you see is the duration.',
    specimen: <MotionSpecimen />,
    print: false,
  },
  {
    id: 'State',
    title: 'State as a word and a shape',
    section: 9,
    caption: 'An agent run. Each state can be told apart with the colour taken away.',
    specimen: <StateSpecimen />,
  },
  {
    id: 'Media',
    title: 'Three media',
    section: 7,
    caption: 'Sizes and timing belong to the medium. Video is not the web scaled up.',
    specimen: <MediumTable />,
  },
  {
    id: 'Ansi',
    title: 'Printed on a terminal',
    section: 3,
    caption: 'Sixteen slots, resolved by the function that writes the shipped terminal themes.',
    specimen: <AnsiTarget />,
  },
  {
    id: 'Graphic',
    title: 'Drawn as a graphic',
    section: 7,
    caption: 'An SVG laid out in viewBox units. A graphic has a stricter contrast floor, and hues below it are marked.',
    specimen: <GraphicTarget />,
  },
] as const satisfies readonly Chapter[];

export type ChapterId = (typeof CHAPTERS)[number]['id'];
