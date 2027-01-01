'use client';

import { Fragment, useMemo, type HTMLAttributes, type KeyboardEvent, type ReactNode, type RefAttributes } from 'react';
import { CheckIcon } from '../icons';
import { useControllableState } from '../hooks/useControllableState';
import { useRoom } from '../hooks/useRoom';
import { useRovingFocus } from '../hooks/useRovingFocus';
import { cn, recipe } from '../lib/recipe';
import { formatRangeDuration } from '../lib/timeRange';
import { severityAccent, type AlertSeverity, type AlertState } from '../lib/severity';
import { alertList as alertListMessages } from '../messages/en/observability';
import type { Labels, MessagesOf } from '../messages/messages';
import { compareText } from '../lib/format';
import { useLocale, useMessages } from './LocaleProvider';
import { SeverityBadge } from './SeverityBadge';
import { Sparkline } from './Sparkline';

/** One alert as an alerting backend reports it. */
export interface Alert {
  /** Stable identity, used for selection and React keys. */
  id: string;
  /** The rule's name — `HighErrorRate`, `DiskAlmostFull`. */
  name: string;
  /** Where the alert is in its lifecycle. */
  state: AlertState;
  /** How bad it is. */
  severity: AlertSeverity;
  /** When the alert entered its current state, in epoch milliseconds. */
  since: number;
  /** The service or target the alert is about. */
  service?: string;
  /** One sentence on what is wrong. */
  summary?: string;
  /** The observed value, already formatted — `4.2%`. */
  value?: string;
  /** The threshold it is compared against, already formatted — `1%`. */
  threshold?: string;
  /** Recent samples of the alerting metric, oldest first, drawn as a sparkline. */
  trend?: readonly number[];
}

/** The order states are listed in, most urgent first. */
export const ALERT_STATE_ORDER: readonly AlertState[] = ['firing', 'pending', 'acknowledged', 'silenced', 'resolved'];
const SEVERITY_ORDER: readonly AlertSeverity[] = ['critical', 'warning', 'info'];

/**
 * Alerts in reading order: by state (firing, pending, acknowledged,
 * silenced, resolved), then by severity (critical first), then by `since` — the longest-running first
 * for an active alert, the most recently resolved first for a resolved one.
 * Ties fall back to the name, so the order is total and stable.
 */
export function sortAlerts(alerts: readonly Alert[], locale?: string): Alert[] {
  const byName = compareText(locale);
  return [...alerts].sort((a, b) => {
    const state = ALERT_STATE_ORDER.indexOf(a.state) - ALERT_STATE_ORDER.indexOf(b.state);
    if (state) return state;
    const severity = SEVERITY_ORDER.indexOf(a.severity) - SEVERITY_ORDER.indexOf(b.severity);
    if (severity) return severity;
    const since = a.state === 'resolved' ? b.since - a.since : a.since - b.since;
    if (since) return since;
    return byName(a.name, b.name);
  });
}

/**
 * `firing for 12m`, `resolved 3h ago`: how long an alert has been in its state at `now`. In English, unless it is given
 * other `messages`.
 */
export function formatAlertDuration(
  alert: Pick<Alert, 'state' | 'since'>,
  now: number,
  messages: Pick<MessagesOf<'alertList'>, 'duration'> = alertListMessages,
): string {
  return messages.duration(alert.state, formatRangeDuration(now - alert.since));
}

/**
 * The trend's colour. While an alert is live it is the badge's, so a row says one thing about how bad
 * it is; after that it is the state's.
 */
const trendAccent = ({ severity, state }: Alert) => severityAccent(state === 'firing' || state === 'pending' ? severity : state);

/** A rule's name may break between its words, `HighErrorRate` or `disk_almost_full`, before it breaks inside one. */
const withBreaks = (name: string) => name.split(/(?<=[a-z\d])(?=[A-Z])|(?<=[._/:])(?=\S)/).map((word, index) => (
  <Fragment key={index}>{index > 0 ? <wbr /> : null}{word}</Fragment>
));

