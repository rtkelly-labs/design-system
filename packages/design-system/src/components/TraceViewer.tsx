'use client';

import { forwardRef, useId, useMemo, useState, type HTMLAttributes } from 'react';
import { useTraceReplay } from '../hooks/useTraceReplay';
import { Button } from './Button';
import { Input } from './Input';
import { recipe } from '../lib/recipe';
import { buildTrace, formatTraceCost, formatTraceDuration, formatTraceTokens, replayTrace, type BuildTraceOptions, type TraceModel, type TraceSpanInput } from '../lib/trace';
import { TraceWaterfall } from './TraceWaterfall';

const traceViewer = recipe({
  slots: {
    root: 'flex min-w-0 flex-col gap-4 border strong:border-2 border-edge-default strong:border-edge-strong bg-surface-base p-4 type-data text-content-primary',
    header: 'flex flex-wrap items-baseline justify-between gap-3 border-b border-edge-subtle pb-3',
    title: 'type-heading-3',
    stats: 'flex flex-wrap gap-x-5 gap-y-1',
    stat: 'flex items-baseline gap-1.5',
    statLabel: 'type-note text-content-muted',
    statValue: '',
    bodyFrame: '@container min-w-0',
    body: 'grid min-w-0 gap-4 lg:@[50rem]:grid-cols-[minmax(0,1fr)_18rem]',
    details: 'flex min-w-0 flex-col gap-3 border-t border-edge-subtle pt-4 lg:@[50rem]:border-t-0 lg:@[50rem]:border-l lg:@[50rem]:pt-0 lg:@[50rem]:pl-4',
    detailsTitle: 'break-words type-code type-strong',
    list: 'grid grid-cols-[auto_minmax(0,1fr)] items-baseline gap-x-3 gap-y-0.5 type-note',
    term: 'text-content-muted',
    value: 'break-words type-code',
    hint: 'type-note text-content-muted',
    transport: 'flex flex-wrap items-center gap-2 bg-surface-sunken px-2 py-1.5',
    speeds: 'flex border border-edge-default',
    speed: 'cursor-pointer border-l border-edge-default px-2 py-1 type-note tabular-nums text-content-secondary first:border-l-0 hover:bg-surface-raised hover:text-content-primary aria-pressed:bg-accent-primary aria-pressed:text-content-inverse',
    scrubber: 'min-w-32 flex-1 large-targets:h-11 accent-accent-primary',
    clock: 'type-note tabular-nums text-content-secondary',
  },
  variants: {
    // An agent run's figures are what a reader came for, so they are as
    // large as the title. Several sit in a row, so not at the size of one `type-stat`.
    agentic: { true: { statValue: 'type-heading-3 tabular-nums leading-none' } },
  },
});

export interface TraceViewerProps extends Omit<HTMLAttributes<HTMLElement>, 'title'> {
  /** The spans, or a model built with `buildTrace`. */
  spans: readonly TraceSpanInput[] | TraceModel;
  /** Where in-flight spans end. Pair with `useTraceClock` for a live trace. */
  now?: number;
  /** Heading for the trace — an id, a route, a job name. */
  title?: string;
  /** The span whose details show on mount. Default: the first root. */
  defaultSelectedId?: string | null;
  /** Show the filter field. Default true. */
  searchable?: boolean;
  /**
   * Add replay controls: the trace plays back in real time, each span drawn
   * as it starts and grown until it ends, on an axis fixed to the full trace.
   */
  replay?: boolean;
  /** With `replay`, start playing on mount. Default false. */
  autoPlay?: boolean;
  /** With `replay`, start again from zero at the end. Default false. */
  loop?: boolean;
  /** With `replay`, the initial playback rate. Default 1. */
  defaultSpeed?: number;
  /** Each span's cost, for an agent run. See `buildTrace`. Ignored when `spans` is a model. */
  price?: BuildTraceOptions['price'];
  /** A numeric attribute holding each span's cost. Ignored when `spans` is a model. */
  costAttribute?: string;
  /** The currency costs are shown in. Default `USD`. */
  currency?: string;
}

/** Playback rates offered by the transport. */
const TRACE_REPLAY_SPEEDS = [0.25, 0.5, 1, 2, 4] as const;

/**
 * A trace viewer: a summary strip, a filterable `TraceWaterfall`, and the
 * selected span's details — timing, self time, status and attributes.
 *
 * Live when spans are in flight and `now` advances; load OTLP/JSON with
 * `parseTraceDocument`. With `replay`, a finished trace plays back in real
 * time — play, pause, scrub, change speed — and the rows fade in as their
 * spans start.
 *
 * For an agent run the strip leads with what it cost: duration, cost, tokens,
 * model calls, tool calls and errors, and how many decisions need you. The
 * details add the span's kind, model, tokens and cost, its own and its
 * subtree's. Pass `price` or `costAttribute` for costs; there is no price table.
 */
