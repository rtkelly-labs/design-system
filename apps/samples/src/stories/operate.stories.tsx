import { Sample } from './Sample';
import type { SampleMeta, SampleStory } from './Sample';

const meta: SampleMeta = {
  title: 'Pages/Operate',
  component: Sample,
  parameters: { controls: { include: [] } },
};

export default meta;

export const Settings: SampleStory = { name: 'Settings', args: { slug: 'settings' } };
export const Configuration: SampleStory = { name: 'Configuration', args: { slug: 'configuration' } };
export const Observability: SampleStory = { name: 'Observability', args: { slug: 'observability' } };