/** A non-zero count is coloured only for the states that want attention. */
const COUNT_TEXT: Partial<Record<AlertState, string>> = { firing: 'text-intent-danger', pending: 'text-intent-warning' };

const FOCUS = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-primary';

const alertList = recipe({
  slots: {
    root: 'flex min-w-0 flex-col border strong:border-2 border-edge-default strong:border-edge-strong bg-surface-base type-data text-content-primary',
    header: 'flex flex-wrap items-center gap-2 border-b strong:border-b-2 border-edge-subtle strong:border-edge-strong bg-surface-raised px-3 py-2',
    heading: 'me-auto type-group text-content-secondary',
    filter: cn(
      'inline-flex items-center gap-1.5 border-2 border-edge-default bg-surface-base px-2 py-0.5 roomy:min-h-control-xs type-label text-content-secondary transition-colors not-aria-pressed:hover:border-edge-strong motion-reduce:transition-none aria-pressed:border-accent-primary aria-pressed:bg-accent-primary aria-pressed:text-content-inverse aria-pressed:*:text-inherit',
      FOCUS,
    ),
    count: 'tabular-nums',
    list: 'flex flex-col',
    // The row's bottom padding shows only under actions that have wrapped: the text covers it with
    // its negative margin, and the actions' top margin keeps them centred when they sit beside it.
    // The row gap applies only between them once wrapped, and leaves room for the text's focus outline.
    row: 'flex min-w-0 flex-wrap items-stretch gap-y-1.5 border-b border-edge-subtle pb-1.5 last:border-b-0',
    // The basis is the least the text keeps beside actions, about 10rem here. It is the same for every row, so a list moves its actions together.
    main: '-mb-1.5 grid min-w-0 grow basis-48 grid-cols-1 items-center gap-x-3 gap-y-1 border-s-4 border-transparent px-3 py-2 text-start',
    badge: 'mb-1 self-start',
    body: 'flex min-w-0 flex-col gap-0.5',
    title: 'flex min-w-0 flex-wrap items-baseline gap-x-2',
    // All three wrap: which alert it is and what is wrong are what the row is for.
    name: 'min-w-0 type-strong wrap-anywhere',
    service: 'min-w-0 type-note text-content-muted wrap-anywhere',
    summary: 'type-note text-content-secondary wrap-anywhere',
    value: 'type-note tabular-nums text-content-secondary wrap-anywhere',
    trend: 'hidden',
    duration: 'type-note tabular-nums text-content-muted',
    actions: 'mt-1.5 flex max-w-full shrink-0 flex-wrap items-center gap-2 px-3',
    empty: 'flex items-center gap-2 px-3 py-6 type-strong text-intent-success',
    noMatches: 'px-3 py-6 text-content-secondary',
  },
  variants: {
    wide: {
      true: {
        main: 'sm:basis-132 sm:grid-cols-[minmax(0,1fr)_auto_auto_11rem]',
        value: 'sm:wrap-normal sm:text-end',
        trend: 'sm:block',
        duration: 'sm:text-end',
      },
    },
    selectable: { true: { main: cn('cursor-pointer transition-colors hover:bg-surface-raised motion-reduce:transition-none', FOCUS) } },
    selected: { true: { main: 'border-accent-primary bg-surface-raised' } },
  },
});

