import { SAMPLE_GROUPS } from '../samples/registry.ts';
import type { SampleDef } from '../samples/registry.ts';

/** Where a sample is in the sidebar: its group in the menu. The front pages, which have parts, come first and by those. */
export function storyTitle({ group, part }: SampleDef): string {
  const { title } = SAMPLE_GROUPS.find(({ id }) => id === group)!;
  return part ? `${title}/${part}` : `Pages/${title}`;
}

/** The id Storybook gives a sample's story, whose export is its slug in PascalCase. */
export const storyId = (sample: SampleDef) => `${storyTitle(sample).toLowerCase().replaceAll(/[^a-z]+/g, '-')}--${sample.slug}`;

/** Samples that are no story. The desktop opens the others in windows by their addresses, which are not there in a Storybook. */
export const NO_STORY: readonly string[] = ['desktop'];
