import { forwardRef } from 'react';
import type { HTMLAttributes, ReactNode } from 'react';
import { CheckCircleIcon, ErrorIcon, InfoIcon, WarningIcon } from '../icons';
import { semanticTokens } from '../lib/theme';
import { cn } from '../lib/recipe';
import { STATUS_FILL } from '../lib/statusFill';

/**
 * The hard shadow in the note's own colour, behind `strong:`: quiet is the default (DESIGN.md §6), so
 * a note on a bare page is its frame alone, and a note inside a strong molecule lifts. Literal
 * strings, because Tailwind reads the source text.
 */
const STRONG_SHADOW = {
  note: 'strong:shadow-hard-intent-info',
  tip: 'strong:shadow-hard-intent-success',
  warning: 'strong:shadow-hard-intent-warning',
  important: 'strong:shadow-hard-accent-secondary',
} as const;

export interface NoteBlockProps extends Omit<HTMLAttributes<HTMLDivElement>, 'title'> {
  type?: 'note' | 'tip' | 'warning' | 'important';
  /** The label beside the icon. Defaults to the type's own word. */
  title?: string;
  children: ReactNode;
}

/** An aside set apart from running text. `className`, `style`, `ref` and `div` attributes go to its frame. */
export const NoteBlock = forwardRef<HTMLDivElement, NoteBlockProps>(function NoteBlock(
  { type = 'note', title, children, className, style, ...props },
  ref,
) {
  const getStyle = () => {
    switch (type) {
      case 'tip':
        return {
          borderColor: semanticTokens.intent.success,
          color: semanticTokens.intent.success,
          icon: CheckCircleIcon,
          defaultTitle: 'PRO TIP'
        };
      case 'warning':
        return {
          borderColor: semanticTokens.intent.warning,
          color: semanticTokens.intent.warning,
          icon: WarningIcon,
          defaultTitle: 'WARNING'
        };
      case 'important':
        return {
          borderColor: semanticTokens.accent.secondary,
          color: semanticTokens.accent.secondary,
          icon: ErrorIcon,
          defaultTitle: 'IMPORTANT'
        };
      default:
        return {
          borderColor: semanticTokens.intent.info,
          color: semanticTokens.intent.info,
          icon: InfoIcon,
          defaultTitle: 'NOTE'
        };
    }
  };

  const config = getStyle();
  const Icon = config.icon;

  return (
    <div
      ref={ref}
      {...props}
      data-slot="note-block"
      className={cn('my-6 border bg-surface-base px-6 py-5 strong:border-2', STRONG_SHADOW[type], className)}
      style={{
        borderColor: config.borderColor,
        ...style,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '0.6rem' }}>
        <Icon size="md" color={config.color} />
        {/* DESIGN.md §6: a warning's label is a filled mark, its word on `statusGround.warning`. */}
        <span
          className={type === 'warning' ? cn('border-2 px-1', STATUS_FILL.warning) : undefined}
          style={{
            fontFamily: semanticTokens.font.display,
            fontWeight: 800,
            fontSize: '0.875rem',
            ...(type === 'warning' ? {} : { color: config.color }),
          }}
        >
          {title || config.defaultTitle}
        </span>
      </div>
      {/* In an article its paragraphs have margins, which the box's padding is instead of. */}
      <div className="[&>:first-child]:mt-0 [&>:last-child]:mb-0" style={{ fontFamily: semanticTokens.font.body, fontSize: '0.875rem', color: semanticTokens.text.primary, lineHeight: 1.6 }}>
        {children}
      </div>
    </div>
  );
});