export const TraceViewer = forwardRef<HTMLElement, TraceViewerProps>(function TraceViewer(
  { spans, now, title = 'Trace', defaultSelectedId, searchable = true, replay = false, autoPlay = false, loop = false, defaultSpeed = 1, price, costAttribute, currency, className, ...props },
  ref,
) {
  const full = useMemo(() => buildTrace(spans, { now, price, costAttribute }), [spans, now, price, costAttribute]);
  const player = useTraceReplay(full.duration, { autoPlay: replay && autoPlay, loop, speed: defaultSpeed });
  // Not replaying, or replayed to the end: the trace itself, untouched.
  const replaying = replay && player.elapsed < full.duration;
  const model = useMemo(
    () => (replaying ? buildTrace(replayTrace(full, player.elapsed), { now: player.elapsed, price, costAttribute }) : full),
    [replaying, full, player.elapsed, price, costAttribute],
  );
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(defaultSelectedId === undefined ? null : defaultSelectedId);
  const headingId = useId();
  const styles = traceViewer({ agentic: model.agentic });

  const fallback = defaultSelectedId === undefined ? model.spans[0]?.id ?? null : null;
  const selected = model.byId.get(selectedId ?? fallback ?? '') ?? null;
  const parent = selected?.parentId ? model.byId.get(selected.parentId) : undefined;

  const waiting = model.spans.filter((span) => span.agentKind === 'decision' && span.inFlight).length;
  // Worded, not an ellipsis: `…` after a figure reads as truncated text.
  const partial = model.usage.partial ? ' so far' : '';
  const stats: Array<[string, string]> = model.agentic
    ? [
        ['Duration', formatTraceDuration(model.duration)],
        ...(model.usage.cost !== undefined ? [['Cost', formatTraceCost(model.usage.cost, currency) + partial] as [string, string]] : []),
        ['Tokens', formatTraceTokens(model.usage.inputTokens + model.usage.outputTokens) + partial],
        ['Model calls', String(model.usage.modelCalls)],
        ['Tool calls', String(model.usage.toolCalls)],
        ['Errors', String(model.errorCount)],
        ...(waiting ? [['Needs you', String(waiting)] as [string, string]] : []),
      ]
    : [
        ['Duration', formatTraceDuration(model.duration)],
        ['Spans', String(model.spans.length)],
        ['Services', String(model.services.length)],
        ['Errors', String(model.errorCount)],
        ...(model.inFlightCount ? [['In flight', String(model.inFlightCount)] as [string, string]] : []),
      ];

  return (
    <section ref={ref} data-slot="trace-viewer" aria-labelledby={headingId} {...props} className={styles.root({ className })}>
      <header className={styles.header()}>
        <h3 id={headingId} className={styles.title()}>{title}</h3>
        <dl className={styles.stats()}>
          {stats.map(([term, value]) => (
            <div key={term} className={styles.stat()}>
              <dt className={styles.statLabel()}>{term}</dt>
              {/* The one emphasised count is the one that needs a person (DESIGN.md §9). */}
              <dd className={styles.statValue({ class: term === 'Needs you' ? 'text-intent-warning' : undefined })}>{value}</dd>
            </div>
          ))}
        </dl>
      </header>
      {searchable ? (
        <Input
          label="Filter spans"
          type="search"
          value={query}
          placeholder="name, service or key=value"
          onChange={(event) => setQuery(event.target.value)}
          className="max-w-xs"
        />
      ) : null}
      {replay ? (
        <div role="group" aria-label="Replay" data-part="transport" className={styles.transport()}>
          <Button size="sm" variant="primary" onClick={player.toggle} disabled={!full.duration}>
            {player.playing ? 'Pause' : player.elapsed >= full.duration ? 'Replay' : 'Play'}
          </Button>
          <Button size="sm" variant="secondary" onClick={player.restart} disabled={!full.duration}>Restart</Button>
          <div role="group" aria-label="Speed" className={styles.speeds()}>
            {TRACE_REPLAY_SPEEDS.map((rate) => (
              <button key={rate} type="button" aria-pressed={player.speed === rate} onClick={() => player.setSpeed(rate)} className={styles.speed()}>
                {rate}×
              </button>
            ))}
          </div>
          <input
            type="range"
            aria-label="Replay position"
            aria-valuetext={`${formatTraceDuration(player.elapsed)} of ${formatTraceDuration(full.duration)}`}
            min={0}
            max={full.duration}
            step="any"
            value={player.elapsed}
            onChange={(event) => player.seek(Number(event.target.value))}
            className={styles.scrubber()}
          />
          <span className={styles.clock()}>{formatTraceDuration(player.elapsed)} / {formatTraceDuration(full.duration)}</span>
        </div>
      ) : null}
      <div className={styles.bodyFrame()}>
        <div className={styles.body()}>
          <TraceWaterfall
            spans={model}
            currency={currency}
            filter={query}
            selectedId={selected?.id ?? null}
            onSelectedChange={setSelectedId}
            label={`${title} spans`}
            range={replay ? full.duration : undefined}
            playhead={replaying ? player.elapsed : undefined}
            animate={replay}
          />
          <aside aria-label="Span details" data-part="details" className={styles.details()}>
            {selected ? (
              <>
                <p className={styles.detailsTitle()}>{selected.name}</p>
                <dl className={styles.list()}>
                  <dt className={styles.term()}>service</dt><dd className={styles.value()}>{selected.service}</dd>
                  {selected.agentKind ? <><dt className={styles.term()}>agent kind</dt><dd className={styles.value()}>{selected.agentKind}</dd></> : null}
                  {selected.model ? <><dt className={styles.term()}>model</dt><dd className={styles.value()}>{selected.model}</dd></> : null}
                  {selected.usage.inputTokens || selected.usage.outputTokens ? (
                    <><dt className={styles.term()}>tokens</dt><dd className={styles.value()}>{formatTraceTokens(selected.usage.inputTokens)} in · {formatTraceTokens(selected.usage.outputTokens)} out</dd></>
                  ) : null}
                  {selected.usage.cost !== undefined ? <><dt className={styles.term()}>cost</dt><dd className={styles.value()}>{formatTraceCost(selected.usage.cost, currency)}</dd></> : null}
                  {selected.children.length && (selected.total.inputTokens || selected.total.outputTokens) ? (
                    <>
                      <dt className={styles.term()}>subtree</dt>
                      <dd className={styles.value()}>
                        {formatTraceTokens(selected.total.inputTokens + selected.total.outputTokens)} tokens
                        {selected.total.cost !== undefined ? ` · ${formatTraceCost(selected.total.cost, currency)}` : ''}
                        {selected.total.partial ? ', so far' : ''}
                      </dd>
                    </>
                  ) : null}
                  {selected.kind ? <><dt className={styles.term()}>kind</dt><dd className={styles.value()}>{selected.kind}</dd></> : null}
                  <dt className={styles.term()}>status</dt>
                  <dd className={selected.status === 'error' ? 'text-intent-danger' : selected.agentKind === 'decision' && selected.inFlight ? 'text-intent-warning' : styles.value()}>
                    {selected.agentKind === 'decision' && selected.inFlight ? 'needs you' : selected.inFlight ? 'in flight' : selected.status}
                  </dd>
                  <dt className={styles.term()}>start</dt><dd className={styles.value()}>+{formatTraceDuration(selected.offset)}</dd>
                  <dt className={styles.term()}>duration</dt><dd className={styles.value()}>{formatTraceDuration(selected.duration)}</dd>
                  <dt className={styles.term()}>self time</dt><dd className={styles.value()}>{formatTraceDuration(selected.selfTime)}</dd>
                  {parent ? <><dt className={styles.term()}>parent</dt><dd className={styles.value()}>{parent.name}</dd></> : null}
                  <dt className={styles.term()}>critical</dt><dd className={styles.value()}>{selected.critical ? 'yes' : 'no'}</dd>
                  {/* The waterfall has no room for these marks when it is narrow. */}
                  {selected.slowest ? <><dt className={styles.term()}>slowest</dt><dd className={styles.value()}>yes</dd></> : null}
                  {selected.costliest ? <><dt className={styles.term()}>costliest</dt><dd className={styles.value()}>yes</dd></> : null}
                  <dt className={styles.term()}>span id</dt><dd className={styles.value()}>{selected.id}</dd>
                </dl>
                {Object.keys(selected.attributes).length ? (
                  <dl className={styles.list()} aria-label="Attributes">
                    {Object.entries(selected.attributes).map(([key, value]) => (
                      <div key={key} className="contents">
                        <dt className={styles.term()}>{key}</dt>
                        <dd className={styles.value()}>{String(value)}</dd>
                      </div>
                    ))}
                  </dl>
                ) : null}
              </>
            ) : (
              <p className={styles.hint()}>Select a span to see its details.</p>
            )}
          </aside>
        </div>
      </div>
    </section>
  );
});

TraceViewer.displayName = 'TraceViewer';
