import { Sample } from './Sample';
import type { SampleMeta, SampleStory } from './Sample';

const meta: SampleMeta = {
  title: 'Pages/Blog',
  component: Sample,
  parameters: { controls: { include: [] } },
};

export default meta;

export const Blog: SampleStory = { name: 'Front page', args: { slug: 'blog' } };
export const BlogPost: SampleStory = { name: 'Post', args: { slug: 'blog-post' } };
export const BlogNote: SampleStory = { name: 'Short post', args: { slug: 'blog-note' } };
