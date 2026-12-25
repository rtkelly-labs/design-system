import type { ComponentType } from 'react';
import { cn, DocPager, Prose, TableOfContents, Tag } from '@rtkelly-labs/design-system';
import type { DocPagerProps, TocEntry } from '@rtkelly-labs/design-system';
import { CLEAR, Horizon } from './Horizon';
import type { Post } from './posts';

/** Code by role. Shiki names a custom property for each kind of token; these say which role it is. */
const CODE = [
  '[--shiki-foreground:var(--ds-text-primary)] [--shiki-token-keyword:var(--ds-accent-secondary)]',
  '[--shiki-token-constant:var(--ds-accent-tertiary)] [--shiki-token-string:var(--ds-intent-success)]',
  '[--shiki-token-string-expression:var(--ds-intent-success)] [--shiki-token-comment:var(--ds-text-muted)]',
  '[--shiki-token-function:var(--ds-accent-primary)] [--shiki-token-parameter:var(--ds-text-primary)]',
  '[--shiki-token-punctuation:var(--ds-text-secondary)] [--shiki-token-link:var(--ds-accent-primary)]',
  '[--shiki-token-inserted:var(--ds-intent-success)] [--shiki-token-deleted:var(--ds-intent-danger)]',
];

/**
 * The page a post is read on, whatever the post is: it is given what is known
 * about one and its MDX. The title is set once, on the drawing: a banner that
 * repeats the title above the title spends the first screen saying it twice.
 */
export function BlogPost({
  post,
  content: Content,
  toc,
  prev,
  next,
}: {
  post: Post;
  content: ComponentType;
  toc: readonly TocEntry[];
} & Pick<DocPagerProps, 'prev' | 'next'>) {
  return (
    <main id="main-content">
      <article>
        <Horizon
          sun="side"
          title={(
            <h1 className={cn('mt-0 -mb-[0.03em] max-w-[14ch] font-display text-4xl leading-[0.95] font-black text-balance uppercase sm:text-6xl lg:text-7xl', CLEAR)}>
              {post.title}
            </h1>
          )}
        >
          <p className="m-0 text-content-secondary">{post.date}, {post.minutes} min read</p>
        </Horizon>

        <div className="grid gap-x-16 px-6 py-10 lg:grid-cols-[minmax(0,68ch)_14rem] lg:px-24 lg:py-14">
          <div className="min-w-0">
            <Prose className={cn('text-lg', CODE)}>
              <Content />
            </Prose>
            <div className="mt-10 flex flex-wrap gap-2">{post.topics.map((topic) => <Tag key={topic} text={topic} />)}</div>
            <DocPager className="mt-10" prev={prev} next={next} />
          </div>
          <aside className="max-lg:hidden">
            {/* A short post is its own contents. */}
            {toc.length > 2 ? <div className="sticky top-10"><TableOfContents toc={toc} /></div> : null}
          </aside>
        </div>
      </article>
    </main>
  );
}
