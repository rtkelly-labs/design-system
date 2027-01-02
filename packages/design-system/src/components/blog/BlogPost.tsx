import { Fragment } from 'react';
import type React from 'react';
import { CalendarIcon, ClockIcon, PersonIcon, TagIcon } from '../../icons';
import { PageTitle } from '../PageTitle';
import { Card } from '../Card';
import { Badge } from '../Badge';
import { Divider } from '../Divider';
import { SiteLink } from '../LinkProvider';
import { deriveInitials, resolveAuthor } from './author';
import type { BlogAuthor } from './author';
import { blogPost as blogPostMessages } from '../../messages/en/shell';
import { withLabels } from '../../messages/messages';
import type { Labels } from '../../messages/messages';

export type { BlogAuthor } from './author';

const FACT = 'flex items-center gap-1.5';

/** Stands for the author's name while the sentence around it is written. No name has it. */
const NAME_HERE = '\u0000';

export interface BlogPostProps {
  /** The post's title, set as a `PageTitle`. */
  title: string;
  /** A line under the title — the standfirst. Omitted when not supplied. */
  subtitle?: string;
  /**
   * Who wrote it. Omit it for the site's own author — the byline and author
   * card render exactly as they always have. A string is a name: the default
   * author's name gets the default card whole, any other gets just that name,
   * with derived initials and no description. A `BlogAuthor` object sets every
   * field the card shows, and only those it sets are shown.
   */
  author?: string | BlogAuthor;
  /**
   * Replaces the author card under the body — the slot for anything an
   * `BlogAuthor` cannot express, such as a bio with links or several authors. It
   * is rendered inside the post's `<footer>`; `null` or `false` removes the
   * footer. The byline row still reads `author`.
   */
  authorCard?: React.ReactNode;
  /** The publication date, shown in the byline row exactly as given. */
  date: string;
  /**
   * Reading time, e.g. `'9 min read'`. Omitted from the byline row when not
   * supplied — there is no default, because a reading time nobody measured is
   * worse than no reading time at all.
   */
  readingTime?: string;
  /** Topic tags in the header. Omitted entirely when not supplied or empty. */
  tags?: string[];
  /** The article body. Wrap Markdown output in `Prose`; this applies no typography. */
  children: React.ReactNode;
  /** Words to use instead of this component's own, for this one alone (ADR 0024). */
  labels?: Labels<'blogPost'>;
}

/**
 * The editorial article shell: title, byline row, tags, rule, body.
 *
 * It composes `PageTitle`, `Badge` and `Divider` into the standard post header
 * so every article on the site agrees about where the date sits. The body is
 * yours — it applies no typography of its own, so Markdown output should be
 * wrapped in `Prose` inside it.
 *
 * `readingTime` and `tags` have no defaults, and that is deliberate: they are
 * content, not configuration, so inventing them would publish a claim nobody
 * made — a nine-thousand-word article confidently advertising "5 min read".
 * Each is simply omitted from the header when absent.
 *
 * `author` *does* default, to the site's own author. That is defensible where
 * the other two are not: the byline of a personal site is the same on almost
 * every post, where a reading time and a topic list differ on all of them. The
 * default lives outside this file, and every field of it — name, initials,
 * avatar, link, description — is overridable: pass a `BlogAuthor` for a guest
 * post, or `authorCard` for a card a `BlogAuthor` cannot describe.
 *
 * ```tsx
 * <BlogPost title="Where a theme stops applying" date="2026-08-11"
 *           readingTime="9 min read" tags={['CSS', 'Design systems']}>
 *   <Prose>{content}</Prose>
 * </BlogPost>
 *
 * <BlogPost title="A guest post" date="2026-09-01"
 *           author={{ name: 'Ada King Lovelace', url: 'https://example.com',
 *                     description: 'Analyst, Analytical Engine' }}>
 *   <Prose>{content}</Prose>
 * </BlogPost>
 * ```
 */
export const BlogPost: React.FC<BlogPostProps> = ({
  title,
  subtitle,
  author: authorProp,
  authorCard,
  date,
  readingTime,
  tags,
  children,
  labels,
}) => {
  const messages = withLabels(blogPostMessages, labels);
  // The same object while the words are the package's own, so the default author is one author.
  const author = resolveAuthor(
    authorProp,
    labels ? { name: messages.authorName, description: messages.authorDescription } : undefined,
  );
  // One sentence, cut where the name goes, so the name can be a link wherever the sentence puts it.
  const aroundName = messages.writtenBy({ name: NAME_HERE }).split(NAME_HERE);
  const name = author.url ? (
    <SiteLink href={author.url} className="text-inherit underline decoration-2 underline-offset-4">
      {author.name}
    </SiteLink>
  ) : (
    author.name
  );
  const initials = author.initials ?? deriveInitials(author.name);
  return (
    <article data-slot="blog-post" className="mx-auto max-w-[840px] px-6 py-8 text-content-primary">
      <header className="mb-10">
        <PageTitle subtitle={subtitle}>
          {title}
        </PageTitle>

        <div className="flex flex-wrap items-center gap-x-6 gap-y-3 border-y-2 border-edge-strong py-4 type-note text-accent-primary">
          <span className={FACT}><PersonIcon size="sm" /><span>{author.name}</span></span>
          <span className={FACT}><CalendarIcon size="sm" /><span>{date}</span></span>
          {readingTime && <span className={FACT}><ClockIcon size="sm" /><span>{readingTime}</span></span>}
          {tags && tags.length > 0 && (
            <div className="ms-auto flex flex-wrap gap-2">
              {tags.map((t) => (
                <Badge key={t} accent="primary">
                  #{t}
                </Badge>
              ))}
            </div>
          )}
        </div>
      </header>

      {/* The size `Prose` has, so text outside one matches the text in it. */}
      <div className="type-body">{children}</div>

      <Divider />

      {authorCard !== null && authorCard !== false && (
        <footer className="mt-12">
          {authorCard === undefined ? (
            <Card className="border-accent-primary!">
              <div className="flex items-center gap-4">
                {author.avatar ?? (
                  <div className="flex size-10 shrink-0 items-center justify-center bg-accent-primary type-heading-4 text-content-inverse">
                    {initials}
                  </div>
                )}
                <div className="min-w-0">
                  <h2 className="m-0 type-heading-4">
                    {aroundName.map((words, at) => <Fragment key={at}>{at > 0 && name}{words}</Fragment>)}
                  </h2>
                  {author.description ? <p className="m-0 type-note text-accent-secondary">{author.description}</p> : null}
                </div>
              </div>
            </Card>
          ) : (
            authorCard
          )}
        </footer>
      )}
    </article>
  );
};