export interface AlertListProps extends Omit<HTMLAttributes<HTMLDivElement>, 'onSelect'> {
  /** The alerts, in any order; the list sorts them by state, severity and age. */
  alerts: readonly Alert[];
  /** The time durations are measured to, in epoch milliseconds. Passed in, never read from the clock. */
  now: number;
  /**
   * States shown. Controlled when defined. An empty list shows every state —
   * the header's toggles narrow from "all" rather than starting with all pressed.
   */
  stateFilter?: readonly AlertState[];
  /** States shown on mount when uncontrolled. Default `[]`, every state. */
  defaultStateFilter?: readonly AlertState[];
  /** Called with the new set of shown states when a header toggle is pressed. */
  onStateFilterChange?: (states: AlertState[]) => void;
  /**
   * The selected alert id. Controlled when defined; `null` selects nothing.
   * Rows become buttons only when one of `selectedId`, `defaultSelectedId` or
   * `onSelectedChange` is given.
   */
  selectedId?: string | null;
  /** The alert selected on mount when uncontrolled. */
  defaultSelectedId?: string | null;
  /** Called with the id a click, Enter or Space selects. */
  onSelectedChange?: (id: string | null) => void;
  /**
   * Per-row actions — Acknowledge, Silence. Rendered beside the row's select
   * target, never inside it, so no interactive element nests in another.
   */
  renderActions?: (alert: Alert) => ReactNode;
  /** The header's title. Default: the `heading` message, `Alerts`. */
  heading?: ReactNode;
  /** Overrides the empty message for both an empty list and a filter with no matches. */
  emptyMessage?: ReactNode;
  /** Accessible name for the list of alerts. Default: the `label` message, `Alerts`. */
  label?: string;
  /** Words to use instead of this component's own, for this one alone (ADR 0024). */
  labels?: Labels<'alertList'>;
}

/**
 * An alert inbox: every alert in one list, the most urgent first, with a
 * header of per-state counts that double as filter toggles.
 *
 * Each row carries one badge for severity and state, the rule name, service, summary,
 * value against threshold, an optional trend and how long the alert has been
 * in its state at `now`. Selectable rows are buttons with a roving tab stop —
 * Up/Down/Home/End move, Enter or Space selects — and `renderActions` puts
 * row actions beside the button rather than inside it.
 */
