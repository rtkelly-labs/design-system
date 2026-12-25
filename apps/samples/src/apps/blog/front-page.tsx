import { Tag } from '@rtkelly-labs/design-system';
import { Horizon } from './Horizon';
import { EARLIER, LATEST } from './posts';
import type { Post } from './posts';

const POST_HREF = '/blog-post/';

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
        sun="right-4 w-52 sm:right-12 sm:w-72 lg:right-24 lg:w-[25rem]"
        title={(
          <h1 className="-mb-[0.055em] mt-24 font-display text-7xl leading-[0.86] font-black uppercase sm:text-8xl lg:mt-28 lg:text-9xl xl:text-[10rem]">
            Ryan
            <br className="lg:hidden" /> Kelly
          </h1>
        )}
      >
        <p className="m-0 font-mono text-base font-bold text-accent-primary sm:text-lg">&gt; full_stack_engineer.exe</p>
      </Horizon>

      <section aria-labelledby="posts-title" className="px-6 py-12 lg:px-24 lg:py-16">
        <h2 id="posts-title" className="m-0 mb-8 font-display text-2xl font-bold">Writing</h2>

        <article className="mb-12 max-w-4xl">
          <Meta post={LATEST} />
          <h3 className="m-0 mt-3 font-display text-4xl leading-tight font-extrabold text-balance sm:text-5xl">
            <a href={POST_HREF} className="text-content-primary decoration-accent-primary decoration-4 underline-offset-8 hover:underline">
              {LATEST.title}
            </a>
          </h3>
          <p className="mt-5 mb-6 max-w-[62ch] text-lg leading-relaxed text-content-secondary">{LATEST.summary}</p>
          <div className="flex flex-wrap gap-2">{LATEST.topics.map((topic) => <Tag key={topic} text={topic} />)}</div>
        </article>

        <ul className="m-0 list-none border-t-2 border-edge-strong p-0">
          {EARLIER.map((post) => (
            <li key={post.title} className="grid gap-x-10 gap-y-2 border-b-2 border-edge-default py-6 lg:grid-cols-[13rem_minmax(0,1fr)]">
              <Meta post={post} />
              <div>
                <h3 className="m-0 font-display text-xl font-bold">
                  <a href={POST_HREF} className="text-content-primary decoration-accent-primary decoration-2 underline-offset-4 hover:underline">
                    {post.title}
                  </a>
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
