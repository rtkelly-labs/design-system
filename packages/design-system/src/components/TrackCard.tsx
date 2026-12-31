import { ArrowRightIcon, CheckIcon, LockIcon } from '../icons';
import { type CSSProperties, forwardRef, type HTMLAttributes } from 'react';
import { cn } from '../lib/recipe';
import { trackCard as trackCardMessages } from '../messages/en/controls';
import { withLabels } from '../messages/messages';
import type { Labels } from '../messages/messages';

export type TrackItemStatus = 'completed' | 'current' | 'upcoming';

export interface TrackItem {
  /** Unique milestone identifier. */
  id: string;
  /** Formatted numerical index (e.g. "01", "02"). */
  number: string;
  /** Milestone title. */
  title: string;
  /** Estimated duration or word count (e.g. "15 min"). */
  duration?: string;
  /** Current completion status. */
  status: TrackItemStatus;
  /** Destination link for available milestone articles. */
  href?: string;
  /** Optional summary or key topic description. */
  summary?: string;
}

export interface TrackCardProps extends HTMLAttributes<HTMLDivElement> {
  /** Track sequence identifier (e.g. "01" or "02"). */
  trackNumber: string | number;
  /** Curriculum or series title (e.g. "DISTRIBUTED LOG ARCHITECTURES"). */
  title: string;
  /** Short curriculum or learning path summary. */
  description?: string;
  /** Ordered list of milestones in the series. */
  items: TrackItem[];
  /** Words to use instead of this component's own, for this one alone (ADR 0024). */
  labels?: Labels<'trackCard'>;
}

/**
 * Multi-part curriculum and learning track card.
 *
 * Implements structured learning navigation with brutalist segmented progress bars,
 * numbered milestones, and hover-elevated task item rows with hard offset shadows.
 *
 * @example
 * ```tsx
 * <TrackCard
 *   trackNumber="01"
 *   title="Mini-Kafka engine"
 *   description="A comprehensive deep-dive into append-only commit logs."
 *   items={[
 *     { id: '1', number: '01', title: 'Segment Storage', status: 'completed' },
 *     { id: '2', number: '02', title: 'Index Memory Maps', status: 'current' },
 *   ]}
 * />
 * ```
 */
export const TrackCard = forwardRef<HTMLDivElement, TrackCardProps>(
  function TrackCard(
    {
      trackNumber,
      title,
      description,
      items,
      className,
      labels,
      ...props
    },
    ref,
  ) {
    const messages = withLabels(trackCardMessages, labels);
    const completedCount = items.filter((i) => i.status === 'completed').length;
    const totalCount = items.length;
    const progressPct =
      totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

    const progressStyle: CSSProperties = { width: `${progressPct}%` };

    return (
      <div
        ref={ref}
        data-slot="track-card"
        className={cn(
          'border strong:border-2 border-edge-default strong:border-edge-strong bg-surface-base text-content-primary strong:shadow-hard-lg',
          className,
        )}
        {...props}
      >
        {/* Top Track Header Bar */}
        <div
          data-slot="track-card-header"
          className="flex flex-wrap items-center justify-between gap-3 border-b strong:border-b-2 border-edge-subtle strong:border-edge-strong bg-surface-raised px-4 py-3"
        >
          <div className="flex items-center gap-2.5">
            <span
              data-slot="track-card-badge"
              className="px-2 py-0.5 type-label tabular-nums bg-accent-primary text-content-inverse"
            >
              {messages.track(trackNumber)}
            </span>
            <span
              data-slot="track-card-title"
              className="type-label text-content-secondary"
            >
              {title}
            </span>
          </div>
          <div
            data-slot="track-card-stats"
            className="type-note type-strong tabular-nums text-content-muted"
          >
            {messages.progress(completedCount, totalCount, progressPct)}
          </div>
        </div>

        {/* Description & Progress Section */}
        <div
          data-slot="track-card-summary"
          className="border-b strong:border-b-2 border-edge-subtle strong:border-edge-strong bg-surface-raised/40 p-4 space-y-3"
        >
          {description && (
            <p
              data-slot="track-card-description"
              className="type-body text-content-secondary"
            >
              {description}
            </p>
          )}

          {/* Brutalist Progress Bar */}
          <div className="space-y-1">
            <div
              data-slot="track-card-progress-bar"
              className="h-3 w-full border border-edge-default strong:border-edge-strong bg-surface-base p-0.5"
            >
              <div
                data-slot="track-card-progress-fill"
                className="h-full bg-intent-success transition-all duration-500 ease-out"
                style={progressStyle}
              />
            </div>
            <div className="flex justify-between type-note type-strong tabular-nums text-content-muted">
              <span>{messages.start}</span>
              <span>{messages.target(totalCount)}</span>
              <span>{messages.ready}</span>
            </div>
          </div>
        </div>

        {/* Track Milestones / Item Rows */}
        <div
          data-slot="track-card-items"
          className="divide-y divide-edge-subtle"
        >
          {items.map((item) => {
            const isCompleted = item.status === 'completed';
            const isCurrent = item.status === 'current';
            const isUpcoming = item.status === 'upcoming';

            const content = (
              <div
                data-slot="track-card-item-row"
                className={cn(
                  'group flex items-center justify-between gap-4 px-4 py-3 transition-colors duration-150',
                  isCurrent
                    ? 'bg-surface-raised'
                    : isCompleted
                      ? 'hover:bg-surface-raised'
                      : 'hover:bg-surface-raised/40',
                )}
              >
                <div className="flex items-center gap-3 min-w-0">
                  {/* Index / Status Icon */}
                  <div
                    data-slot="track-card-item-icon"
                    className={cn(
                      'w-6 h-6 shrink-0 flex items-center justify-center type-note type-strong tabular-nums border',
                      isCompleted
                        ? 'bg-intent-success border-intent-success text-content-inverse'
                        : isCurrent
                          ? 'bg-accent-primary border-accent-primary text-content-inverse'
                          : 'border-edge-default text-content-muted',
                    )}
                  >
                    {isCompleted ? (
                      <CheckIcon size="sm" />
                    ) : isUpcoming ? (
                      <LockIcon />
                    ) : (
                      item.number
                    )}
                  </div>

                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className={cn(
                          'type-label truncate',
                          isCurrent
                            ? 'text-content-primary'
                            : isCompleted
                              ? 'text-content-secondary'
                              : 'text-content-muted',
                        )}
                      >
                        {item.title}
                      </span>
                      {isCurrent && (
                        <span className="px-1.5 py-0.5 type-status bg-accent-secondary text-content-inverse">
                          {messages.active}
                        </span>
                      )}
                    </div>
                    {item.summary && (
                      <p className="type-note text-content-muted line-clamp-1 mt-0.5">
                        {item.summary}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  {item.duration && (
                    <span className="type-note type-strong tabular-nums text-content-muted">
                      {item.duration}
                    </span>
                  )}
                  {item.href ? (
                    <ArrowRightIcon size="sm"
 
 className="text-content-muted group-hover:text-accent-primary group-hover:translate-x-0.5 transition-all" />
                  ) : (
                    <span className="type-note type-strong tabular-nums text-content-muted">
                      {messages.comingSoon}
                    </span>
                  )}
                </div>
              </div>
            );

            if (item.href) {
              return (
                <a
                  key={item.id}
                  href={item.href}
                  className="block no-underline"
                >
                  {content}
                </a>
              );
            }

            return <div key={item.id}>{content}</div>;
          })}
        </div>
      </div>
    );
  },
);

TrackCard.displayName = 'TrackCard';
