import { Sample } from './Sample';
import type { SampleMeta, SampleStory } from './Sample';

const meta: SampleMeta = {
  title: 'Pages/Work',
  component: Sample,
  parameters: { controls: { include: [] } },
};

export default meta;

export const Kanban: SampleStory = { name: 'Kanban board', args: { slug: 'kanban' } };
export const Inbox: SampleStory = { name: 'Inbox', args: { slug: 'inbox' } };
export const Calendar: SampleStory = { name: 'Calendar', args: { slug: 'calendar' } };
export const Editor: SampleStory = { name: 'IDE', args: { slug: 'editor' } };
export const Desktop: SampleStory = { name: 'Desktop', args: { slug: 'desktop' } };
export const PullRequest: SampleStory = { name: 'Pull request', args: { slug: 'pull-request' } };
