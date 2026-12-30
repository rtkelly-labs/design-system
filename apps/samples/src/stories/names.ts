import { SAMPLE_GROUPS } from '../samples/registry.ts';
import type { SampleDef } from '../samples/registry.ts';

/** Where a sample is in the sidebar: its group in the menu. The front pages, which have parts, come first and by those. */
export function storyTitle({ group, part }: SampleDef): string {
  const { title } = SAMPLE_GROUPS.find(({ id }) => id === group)!;
  return part ? `${title}/${part}` : `Pages/${title}`;
}

/** The id Storybook gives a sample's story, whose export is its slug in PascalCase. */
export const storyId = (sample: SampleDef) => `${storyTitle(sample).toLowerCase().replaceAll(/[^a-z]+/g, '-')}--${sample.slug}`;

/** The address of a sample's story by itself, for a frame. Storybook serves every story from the one page. */
export const storyPage = (sample: SampleDef) => `iframe.html?id=${storyId(sample)}&viewMode=story`;
