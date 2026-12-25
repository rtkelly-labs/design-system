import { cn, Tag } from '@rtkelly-labs/design-system';
import { CLEAR, Horizon } from './Horizon';
import { EARLIER, LATEST } from './posts';
import type { Post } from './posts';

/** The latest post's idea, drawn: one line that shouts, one stamp, and everything else. */
function Specimen() {
  return (
    <div aria-hidden="true" className="flex flex-col items-start gap-4 self-center border-l-8 border-accent-primary py-2 pl-8 max-lg:hidden">
      <span className="font-display text-6xl leading-none font-black uppercase">Statement</span>
      <Tag text="stamp" />
      <span className="font-sans text-lg text-content-secondary">and everything else</span>
    </div>
  );
}

function PostTitle({ post, className }: { post: Post; className: string }) {
  return post.href ? <a href={post.href} className={cn('text-content-primary decoration-accent-primary hover:underline', className)}>{post.title}</a> : post.title;
}

function Meta({ post }: { post: Post }) {
  return (
    <p className="m-0 text-sm text-content-muted">
      {post.date}, {post.minutes} min read
    </p>
  );
}

/**
 * The front page of a personal site: one name, very large, and then the posts.
 *
 * There is no header, and nothing here makes room for one: the drawing's empty
 * corner is where the shell's control sits.
 */
export default function BlogFrontPage() {
  return (
    <main id="main-content">
      <Horizon
        sun="middle"
        title={(
          <h1 className={cn('mt-0 -mb-[0.04em] font-display text-[16.5vw] lg:text-[min(16vw,12.25rem)] leading-[0.86] font-black whitespace-nowrap uppercase', CLEAR)}>
            Ryan Kelly
          </h1>
        )}
      >
        <p className="m-0 font-mono text-base font-bold text-accent-primary sm:text-lg">&gt; full_stack_engineer.exe</p>
      </Horizon>

      <section aria-labelledby="posts-title" className="px-6 py-12 lg:px-24 lg:py-16">
        <h2 id="posts-title" className="m-0 mb-8 font-display text-2xl font-bold">Writing</h2>

        <article className="mb-14 grid gap-x-16 lg:grid-cols-[minmax(0,1fr)_24rem]">
          <div>
            <Meta post={LATEST} />
            <h3 className="m-0 mt-3 font-display text-4xl leading-tight font-extrabold text-balance sm:text-5xl">
              <PostTitle post={LATEST} className="decoration-4 underline-offset-8" />
            </h3>
            <p className="mt-5 mb-6 max-w-[62ch] text-lg leading-relaxed text-content-secondary">{LATEST.summary}</p>
            <div className="flex flex-wrap gap-2">{LATEST.topics.map((topic) => <Tag key={topic} text={topic} />)}</div>
          </div>
          <Specimen />
        </article>

        <ul className="m-0 list-none border-t-2 border-edge-strong p-0">
          {EARLIER.map((post) => (
            <li key={post.title} className="grid gap-x-10 gap-y-2 border-b-2 border-edge-default py-6 lg:grid-cols-[13rem_minmax(0,1fr)]">
              <Meta post={post} />
              <div>
                <h3 className="m-0 font-display text-xl font-bold">
                  <PostTitle post={post} className="decoration-2 underline-offset-4" />
                </h3>
                <p className="mt-2 mb-0 max-w-[62ch] text-content-secondary">{post.summary}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
