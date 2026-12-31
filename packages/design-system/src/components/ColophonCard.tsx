import { ArrowUpRightIcon, CodeIcon, GlobeIcon, RssIcon, ShareIcon } from '../icons';
import { forwardRef, type HTMLAttributes } from 'react';
import { cn } from '../lib/recipe';
import { colophonCard as colophonCardMessages } from '../messages/en/controls';
import { withLabels } from '../messages/messages';
import type { Labels } from '../messages/messages';

export interface ColophonLink {
  /** Display label for the link chip. */
  label: string;
  /** Destination URL. */
  href: string;
  /** Predefined glyph category icon. */
  icon?: 'code' | 'globe' | 'share' | 'rss' | 'external';
}

export interface ColophonCardProps extends HTMLAttributes<HTMLElement> {
  /** Author name heading. The `authorName` message when left out. */
  authorName?: string;
  /** Technical role or title. The `authorRole` message when left out. */
  authorRole?: string;
  /** Biographic prose summary. The `bio` message when left out. */
  bio?: string;
  /** Oversized background watermark and emblem glyph (default '§'). */
  sectionMarker?: string;
  /** Array of social, source, or feed links. The author's own, named by the `link…` messages, when left out. */
  links?: ColophonLink[];
  /** Words to use instead of this component's own, for this one alone (ADR 0024). */
  labels?: Labels<'colophonCard'>;
}

const ICON_MAP = {
  code: CodeIcon,
  globe: GlobeIcon,
  share: ShareIcon,
  rss: RssIcon,
  external: ArrowUpRightIcon,
};

/**
 * Editorial author endnote colophon card.
 *
 * Implements a literary and technical signoff block placed at the end of essays
 * and articles. Features a prominent section mark (§), monospace bio block,
 * and action chips with hover lift.
 *
 * @example
 * ```tsx
 * <ColophonCard
 *   authorName="RYAN KELLY"
 *   authorRole="STAFF ENGINEER"
 *   bio="Distributed systems engineer building tooling."
 *   links={[{ label: 'GitHub', href: 'https://github.com/rtkelly13', icon: 'code' }]}
 * />
 * ```
 */
export const ColophonCard = forwardRef<HTMLElement, ColophonCardProps>(
  function ColophonCard(
    {
      authorName: givenName,
      authorRole: givenRole,
      bio: givenBio,
      sectionMarker = '§',
      links: givenLinks,
      className,
      labels,
      ...props
    },
    ref,
  ) {
    const messages = withLabels(colophonCardMessages, labels);
    const authorName = givenName ?? messages.authorName;
    const authorRole = givenRole ?? messages.authorRole;
    const bio = givenBio ?? messages.bio;
    const links: ColophonLink[] = givenLinks ?? [
      { label: messages.linkGitHub, href: 'https://github.com/rtkelly13', icon: 'code' },
      { label: messages.linkBlog, href: 'https://ryankelly.dev', icon: 'globe' },
      { label: messages.linkShare, href: 'https://twitter.com', icon: 'share' },
      { label: messages.linkRss, href: '/feed.xml', icon: 'rss' },
    ];
    return (
      <aside
        ref={ref}
        data-slot="colophon-card"
        className={cn(
          '@container min-w-0 max-w-full [contain-intrinsic-inline-size:36rem] border strong:border-2 border-edge-default strong:border-edge-strong bg-surface-base text-content-primary p-6 strong:shadow-hard-md relative overflow-hidden',
          className,
        )}
        {...props}
      >
        {/* Background oversized section watermark */}
        <div
          data-slot="colophon-card-watermark"
          className="absolute -right-2 -bottom-6 type-stat text-9xl leading-none text-content-primary/5 select-none pointer-events-none"
          aria-hidden="true"
        >
          {sectionMarker}
        </div>

        <div className="relative z-10 flex flex-col @xl:flex-row gap-6 items-start">
          {/* Section glyph marker box */}
          <div
            data-slot="colophon-card-marker"
            className="w-12 h-12 shrink-0 border-2 border-accent-primary bg-surface-raised flex items-center justify-center type-heading-3 text-accent-primary strong:shadow-hard-sm"
          >
            {sectionMarker}
          </div>

          {/* Content & Bio block */}
          <div className="flex-1 space-y-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <h4
                  data-slot="colophon-card-name"
                  className="type-heading-4 text-content-primary"
                >
                  {authorName}
                </h4>
                <span className="w-1.5 h-3 bg-accent-primary animate-pulse motion-reduce:animate-none" />
              </div>
              <div
                data-slot="colophon-card-role"
                className="type-label text-accent-secondary"
              >
                {authorRole}
              </div>
            </div>

            <p
              data-slot="colophon-card-bio"
              className="type-body text-content-secondary max-w-2xl"
            >
              {bio}
            </p>

            {/* Action Chips */}
            {links && links.length > 0 && (
              <div
                data-slot="colophon-card-links"
                className="flex flex-wrap gap-2 pt-2"
              >
                {links.map((link) => {
                  const Icon = link.icon ? ICON_MAP[link.icon] : ArrowUpRightIcon;
                  return (
                    <a
                      key={link.label}
                      href={link.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="group inline-flex items-center gap-1.5 px-3 py-1.5 large-targets:min-h-11 border border-edge-default bg-surface-raised type-label text-control-xs text-content-primary hover:bg-surface-overlay hover:text-content-inverse hover:border-edge-strong transition-all strong:shadow-hard-sm hover:-translate-x-0.5 hover:-translate-y-0.5 motion-reduce:duration-0 motion-reduce:hover:translate-x-0 motion-reduce:hover:translate-y-0"
                    >
                      <Icon />
                      <span>{link.label}</span>
                    </a>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </aside>
    );
  },
);

ColophonCard.displayName = 'ColophonCard';
