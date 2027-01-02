'use client';

import { createContext, useCallback, useContext, useMemo, useState, type HTMLAttributes, type ReactNode, type RefAttributes } from 'react';
import type { ControlSize } from '../theme/media';
import { recipe } from '../lib/recipe';
import {
  TIME_RANGE_PRESETS,
  formatRange,
  formatRangeDuration,
  normaliseRange,
  presetRange,
  timeRangePresets,
  type TimeRange,
  type TimeRangePreset,
} from '../lib/timeRange';
import { useLocale, useMessages } from './LocaleProvider';
import { timeRange as timeRangeMessages } from '../messages/en/controls';
import { withLabels } from '../messages/messages';
import type { Labels } from '../messages/messages';
import { HOUR } from '../constants/time';

export interface TimeRangeState {
  /** The page's clock, as the provider was given it. */
  now: number;
  /** The window every view on the page draws. */
  range: TimeRange;
  /** The preset the range came from, or null once it was zoomed or set by hand. */
  presetId: string | null;
  presets: readonly TimeRangePreset[];
  /** Set the window. Pass a preset id to keep it relative; omit to mark it custom. */
  setRange: (range: TimeRange, presetId?: string | null) => void;
  /** Select a preset by id. */
  selectPreset: (id: string) => void;
}

export interface TimeCursorState {
  /** The time being hovered on any view, or null. */
  cursor: number | null;
  setCursor: (time: number | null) => void;
}

const RangeContext = createContext<TimeRangeState | null>(null);
/** The provider's own `labels` when its presets are the package's, and null when they were given and have names. */
const PresetLabelsContext = createContext<Labels<'timeRange'> | null>(null);
const NO_LABELS: Labels<'timeRange'> = {};
const CursorContext = createContext<TimeCursorState | null>(null);

/**
 * The shared window, or null outside a `TimeRangeProvider` — every consumer
 * works standalone too, with its own props.
 */
export function useTimeRange(): TimeRangeState | null {
  return useContext(RangeContext);
}

/**
 * The shared hover cursor, or null outside a provider. Its own context, so a
 * cursor moving across a chart re-renders the views that draw it and nothing
 * that only reads the range.
 */
export function useTimeCursor(): TimeCursorState | null {
  return useContext(CursorContext);
}

export interface TimeRangeProviderProps {
  /** The page's clock. Pass `Date.now()` in an app and a fixed epoch in a story. */
  now: number;
  /** The preset selected on mount when uncontrolled. Default `1h`. */
  defaultPresetId?: string;
  /** A controlled window. */
  range?: TimeRange;
  /** Called when the window changes, with the preset it came from. */
  onRangeChange?: (range: TimeRange, presetId: string | null) => void;
  /** The windows the picker offers. Default `TIME_RANGE_PRESETS`, named by the `preset…` messages. */
  presets?: readonly TimeRangePreset[];
  /** Words to use instead of the default presets' names, for this provider alone (ADR 0024). */
  labels?: Labels<'timeRange'>;
  children?: ReactNode;
}

/**
 * The time window and hover cursor every observability view on a page shares:
 * pick "last hour" once and every chart, heatmap and log list follows; hover
 * one chart and the others draw the same moment; drag across a chart to zoom
 * them all.
 *
 * Renders nothing of its own — it is context, like `ThemeProvider`.
 */
export function TimeRangeProvider({ now, defaultPresetId = '1h', range: rangeProp, onRangeChange, presets: givenPresets, labels, children }: TimeRangeProviderProps) {
  const messages = useMessages('timeRange', timeRangeMessages, labels);
  // The same list each time while the words are the package's own.
  const presets = useMemo(
    () => givenPresets ?? (messages === timeRangeMessages ? TIME_RANGE_PRESETS : timeRangePresets(messages)),
    [givenPresets, messages],
  );
  const initial = presets.find((preset) => preset.id === defaultPresetId) ?? presets[0];
  const [owned, setOwned] = useState<{ range: TimeRange; presetId: string | null }>(() => ({
    range: initial ? presetRange(initial, now) : { from: now - HOUR, to: now },
    presetId: initial?.id ?? null,
  }));
  const [cursor, setCursor] = useState<number | null>(null);

  const setRange = useCallback((next: TimeRange, presetId: string | null = null) => {
    const clean = normaliseRange(next);
    if (!clean) return;
    setOwned({ range: clean, presetId });
    onRangeChange?.(clean, presetId);
  }, [onRangeChange]);
  const selectPreset = useCallback((id: string) => {
    const preset = presets.find((candidate) => candidate.id === id);
    if (preset) setRange(presetRange(preset, now), preset.id);
  }, [presets, now, setRange]);

  const rangeValue = useMemo<TimeRangeState>(() => {
    // A relative preset follows `now`; a custom window stays where it was put.
    const active = owned.presetId ? presets.find((preset) => preset.id === owned.presetId) : undefined;
    const controlled = normaliseRange(rangeProp);
    const range = controlled ?? (active ? presetRange(active, now) : owned.range);
    // A controlled range that is exactly a preset ending at `now` is that preset,
    // so a parent that stores what `onRangeChange` gave it still shows it pressed.
    const presetId = controlled
      ? presets.find((preset) => controlled.to === now && controlled.to - controlled.from === preset.duration)?.id ?? null
      : owned.presetId;
    return { now, range, presetId, presets, setRange, selectPreset };
  }, [now, rangeProp, owned, presets, setRange, selectPreset]);
  const cursorValue = useMemo<TimeCursorState>(() => ({ cursor, setCursor }), [cursor]);

  return (
    <RangeContext.Provider value={rangeValue}>
      <PresetLabelsContext.Provider value={givenPresets ? null : labels ?? NO_LABELS}>
        <CursorContext.Provider value={cursorValue}>{children}</CursorContext.Provider>
      </PresetLabelsContext.Provider>
    </RangeContext.Provider>
  );
}