export function AlertList(
  {
    ref,
    alerts,
    now,
    stateFilter: stateFilterProp,
    defaultStateFilter = [],
    onStateFilterChange,
    selectedId: selectedProp,
    defaultSelectedId,
    onSelectedChange,
    renderActions,
    heading,
    emptyMessage: emptyOverride,
    label,
    labels,
    className,
    ...props
  }: AlertListProps & RefAttributes<HTMLDivElement>,
) {
  const messages = useMessages('alertList', alertListMessages, labels);
  const [stateFilter, setStateFilter] = useControllableState<readonly AlertState[]>(
    stateFilterProp,
    defaultStateFilter,
    onStateFilterChange as ((states: readonly AlertState[]) => void) | undefined,
  );
  const [selectedId, setSelectedId] = useControllableState<string | null>(selectedProp, defaultSelectedId ?? null, onSelectedChange);
  const selectable = selectedProp !== undefined || defaultSelectedId !== undefined || onSelectedChange !== undefined;

  const locale = useLocale();
  const sorted = useMemo(() => sortAlerts(alerts, locale), [alerts, locale]);
  const counts = useMemo(() => {
    const out: Record<AlertState, number> = { firing: 0, pending: 0, acknowledged: 0, silenced: 0, resolved: 0 };
    for (const alert of alerts) out[alert.state] += 1;
    return out;
  }, [alerts]);
  const rows = useMemo(
    () => (stateFilter.length ? sorted.filter((alert) => stateFilter.includes(alert.state)) : sorted),
    [sorted, stateFilter],
  );

  // Roving tabindex over the select buttons.
  const { tabStop, moveTo, itemProps } = useRovingFocus<HTMLButtonElement>((activeId) => rows.some((row) => row.id === activeId) ? activeId : (rows.find((row) => row.id === selectedId) ?? rows[0])?.id ?? null);
  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>, id: string) => {
    const index = rows.findIndex((row) => row.id === id);
    switch (event.key) {
      case 'ArrowDown': moveTo(rows[index + 1]?.id); break;
      case 'ArrowUp': moveTo(rows[index - 1]?.id); break;
      case 'Home': moveTo(rows[0]?.id); break;
      case 'End': moveTo(rows[rows.length - 1]?.id); break;
      default: return;
    }
    event.preventDefault();
  };

  const toggleState = (state: AlertState) => {
    setStateFilter(stateFilter.includes(state) ? stateFilter.filter((s) => s !== state) : [...stateFilter, state]);
  };

  const [probe, wide] = useRoom();
  const styles = alertList({ wide });
  const emptyMessage = emptyOverride ?? messages.empty;

  const rowContent = (alert: Alert) => (
    <>
      <span className={styles.body()}>
        <SeverityBadge severity={alert.severity} state={alert.state} className={styles.badge()} />
        <span className={styles.title()}>
          <span data-slot="alert-list-name" className={styles.name()}>{withBreaks(alert.name)}</span>
          {alert.service ? <span data-slot="alert-list-service" className={styles.service()}>{alert.service}</span> : null}
        </span>
        {alert.summary ? <span data-slot="alert-list-summary" className={styles.summary()}>{alert.summary}</span> : null}
      </span>
      <span data-slot="alert-list-value" className={styles.value()}>
        {/* A pair in a fixed order, and each of the two with a unit that runs its own way. */}
        <span dir="ltr">
          <bdi>{alert.value ?? ''}</bdi>
          {alert.value && alert.threshold ? <span className="text-content-muted"> / <bdi>{alert.threshold}</bdi></span> : null}
        </span>
      </span>
      <span className={styles.trend()}>
        {alert.trend?.length ? (
          <Sparkline
            data={[...alert.trend]}
            width={72}
            height={20}
            accent={trendAccent(alert)}
            showArea={false}
            ariaLabel={messages.trend(alert.name)}
          />
        ) : null}
      </span>
      <span data-slot="alert-list-duration" className={styles.duration()}>{formatAlertDuration(alert, now, messages)}</span>
    </>
  );

  return (
    <div ref={ref} data-slot="alert-list" {...props} className={styles.root({ className })}>
      <div>
        {probe}
        <div data-slot="alert-list-header" className={styles.header()}>
          <span className={styles.heading()}>{heading === undefined ? messages.heading : heading}</span>
          <div role="group" aria-label={messages.filter} className="flex flex-wrap gap-2">
            {ALERT_STATE_ORDER.map((state) => (
              <button
                key={state}
                type="button"
                data-slot="alert-list-filter"
                data-state={state}
                aria-pressed={stateFilter.includes(state)}
                onClick={() => toggleState(state)}
                className={styles.filter()}
              >
                <span>{messages.state(state)}</span>
                <span className={cn(styles.count(), counts[state] > 0 && COUNT_TEXT[state])}>{counts[state]}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
      {rows.length === 0 && alerts.length > 0 ? (
        <p data-slot="alert-list-empty" role="status" className={styles.noMatches()}>
          {emptyOverride ?? messages.noMatches}
        </p>
      ) : rows.length === 0 ? (
        <p data-slot="alert-list-empty" role="status" className={styles.empty()}>
          <CheckIcon size="sm" />
          {emptyMessage}
        </p>
      ) : (
        <ul aria-label={label ?? messages.label} className={styles.list()}>
          {rows.map((alert) => {
            const selected = selectable && alert.id === selectedId;
            const actions = renderActions?.(alert);
            return (
              <li
                key={alert.id}
                data-slot="alert-list-item"
                data-state={alert.state}
                data-severity={alert.severity}
                data-selected={selected || undefined}
                className={styles.row()}
              >
                {selectable ? (
                  <button
                    {...itemProps(alert.id)}
                    tabIndex={alert.id === tabStop ? 0 : -1}
                    type="button"
                    data-slot="alert-list-select"
                    aria-pressed={selected}
                    onClick={() => setSelectedId(alert.id)}
                    onKeyDown={(event) => onKeyDown(event, alert.id)}
                    className={styles.main({ selectable: true, selected })}
                  >
                    {rowContent(alert)}
                  </button>
                ) : (
                  <div className={styles.main()}>{rowContent(alert)}</div>
                )}
                {actions ? <div data-slot="alert-list-actions" className={styles.actions()}>{actions}</div> : null}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
