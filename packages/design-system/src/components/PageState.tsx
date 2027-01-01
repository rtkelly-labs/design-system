import type { HTMLAttributes, ReactNode, RefAttributes } from 'react';
import { CheckCircleIcon, ErrorIcon, InfoIcon, WarningIcon, type Icon } from '../icons';
import { recipe } from '../lib/recipe';
import type { Intent } from '../lib/theme';

const ICON: Readonly<Record<Intent, Icon>> = { info: InfoIcon, success: CheckCircleIcon, warning: WarningIcon, danger: ErrorIcon };

const pageState = recipe({
  slots: {
    root: 'min-w-0 max-w-full',
    headline: 'm-0 flex items-start gap-2 type-heading-2',
    // One line high, so that a headline is as tall with an icon as without, and the icon is level with its first line.
    icon: 'h-lh',
    words: 'min-w-0 wrap-anywhere text-pretty',
    detail: 'mt-1 wrap-anywhere type-body text-content-secondary',
  },
  variants: {
    intent: {
      none: { headline: 'text-content-primary' },
      info: { headline: 'text-intent-info' },
      success: { headline: 'text-intent-success' },
      warning: { headline: 'text-intent-warning' },
      danger: { headline: 'text-intent-danger' },
    },
  },
  defaultVariants: { intent: 'none' },
});

export interface PageStateProps extends Omit<HTMLAttributes<HTMLDivElement>, 'className'> {
  /** The state, as one short sentence with its number in it: `2 of 11 jobs are failing`. */
  headline: ReactNode;
  /** What the state means. Leave it out where there is nothing to judge, such as `No jobs yet`. */
  intent?: Intent;
  /** The rest in plain words: the reason, or the other counts, worst first. */
  children?: ReactNode;
  /** Merged into the root's classes. */
  className?: string;
}

/**
 * What a page says today, before anything else on it: one sentence in the colour of its state, then the reason.
 *
 * Put it first on a page people open to find out how something stands. It takes the place of a sentence that
 * describes the page (DESIGN.md §10, The first screen). One to a page.
 *
 * It is plain text and announces nothing. Where the page refreshes itself and a change should be read out, pass
 * `role="status"`. For the outcome of an assessment, use `VerdictBand`; for a page with nothing on it, `EmptyState`.
 *
 * ```tsx
 * <PageState intent="danger" headline="2 of 11 jobs are failing">9 passed on their last run.</PageState>
 * ```
 */
export function PageState(
  { ref, headline, intent, children, className, ...props }: PageStateProps & RefAttributes<HTMLDivElement>,
) {
  const styles = pageState({ intent: intent ?? 'none' });
  const StateIcon = intent && ICON[intent];
  return (
    <div ref={ref} data-slot="page-state" data-intent={intent} className={styles.root({ class: className })} {...props}>
      <div data-slot="page-state-headline" className={styles.headline()}>
        {StateIcon ? <StateIcon className={styles.icon()} /> : null}
        <div className={styles.words()}>{headline}</div>
      </div>
      {children != null ? <div data-slot="page-state-detail" className={styles.detail()}>{children}</div> : null}
    </div>
  );
}