const timeRangePicker = recipe({
  slots: {
    root: 'inline-flex max-w-full flex-wrap items-center gap-2 type-note tabular-nums text-content-primary',
    presets: 'flex max-w-full items-stretch border border-edge-default',
    // The space each side of a preset is a column that can shrink, and not padding, which cannot: in a narrow pane
    // the presets close up, to 4px each side, before any of them leaves it. `before` fills the first column.
    preset: 'inline-grid cursor-pointer whitespace-nowrap before:content-[""] items-center border-s border-edge-default tabular-nums text-content-secondary first:border-s-0 hover:bg-surface-raised hover:text-content-primary aria-pressed:bg-accent-primary aria-pressed:text-content-inverse',
    range: 'tabular-nums text-content-secondary',
    custom: 'border border-accent-primary px-1.5 py-0.5 text-accent-primary',
    reset: 'cursor-pointer underline decoration-dotted underline-offset-2 text-content-secondary hover:text-content-primary',
  },
  variants: {
    /**
     * A step of the control scale (ADR 0011): the preset strip is a segmented
     * control, so it is the height of a `Button` or `Select` of the same size
     * on the dashboard's toolbar. Its type stays `text-xs` at every step — the
     * presets are figures, not labels, and are read at a glance.
     */
    size: {
      // No `size`: the nearest container's step (ADR 0012).
      inherit: { presets: 'h-control', preset: 'grid-cols-[minmax(4px,var(--ds-control-inset))_auto_minmax(4px,var(--ds-control-inset))]' },
      xs: { presets: 'h-control-xs', preset: 'grid-cols-[minmax(4px,var(--ds-control-xs-inset))_auto_minmax(4px,var(--ds-control-xs-inset))]' },
      sm: { presets: 'h-control-sm', preset: 'grid-cols-[minmax(4px,var(--ds-control-sm-inset))_auto_minmax(4px,var(--ds-control-sm-inset))]' },
      md: { presets: 'h-control-md', preset: 'grid-cols-[minmax(4px,var(--ds-control-md-inset))_auto_minmax(4px,var(--ds-control-md-inset))]' },
      lg: { presets: 'h-control-lg', preset: 'grid-cols-[minmax(4px,var(--ds-control-lg-inset))_auto_minmax(4px,var(--ds-control-lg-inset))]' },
    },
  },
  defaultVariants: { size: 'inherit' },
});

export interface TimeRangePickerProps extends HTMLAttributes<HTMLDivElement> {
  /** Accessible name for the preset group. The `label` message when left out. */
  label?: string;
  /** Words to use instead of this component's own, for this one alone (ADR 0024). */
  labels?: Labels<'timeRange'>;
  /**
   * The step of the control scale the preset strip takes — an override. Unset,
   * it takes its nearest container's step (ADR 0012), `md` outside any.
   */
  size?: ControlSize;
}

/**
 * The preset strip — 15m, 1h, 6h, 24h, 7d — and the window it resolves to, in
 * UTC. When a chart zooms the window it shows `Zoomed` and a reset back to the
 * last preset. Reads and writes the nearest `TimeRangeProvider`, and renders
 * nothing without one.
 */
export function TimeRangePicker(
  { ref, label, size, className, labels, ...props }: TimeRangePickerProps & RefAttributes<HTMLDivElement>,
) {
  const locale = useLocale();
  const messages = useMessages('timeRange', timeRangeMessages, labels);
  const state = useTimeRange();
  const providerLabels = useContext(PresetLabelsContext);
  const presetWords = useMessages('timeRange', timeRangeMessages, providerLabels ? withLabels(providerLabels, labels) : undefined);
  const [lastPreset, setLastPreset] = useState<string | null>(state?.presetId ?? null);
  if (state?.presetId && state.presetId !== lastPreset) setLastPreset(state.presetId);
  const styles = timeRangePicker({ size: size ?? 'inherit' });
  if (!state) return null;
  const custom = state.presetId === null;
  // The package's presets are named here, so the picker's words and a `LocaleProvider` around it count.
  const presets = providerLabels ? timeRangePresets(presetWords) : state.presets;
  return (
    <div ref={ref} data-slot="time-range-picker" {...props} className={styles.root({ className })}>
      <div role="group" aria-label={label ?? messages.label} data-slot="time-range-presets" className={styles.presets()}>
        {presets.map((preset) => (
          <button key={preset.id} type="button" aria-pressed={state.presetId === preset.id} onClick={() => state.selectPreset(preset.id)} className={styles.preset()}>
            {preset.label}
          </button>
        ))}
      </div>
      {custom ? <span className={styles.custom()}>{messages.zoomed({ duration: formatRangeDuration(state.range.to - state.range.from) })}</span> : null}
      <span className={styles.range()}>{messages.utc({ range: formatRange(state.range, locale) })}</span>
      {custom && lastPreset ? (
        <button type="button" onClick={() => state.selectPreset(lastPreset)} className={styles.reset()}>
          {messages.resetTo({ preset: presets.find((preset) => preset.id === lastPreset)?.label ?? '' })}
        </button>
      ) : null}
    </div>
  );
}
