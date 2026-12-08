import type { ReactNode, ElementType } from 'react';
import { cn } from '../lib/recipe';
import { accentTextClass } from '../lib/accentClasses';
import { shapeClass } from '../lib/shape';
import type { AccentToken } from '../lib/theme';
import type { ControlSize } from '../theme/media';
import { Inline } from './Inline';
import { Toolbar } from './Toolbar';


export interface PageHeaderProps {
  /** Rendered bracketed + uppercased as `[ TITLE ]`. */
  title: string;
  /** Mono strapline under the title, prefixed with the `>` prompt glyph. */
  subtitle?: ReactNode;
  /** Optional leading glyph — a lucide icon or SVG component. */
  icon?: ElementType<{ className?: string }>;
  /** Themes the icon + prompt glyph. */
  accent?: AccentToken;
  /** Extra header content (badges, admin notes) below the subtitle. */
  children?: ReactNode;
  /**
   * The page's actions, on the title's line at its end — a `Button`, a few.
   * They sit on the title's centre line, and on a phone wrap under it. Their
   * step is the header's `controlSize`.
   */
  actions?: ReactNode;
  /**
   * The control step of the actions (ADR 0012). Unset, the step of the
   * header's container, `md` outside any.
   */
  controlSize?: ControlSize;
  /** Custom container class name override. */
  className?: string;
}

/**
 * The header a page opens with: its title in brackets — one of the page's one
 * or two bracketed marks (DESIGN.md §7) — a `>` strapline under it, and the
 * page's actions on the title's line.
 *
 * The title's line is a `Toolbar` (ADR 0012): the actions sit on the title's
 * centre line at its end, take the header's `controlSize`, and wrap under the
 * title on a phone. A server component.
 */
export function PageHeader({
  title,
  subtitle,
  icon: Icon,
  accent = 'primary',
  children,
  actions,
  controlSize,
  className = '',
}: PageHeaderProps) {
  const accentText = accentTextClass(accent);

  return (
    <header data-slot="page-header" className={cn('bg-surface-raised px-6 pt-8 pb-10', className)}>
      {/* The title's line is a toolbar: the title leads, the actions trail on
          its centre line (ADR 0012) and wrap under it on a phone. The icon and
          the title are one cluster that never wraps apart, 16px apart as before. */}
      <Toolbar className="mb-4" controlSize={controlSize} actions={actions}>
        <Inline gap="lg" wrap={false}>
          {Icon && <Icon className={cn('h-10 w-10', accentText)} />}
          <h1
            data-shape="title"
            className={cn('font-display text-4xl font-bold uppercase text-content-primary md:text-6xl', shapeClass('title'))}
          >
            [ {title} ]
          </h1>
        </Inline>
      </Toolbar>
      {subtitle && (
        <p data-shape="phrase" className={cn('mt-4 font-mono text-lg text-content-muted', shapeClass('phrase'))}>
          <span className={accentText}>&gt;</span> {subtitle}
        </p>
      )}
      {children}
    </header>
  );
}
