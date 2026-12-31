import { forwardRef, type HTMLAttributes } from 'react';
import { cn } from '../lib/recipe';
import type { AccentToken } from '../lib/theme';
import { telemetryGauge as telemetryGaugeMessages } from '../messages/en/observability';
import { withLabels, type Labels } from '../messages/messages';
import { Gauge, type GaugeVariant } from './Gauge';

export type TelemetryMachineState =
  | 'cruise'
  | 'braking'
  | 'halted'
  | 'spooling'
  | 'idle'
  | 'online';

export interface TelemetryGaugeProps extends HTMLAttributes<HTMLDivElement> {
  /** Current machine operating state. */
  state?: TelemetryMachineState;
  /** Custom label override for state pill. Defaults to the state name, from the `state` message. The pill draws it in capitals. */
  stateLabel?: string;
  /** Current value between min and max (0..100). */
  value: number;
  /** Target or benchmark value. */
  target?: number;
  /** Human-readable metric text (e.g. "52px/s", "100%", "4.2 MB/s"). */
  metricLabel?: string;
  /** Total character length of inner meter (default 8). */
  barSegments?: number;
  /** Visual glyph variant for underlying Gauge. */
  gaugeVariant?: GaugeVariant;
  /** Responsive compact mode hiding the status pill on narrow viewports. */
  compact?: boolean;
  /** Accent role override for the meter. */
  accent?: AccentToken;
  /** Words to use instead of this component's own, for this one alone (ADR 0024). */
  labels?: Labels<'telemetryGauge'>;
}

interface StateBadgeConfig {
  bg: string;
  text: string;
  accent: AccentToken;
}

const STATE_BADGE_STYLES: Record<TelemetryMachineState, StateBadgeConfig> = {
  cruise: {
    bg: 'bg-intent-success',
    text: 'text-content-inverse',
    accent: 'success',
  },
  braking: {
    bg: 'bg-intent-warning',
    text: 'text-content-inverse',
    accent: 'warning',
  },
  halted: {
    bg: 'bg-intent-danger',
    text: 'text-content-inverse',
    accent: 'danger',
  },
  spooling: {
    bg: 'bg-accent-primary',
    text: 'text-content-inverse',
    accent: 'primary',
  },
  idle: {
    bg: 'bg-surface-sunken',
    text: 'text-content-muted',
    accent: 'quiet',
  },
  online: {
    bg: 'bg-intent-success',
    text: 'text-content-inverse',
    accent: 'success',
  },
};

/**
 * Composite terminal telemetry instrument HUD.
 *
 * Combines machine operational status pills, live numeric metric readouts,
 * and an embedded `Gauge`. Designed for header docking, ticker tape end-slots,
 * and real-time talk presence widgets.
 *
 * @example
 * ```tsx
 * <TelemetryGauge state="cruise" value={52} metricLabel="52px/s" target={80} />
 * ```
 */
export const TelemetryGauge = forwardRef<HTMLDivElement, TelemetryGaugeProps>(
  function TelemetryGauge(
    {
      state = 'cruise',
      stateLabel,
      value,
      target,
      metricLabel,
      barSegments = 8,
      gaugeVariant = 'block',
      compact = false,
      accent,
      labels,
      className,
      ...props
    },
    ref,
  ) {
    const messages = withLabels(telemetryGaugeMessages, labels);
    // A state it does not know is drawn as cruise.
    const known = STATE_BADGE_STYLES[state] ? state : 'cruise';
    const badgeConfig = STATE_BADGE_STYLES[known];
    const displayLabel = stateLabel ?? messages.state(known);
    const displayMetric = metricLabel ?? `${Math.round(value)}%`;

    return (
      <div
        ref={ref}
        data-slot="telemetry-gauge"
        className={cn(
          'inline-flex items-center gap-2.5 px-2.5 py-1 border border-edge-subtle bg-surface-raised type-note tabular-nums select-none strong:shadow-hard-sm',
          className,
        )}
        {...props}
      >
        {/* State badge pill */}
        {!compact && (
          <span
            data-slot="telemetry-gauge-pill"
            className={cn(
              'px-1.5 py-0.5 type-status',
              badgeConfig.bg,
              badgeConfig.text,
            )}
          >
            {displayLabel}
          </span>
        )}

        {/* Numeric readout */}
        <span
          data-slot="telemetry-gauge-metric"
          className="type-label tabular-nums text-content-primary min-w-[32px] text-right"
        >
          {displayMetric}
        </span>

        {/* Meter */}
        <Gauge
          value={value}
          target={target}
          length={barSegments}
          variant={gaugeVariant}
          accent={accent ?? badgeConfig.accent}
          className="text-xs"
        />
      </div>
    );
  },
);

TelemetryGauge.displayName = 'TelemetryGauge';
