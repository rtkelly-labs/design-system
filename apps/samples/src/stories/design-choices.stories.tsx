import { Sample } from './Sample';
import type { SampleMeta, SampleStory } from './Sample';

const meta: SampleMeta = {
  title: 'Pages/Design choices',
  component: Sample,
  parameters: { controls: { include: [] } },
};

export default meta;

export const CardPalette: SampleStory = { name: 'Colour by role', args: { slug: 'card-palette' } };
export const CardType: SampleStory = { name: 'Three voices', args: { slug: 'card-type' } };
export const CardComponents: SampleStory = { name: 'Hard edges', args: { slug: 'card-components' } };
export const CardLevels: SampleStory = { name: 'Two Levels', args: { slug: 'card-levels' } };
export const CardStatus: SampleStory = { name: 'Accent and status', args: { slug: 'card-status' } };
