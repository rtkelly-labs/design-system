import { Sample } from './Sample';
import type { SampleMeta, SampleStory } from './Sample';

const meta: SampleMeta = {
  title: 'Pages/Publish',
  component: Sample,
  parameters: { controls: { include: [] } },
};

export default meta;

export const LandingPage: SampleStory = { name: 'Landing page', args: { slug: 'landing-page' } };
export const LandingVerdict: SampleStory = { name: 'Verdict landing page', args: { slug: 'landing-verdict' } };
export const ReviewReport: SampleStory = { name: 'Review report', args: { slug: 'review-report' } };
