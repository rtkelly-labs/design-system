import type { ReactNode } from 'react';
import { CapitalsSpecimen, ContrastGate, EmphasisSpecimen, FormSpecimen, LevelDiptych, ReaderSpecimen, StateSpecimen } from '../tour/specimens';

/** The specimen shown under each belief, by its id. `parse.test.ts` holds it to `DESIGN.md` §1. */
export const SPECIMENS: Readonly<Record<string, ReactNode>> = {
  'two-surfaces-each-drawn-on-its-own-terms': <LevelDiptych />,
  'edges-are-drawn': <FormSpecimen />,
  'emphasis-is-a-budget': <EmphasisSpecimen />,
  'capitals-are-signposts': <CapitalsSpecimen />,
  'colour-is-a-job': <ContrastGate />,
  'say-exactly-what-happens': <StateSpecimen />,
  'the-design-leads-and-the-reader-can-change-it': <ReaderSpecimen />,
};
