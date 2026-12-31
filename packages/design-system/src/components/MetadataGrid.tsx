import { forwardRef, type HTMLAttributes, type ReactNode } from 'react';
import { cn } from '../lib/recipe';
import { metadataGrid as metadataGridMessages } from '../messages/en/controls';
import { withLabels } from '../messages/messages';
import type { Labels } from '../messages/messages';

export interface MetadataGridSeries {
  /** Series title or name. */
  name: string;
  /** Current part index (e.g. 2). */
  part?: number;
  /** Total parts in the series (e.g. 5). */
  totalParts?: number;
  /** Optional destination link for the series catalog. */
  href?: string;
}

export interface MetadataGridCustomItem {
  /** Column category label (e.g. "STATUS", "AUTHOR"). */
  label: string;
  /** Primary cell content. */
  value: ReactNode;
  /** Optional link destination for the value. */
  href?: string;
}

export interface MetadataGridProps extends HTMLAttributes<HTMLDivElement> {
  /** Publication date string (e.g. "2026-09-14" or "September 14, 2026"). */
  published?: string;
  /** Estimated reading time or word count (e.g. "12 MIN READ" or "~3,400 WORDS"). */
  readTime?: string;
  /** Optional series context (e.g. { name: "Distributed // Part 02", part: 2, totalParts: 5 }). */
  series?: MetadataGridSeries;
  /** List of topic or technology tags. */
  tags?: string[];
  /** Arbitrary custom cells to override or augment standard editorial cells. */
  items?: MetadataGridCustomItem[];
  /** Words to use instead of this component's own, for this one alone (ADR 0024). */
  labels?: Labels<'metadataGrid'>;
}

/**
 * High-density 4-column brutalist metadata grid.
 *
 * Formats frontmatter, series hierarchy, and article taxonomy into a structured
 * key/value matrix. Features hard cell borders, monospace category headers, and
 * responsive 2-to-4 column reflow.
 *
 * @example
 * ```tsx
 * <MetadataGrid
 *   published="SEPTEMBER 16, 2026"
 *   readTime="14 MIN READ"
 *   series={{ name: "Distributed systems", part: 2, totalParts: 4 }}
 *   tags={["rust", "consensus", "raft"]}
 * />
 * ```
 */
export const MetadataGrid = forwardRef<HTMLDivElement, MetadataGridProps>(
  function MetadataGrid(
    {
      published,
      readTime,
      series,
      tags,
      items,
      className,
      labels,
      ...props
    },
    ref,
  ) {
    const messages = withLabels(metadataGridMessages, labels);
    return (
      <div
        ref={ref}
        data-slot="metadata-grid"
        // A query container has no width of its own, so where its parent asks for one (a flex row, a
        // shrink-to-fit box) it answers with the width of its four columns.
        className={cn('@container min-w-0 max-w-full [contain-intrinsic-inline-size:28rem]', className)}
        {...props}
      >
        <div className="grid grid-cols-2 @md:grid-cols-4 border strong:border-2 border-edge-default strong:border-edge-strong bg-surface-base type-data break-words hyphens-auto text-content-primary divide-y strong:divide-y-2 @md:divide-y-0 strong:@md:divide-y-0 @md:divide-x strong:@md:divide-x-2 divide-edge-default strong:divide-edge-strong [&>*:nth-child(even)]:border-l strong:[&>*:nth-child(even)]:border-l-2 [&>*:nth-child(even)]:border-edge-default strong:[&>*:nth-child(even)]:border-edge-strong @md:[&>*:nth-child(even)]:border-l-0 strong:@md:[&>*:nth-child(even)]:border-l-0 strong:shadow-hard-sm">
        {items ? (
          items.map((item, idx) => (
            <div
              key={`grid-custom-${idx}`}
              data-slot="metadata-grid-cell"
              className="px-3 py-3.5 flex flex-col justify-between hover:bg-surface-raised transition-colors"
            >
              <span
                data-slot="metadata-grid-label"
                className="type-label text-content-muted mb-1"
              >
                {item.label}
              </span>
              {item.href ? (
                <a
                  href={item.href}
                  className="type-data type-strong text-accent-secondary hover:underline truncate large-targets:min-h-11 large-targets:content-center"
                >
                  {item.value}
                </a>
              ) : (
                <span className="type-data type-strong text-content-primary">
                  {item.value}
                </span>
              )}
            </div>
          ))
        ) : (
          <>
            {/* 1. PUBLISHED */}
            <div
              data-slot="metadata-grid-cell"
              className="px-3 py-3.5 flex flex-col justify-between hover:bg-surface-raised transition-colors"
            >
              <span
                data-slot="metadata-grid-label"
                className="type-label text-content-muted mb-1"
              >
                {messages.published}
              </span>
              <span
                data-slot="metadata-grid-value"
                className="type-data type-strong text-content-primary"
              >
                {published ?? '—'}
              </span>
            </div>

            {/* 2. READ TIME */}
            <div
              data-slot="metadata-grid-cell"
              className="px-3 py-3.5 flex flex-col justify-between hover:bg-surface-raised transition-colors"
            >
              <span
                data-slot="metadata-grid-label"
                className="type-label text-content-muted mb-1"
              >
                {messages.readTime}
              </span>
              <span
                data-slot="metadata-grid-value"
                className="type-data type-strong text-accent-primary"
              >
                {readTime ?? '—'}
              </span>
            </div>

            {/* 3. SERIES */}
            <div
              data-slot="metadata-grid-cell"
              className="px-3 py-3.5 flex flex-col justify-between hover:bg-surface-raised transition-colors"
            >
              <span
                data-slot="metadata-grid-label"
                className="type-label text-content-muted mb-1"
              >
                {messages.series}
              </span>
              {series ? (
                series.href ? (
                  <a
                    href={series.href}
                    className="type-data type-strong text-accent-secondary hover:underline break-words large-targets:min-h-11 large-targets:content-center"
                    title={series.name}
                  >
                    {series.name}
                    {series.part !== undefined &&
                      ` (${series.part}/${series.totalParts ?? '?'})`}
                  </a>
                ) : (
                  <span
                    className="type-data type-strong text-accent-secondary break-words"
                    title={series.name}
                  >
                    {series.name}
                    {series.part !== undefined &&
                      ` (${series.part}/${series.totalParts ?? '?'})`}
                  </span>
                )
              ) : (
                <span className="type-data type-strong text-content-muted">
                  {messages.standalone}
                </span>
              )}
            </div>

            {/* 4. TAGS */}
            <div
              data-slot="metadata-grid-cell"
              className="px-3 py-3.5 flex flex-col justify-between hover:bg-surface-raised transition-colors"
            >
              <span
                data-slot="metadata-grid-label"
                className="type-label text-content-muted mb-1"
              >
                {messages.topics}
              </span>
              {tags && tags.length > 0 ? (
                <div className="flex flex-wrap gap-1.5 mt-0.5">
                  {tags.slice(0, 3).map((tag) => (
                    <span
                      key={tag}
                      className="px-1.5 py-0.5 type-label bg-surface-sunken text-content-secondary border border-edge-subtle hover:border-accent-primary hover:text-accent-primary transition-colors"
                    >
                      #{tag}
                    </span>
                  ))}
                  {tags.length > 3 && (
                    <span className="type-label text-content-muted self-center">
                      +{tags.length - 3}
                    </span>
                  )}
                </div>
              ) : (
                <span className="type-data type-strong text-content-muted">—</span>
              )}
            </div>
          </>
        )}
        </div>
      </div>
    );
  },
);

MetadataGrid.displayName = 'MetadataGrid';
