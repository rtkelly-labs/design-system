import { BlogPost } from './BlogPost';
import Capitals, { toc } from './capitals.mdx';
import { EARLIER, LATEST } from './posts';

/** The latest post. Its text is `capitals.mdx`; everything round it is `BlogPost`. */
export default function BlogPostPage() {
  return (
    <BlogPost
      post={LATEST}
      content={Capitals}
      toc={toc}
      prev={{ label: EARLIER[0]!.title, href: '/blog/' }}
      next={{ label: 'All writing', href: '/blog/' }}
    />
  );
}
