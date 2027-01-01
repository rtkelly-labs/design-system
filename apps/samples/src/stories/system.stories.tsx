import { Sample } from './Sample';
import type { SampleMeta, SampleStory } from './Sample';

const meta: SampleMeta = {
  title: 'Pages/System',
  component: Sample,
  parameters: { controls: { include: [] } },
};

export default meta;

export const Display: SampleStory = { name: 'Display', args: { slug: 'display' } };
export const Colours: SampleStory = { name: 'Colour finder', args: { slug: 'colours' } };
export const Code: SampleStory = { name: 'Code colours', args: { slug: 'code' } };
export const Backgrounds: SampleStory = { name: 'Backgrounds', args: { slug: 'backgrounds' } };
export const Sandbox: SampleStory = { name: 'Sandbox', args: { slug: 'sandbox' } };
export const Experiments: SampleStory = { name: 'Experiments', args: { slug: 'experiments' } };
export const DesignSandbox: SampleStory = { name: 'Design sandbox', args: { slug: 'design-sandbox' } };
export const AtomicLadder: SampleStory = { name: 'Atomic ladder', args: { slug: 'atomic-ladder' } };
