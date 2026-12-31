import { forwardRef } from 'react';
import { BellIcon, CheckIcon, ClockIcon } from '../icons';
import { cn } from '../lib/recipe';
import { severityAccent, severityLabel, type AlertState, type Severity } from '../lib/severity';
import { filledIntent, isIntent } from '../lib/statusFill';
import type { Intent } from '../lib/theme';
import { Badge, type BadgeProps } from './Badge';

export interface SeverityBadgeProps extends Omit<BadgeProps, 'accent' | 'children'> {
  /** A log level, an alert state or an alert severity. */
  severity: Severity;
  /**
   * How live the alert is, said in the same badge after its severity. The colour still comes from
   * `severity`; the state decides how much of the badge it covers.
   */
  state?: AlertState;
  /** Replaces the last word of the badge, in sentence case: the state when there is one, else the severity. */
  children?: BadgeProps['children'];
}

const INK: Record<Intent, string> = {
  info: 'text-intent-info',
  success: 'text-intent-success',
  warning: 'text-intent-warning',
  danger: 'text-intent-danger',
};

const EDGE: Record<Intent, string> = {
  info: 'border-intent-info strong:border-intent-info',
  success: 'border-intent-success strong:border-intent-success',
  warning: 'border-intent-warning strong:border-intent-warning',
  danger: 'border-intent-danger strong:border-intent-danger',
};

/** The shape beside the state, so firing and pending differ without the fill, which `info` does not have. */
const STATE_ICON = { firing: BellIcon, pending: ClockIcon, resolved: CheckIcon, acknowledged: null, silenced: null };

/**
 * A `Badge` whose colour comes from a fixed observability vocabulary — log
 * levels, alert states and severities — rather than from the caller, so
 * "error" cannot be painted as a success anywhere on a page.
 *
 * With `state`, one badge says how bad an alert is and how live it is. It is
 * filled while the alert is firing, has a coloured edge while it is pending,
 * and is plain after that. An acknowledged alert keeps its severity's colour
 * on the word; a silenced or resolved one does not.
 */
export const SeverityBadge = forwardRef<HTMLSpanElement, SeverityBadgeProps>(function SeverityBadge(
  { severity, state, children, className, ...props },
  ref,
) {
  const accent = severityAccent(severity);
  if (!state) {
    return (
      <Badge ref={ref} data-slot="severity-badge" data-severity={severity} status accent={accent} {...props} className={cn('whitespace-nowrap', className)}>
        {children ?? severityLabel(severity)}
      </Badge>
    );
  }

  const intent = isIntent(accent) ? accent : undefined;
  const live = state === 'firing' || state === 'pending';
  const filled = state === 'firing' && filledIntent(accent) !== undefined;
  const Icon = STATE_ICON[state];
  return (
    <Badge
      ref={ref}
      data-slot="severity-badge"
      data-severity={severity}
      data-state={state}
      status
      accent={filled ? accent : 'quiet'}
      {...props}
      // The two words may take a line each where there is no room for both.
      className={cn('max-w-full flex-wrap gap-y-0 whitespace-nowrap', !filled && live && intent && EDGE[intent], className)}
    >
      <span className={filled ? undefined : intent && (live || state === 'acknowledged') ? INK[intent] : 'text-content-secondary'}>
        {severityLabel(severity)}
      </span>{' '}
      <span className={cn('inline-flex items-center gap-1 font-regular', !filled && (state === 'firing' && intent ? INK[intent] : 'text-content-secondary'))}>
        {Icon ? <Icon className={state === 'resolved' ? 'text-intent-success' : undefined} /> : null}
        {children ?? severityLabel(state)}
      </span>
    </Badge>
  );
});

SeverityBadge.displayName = 'SeverityBadge';
