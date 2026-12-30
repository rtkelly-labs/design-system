import { Sample } from './Sample';
import type { SampleMeta, SampleStory } from './Sample';

const meta: SampleMeta = {
  title: 'Front pages/Hills',
  component: Sample,
  args: { title: 'Design System' },
  parameters: { controls: { include: ['title'] } },
};

export default meta;

export const Ridgeline: SampleStory = { name: 'Ridgeline', args: { slug: 'ridgeline' } };
export const Peaks: SampleStory = { name: 'Peaks', args: { slug: 'peaks' } };
