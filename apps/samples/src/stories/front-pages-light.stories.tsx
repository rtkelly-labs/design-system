import { Sample } from './Sample';
import type { SampleMeta, SampleStory } from './Sample';

const meta: SampleMeta = {
  title: 'Front pages/Light',
  component: Sample,
  args: { title: 'Design System' },
  parameters: { controls: { include: ['title'] } },
};

export default meta;

export const Eclipse: SampleStory = { name: 'Eclipse', args: { slug: 'eclipse' } };
export const Horizon: SampleStory = { name: 'Horizon', args: { slug: 'horizon' } };
export const StillWater: SampleStory = { name: 'Still water', args: { slug: 'still-water' } };
export const Moonrise: SampleStory = { name: 'Moonrise', args: { slug: 'moonrise' } };
export const Lines: SampleStory = { name: 'Lines', args: { slug: 'lines' } };
