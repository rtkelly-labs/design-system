import { Sample } from './Sample';
import type { SampleMeta, SampleStory } from './Sample';

const meta: SampleMeta = {
  title: 'Front pages/Shapes',
  component: Sample,
  args: { title: 'Design System' },
  parameters: { controls: { include: ['title'] } },
};

export default meta;

export const DocsHome: SampleStory = { name: 'Docs home', args: { slug: 'docs-home' } };
export const ThreeSides: SampleStory = { name: 'Cube', args: { slug: 'three-sides' } };
export const Spiral: SampleStory = { name: 'Spiral', args: { slug: 'spiral' } };
