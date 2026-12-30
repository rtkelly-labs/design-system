import { BlogPost } from './BlogPost';
import Capitals, { toc } from './capitals.mdx';
import Corner, { toc as cornerToc } from './corner.mdx';
import { EARLIER, LATEST } from './posts';

/** The latest post. Its text is `capitals.mdx`; everything round it is `BlogPost`. */
export default function BlogPostPage() {
  return (
    <BlogPost
      post={LATEST}
      content={Capitals}
      toc={toc}
      prev={{ label: EARLIER[0]!.title, href: '/blog-note/' }}
      next={{ label: 'All writing', href: '/blog/' }}
    />
  );
}

/** A short one, from `corner.mdx`: the same page with far less in it. */
export function BlogNotePage() {
  return (
    <BlogPost
      post={EARLIER[0]!}
      content={Corner}
      toc={cornerToc}
      prev={{ label: 'All writing', href: '/blog/' }}
      next={{ label: LATEST.title, href: '/blog-post/' }}
    />
  );
}
