import { forwardRef, type HTMLAttributes } from 'react';
import { accentTextClass } from '../lib/accentClasses';
import { cn } from '../lib/recipe';
import type { AccentToken } from '../lib/theme';
import { gauge as gaugeMessages } from '../messages/en/observability';
import { withLabels, type Labels } from '../messages/messages';

export type GaugeVariant =
  | 'block'
  | 'shade'
  | 'line';

export interface GaugeProps
  extends Omit<HTMLAttributes<HTMLSpanElement>, 'children'> {
  /** Accessible label describing what the meter measures. Default: the `label` message, `Progress`. */
  label?: string;
  /** Words to use instead of this component's own, for this one alone (ADR 0024). */
  labels?: Labels<'gauge'>;
  /** Current value between min and max. */
  value: number;
  /** Minimum value range (default 0). */
  min?: number;
  /** Maximum value range (default 100). */
  max?: number;
  /** Optional target or benchmark threshold value. When provided, renders a target pin inside the bar. */
  target?: number;
  /** Total character length of inner bar (excluding brackets, default 10). */
  length?: number;
  /** Characters drawn at each end, e.g. `['[', ']']` to match a program's own output. None by default. */
  brackets?: [string, string] | null;
  /** Visual glyph set (default 'block'). */
  variant?: GaugeVariant;
  /** Accent role token for filled glyphs (default 'primary'). */
  accent?: AccentToken;
  /** Show numeric percentage readout after bar (default false). */
  showValue?: boolean;
  /** Custom formatter for numeric readout. */
  valueFormat?: (value: number, ratio: number) => string;
}

const GLYPH_SETS: Record<
  GaugeVariant,
  { fill: string; empty: string; target: string; shades?: string[] }
> = {
  block: { fill: '█', empty: '░', target: '|' },
  shade: { fill: '▓', empty: '░', target: '|', shades: ['▓', '▒', '░'] },
  line: { fill: '=', empty: '-', target: '|' },
};

/**
 * Foundational zero-dependency monospace meter primitive.
 *
 * Emits pure UTF-8 character progress bars and benchmark comparisons for terminal HUDs,
 * CLI logs, and table cells. Co-exists alongside SVG BulletChart by addressing text-mode
 * environments and compact monospace contexts. Conforms to 0px border radius and
 * accessible role="meter".
 *
 * @example
 * ```tsx
 * <Gauge value={68} target={80} variant="block" accent="primary" showValue />
 * ```
 */
export const Gauge = forwardRef<HTMLSpanElement, GaugeProps>(
  function Gauge(
    {
      label,
      labels,
      value,
      min = 0,
      max = 100,
      target,
      length = 10,
      brackets = null,
      variant = 'block',
      accent = 'primary',
      showValue = false,
      valueFormat,
      className,
      ...props
    },
    ref,
  ) {
    const messages = withLabels(gaugeMessages, labels);
    const span = Math.max(0.0001, max - min);
    const clampedValue = Math.min(max, Math.max(min, value));
    const ratio = Math.min(1, Math.max(0, (clampedValue - min) / span));
    const filledCount = Math.round(ratio * length);

    const glyphs = GLYPH_SETS[variant] ?? GLYPH_SETS.block;
    const targetIndex =
      target !== undefined && target >= min && target <= max
        ? Math.min(
            length - 1,
            Math.max(0, Math.round(((target - min) / span) * length)),
          )
        : null;

    // Build character array
    const chars: { char: string; isFilled: boolean; isTarget: boolean }[] = [];

    for (let i = 0; i < length; i++) {
      const isTarget = targetIndex !== null && i === targetIndex;
      if (isTarget && i >= filledCount) {
        chars.push({ char: glyphs.target, isFilled: false, isTarget: true });
      } else if (i < filledCount) {
        if (variant === 'shade' && glyphs.shades) {
          const shadeIndex = Math.min(
            glyphs.shades.length - 1,
            Math.floor((1 - i / filledCount) * glyphs.shades.length),
          );
          chars.push({
            char: glyphs.shades[shadeIndex],
            isFilled: true,
            isTarget,
          });
        } else {
          chars.push({ char: glyphs.fill, isFilled: true, isTarget });
        }
      } else {
        chars.push({ char: glyphs.empty, isFilled: false, isTarget });
      }
    }

    const [openBracket, closeBracket] = brackets ?? ['', ''];
    const formattedValue = valueFormat
      ? valueFormat(clampedValue, ratio)
      : `${Math.round(ratio * 100)}%`;

    const accentClass = accentTextClass(accent);

    return (
      <span
        ref={ref}
        role="meter"
        aria-label={label ?? (props['aria-label'] || messages.label)}
        aria-valuenow={clampedValue}
        aria-valuemin={min}
        aria-valuemax={max}
        data-slot="gauge"
        className={cn(
          'inline-flex items-center font-mono [word-spacing:0] text-xs select-none tracking-tight',
          className,
        )}
        {...props}
      >
        {openBracket && (
          <span
            data-slot="gauge-bracket"
            aria-hidden="true"
            className="text-content-muted"
          >
            {openBracket}
          </span>
        )}
        <span
          data-slot="gauge-bar"
          aria-hidden="true"
          className="inline-flex"
        >
          {chars.map((item, idx) => (
            <span
              key={`gauge-char-${idx}`}
              className={
                item.isTarget
                  ? 'text-intent-warning type-strong'
                  : item.isFilled
                    ? accentClass
                    : 'text-content-muted'
              }
            >
              {item.char}
            </span>
          ))}
        </span>
        {closeBracket && (
          <span
            data-slot="gauge-bracket"
            aria-hidden="true"
            className="text-content-muted"
          >
            {closeBracket}
          </span>
        )}
        {showValue && (
          <span
            data-slot="gauge-value"
            className="ml-1.5 font-mono text-xs type-strong text-content-primary"
          >
            {formattedValue}
          </span>
        )}
      </span>
    );
  },
);

Gauge.displayName = 'Gauge';
