import { forwardRef } from 'react';
import type { HTMLAttributes, ReactNode } from 'react';
import { CheckCircleIcon, ErrorIcon, InfoIcon, WarningIcon } from '../icons';
import { semanticTokens } from '../lib/theme';
import { cn } from '../lib/recipe';
import { STATUS_FILL } from '../lib/statusFill';
import { noteBlock as noteBlockMessages } from '../messages/en/controls';
import { withLabels } from '../messages/messages';
import type { Labels } from '../messages/messages';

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
  /** What kind of aside it is, which picks the icon, the accent and the default title. Defaults to `note`. */
  type?: 'note' | 'tip' | 'warning' | 'important';
  /** The label beside the icon. Defaults to the type's own word, a message named as the type is. */
  title?: string;
  /** Words to use instead of this component's own, for this one alone (ADR 0024). */
  labels?: Labels<'noteBlock'>;
  /** The note itself. */
  children: ReactNode;
}

/** An aside set apart from running text. `className`, `style`, `ref` and `div` attributes go to its frame. */
export const NoteBlock = forwardRef<HTMLDivElement, NoteBlockProps>(function NoteBlock(
  { type = 'note', title, children, className, style, labels, ...props },
  ref,
) {
  const messages = withLabels(noteBlockMessages, labels);
  const getStyle = () => {
    switch (type) {
      case 'tip':
        return {
          borderColor: semanticTokens.intent.success,
          color: semanticTokens.intent.success,
          icon: CheckCircleIcon,
        };
      case 'warning':
        return {
          borderColor: semanticTokens.intent.warning,
          color: semanticTokens.intent.warning,
          icon: WarningIcon,
        };
      case 'important':
        return {
          borderColor: semanticTokens.accent.secondary,
          color: semanticTokens.accent.secondary,
          icon: ErrorIcon,
        };
      default:
        return {
          borderColor: semanticTokens.intent.info,
          color: semanticTokens.intent.info,
          icon: InfoIcon,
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
          className={cn('min-w-0 wrap-anywhere type-heading-4', type === 'warning' && ['border-2 px-1', STATUS_FILL.warning])}
          style={type === 'warning' ? undefined : { color: config.color }}
        >
          {title || messages[type]}
        </span>
      </div>
      {/* In an article its paragraphs have margins, which the box's padding is instead of. */}
      <div className="wrap-anywhere type-body text-content-primary [&>:first-child]:mt-0 [&>:last-child]:mb-0">
        {children}
      </div>
    </div>
  );
});
