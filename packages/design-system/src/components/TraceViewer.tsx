'use client';

import { useId, useMemo, useState, type HTMLAttributes, type RefAttributes } from 'react';
import { useTraceReplay } from '../hooks/useTraceReplay';
import { Button } from './Button';
import { Input } from './Input';
import { recipe } from '../lib/recipe';
import { buildTrace, formatTraceCost, formatTraceDuration, formatTraceTokens, replayTrace, type BuildTraceOptions, type TraceModel, type TraceSpanInput } from '../lib/trace';
import { traceViewer as traceViewerMessages } from '../messages/en/traces';
import type { Labels } from '../messages/messages';
import { useLocale, useMessages } from './LocaleProvider';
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
    details: 'flex min-w-0 flex-col gap-3 border-t border-edge-subtle pt-4 lg:@[50rem]:border-t-0 lg:@[50rem]:border-s lg:@[50rem]:pt-0 lg:@[50rem]:ps-4',
    detailsTitle: 'break-words type-code type-strong',
    list: 'grid grid-cols-[auto_minmax(0,1fr)] items-baseline gap-x-3 gap-y-0.5 type-note',
    term: 'text-content-muted',
    value: 'break-words type-code',
    hint: 'type-note text-content-muted',
    transport: 'flex flex-wrap items-center gap-2 bg-surface-sunken px-2 py-1.5',
    speeds: 'flex border border-edge-default',
    speed: 'cursor-pointer border-s border-edge-default px-2 py-1 type-note tabular-nums text-content-secondary first:border-s-0 hover:bg-surface-raised hover:text-content-primary aria-pressed:bg-accent-primary aria-pressed:text-content-inverse',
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
  /** Heading for the trace — an id, a route, a job name. Default: the `title` message, `Trace`. */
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
  /** Words to use instead of this component's own, for this one alone (ADR 0024). */
  labels?: Labels<'traceViewer'>;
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
export function TraceViewer(
  { ref, spans, now, title: titleProp, defaultSelectedId, searchable = true, replay = false, autoPlay = false, loop = false, defaultSpeed = 1, price, costAttribute, currency, className, labels, ...props }: TraceViewerProps & RefAttributes<HTMLElement>,
) {
  const messages = useMessages('traceViewer', traceViewerMessages, labels);
  const locale = useLocale();
  const title = titleProp ?? messages.title;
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
  const subtree = selected ? selected.total.inputTokens + selected.total.outputTokens : 0;
  const parent = selected?.parentId ? model.byId.get(selected.parentId) : undefined;

  const waiting = model.spans.filter((span) => span.agentKind === 'decision' && span.inFlight).length;
  // Worded, not an ellipsis: `…` after a figure reads as truncated text.
  const partial = (figure: string) => (model.usage.partial ? messages.soFar({ figure }) : figure);
  // Keyed by which figure it is, not by its word: a translation may give two the same one.
  const stats: Array<[key: string, term: string, value: string]> = model.agentic
    ? [
        ['duration', messages.statDuration, formatTraceDuration(model.duration)],
        ...(model.usage.cost !== undefined ? [['cost', messages.statCost, partial(formatTraceCost(model.usage.cost, currency, locale))] as [string, string, string]] : []),
        ['tokens', messages.statTokens, partial(formatTraceTokens(model.usage.inputTokens + model.usage.outputTokens))],
        ['model-calls', messages.statModelCalls, String(model.usage.modelCalls)],
        ['tool-calls', messages.statToolCalls, String(model.usage.toolCalls)],
        ['errors', messages.statErrors, String(model.errorCount)],
        ...(waiting ? [['needs-you', messages.statNeedsYou, String(waiting)] as [string, string, string]] : []),
      ]
    : [
        ['duration', messages.statDuration, formatTraceDuration(model.duration)],
        ['spans', messages.statSpans, String(model.spans.length)],
        ['services', messages.statServices, String(model.services.length)],
        ['errors', messages.statErrors, String(model.errorCount)],
        ...(model.inFlightCount ? [['in-flight', messages.statInFlight, String(model.inFlightCount)] as [string, string, string]] : []),
      ];

  return (
    <section ref={ref} data-slot="trace-viewer" aria-labelledby={headingId} {...props} className={styles.root({ className })}>
      <header className={styles.header()}>
        <h3 id={headingId} className={styles.title()}>{title}</h3>
        <dl className={styles.stats()}>
          {stats.map(([key, term, value]) => (
            <div key={key} className={styles.stat()}>
              <dt className={styles.statLabel()}>{term}</dt>
              {/* The one emphasised count is the one that needs a person (DESIGN.md §9). */}
              <dd className={styles.statValue({ class: key === 'needs-you' ? 'text-intent-warning' : undefined })}><bdi>{value}</bdi></dd>
            </div>
          ))}
        </dl>
      </header>
      {searchable ? (
        <Input
          label={messages.filter}
          type="search"
          value={query}
          placeholder={messages.filterPlaceholder}
          onChange={(event) => setQuery(event.target.value)}
          className="max-w-xs"
        />
      ) : null}
      {replay ? (
        <div role="group" aria-label={messages.replay} data-part="transport" className={styles.transport()}>
          <Button size="sm" variant="primary" onClick={player.toggle} disabled={!full.duration}>
            {player.playing ? messages.pause : player.elapsed >= full.duration ? messages.replayAgain : messages.play}
          </Button>
          <Button size="sm" variant="secondary" onClick={player.restart} disabled={!full.duration}>{messages.restart}</Button>
          <div role="group" aria-label={messages.speed} className={styles.speeds()}>
            {TRACE_REPLAY_SPEEDS.map((rate) => (
              <button key={rate} type="button" aria-pressed={player.speed === rate} onClick={() => player.setSpeed(rate)} className={styles.speed()}>
                <bdi>{rate}×</bdi>
              </button>
            ))}
          </div>
          <input
            type="range"
            aria-label={messages.position}
            aria-valuetext={messages.positionValue({ elapsed: formatTraceDuration(player.elapsed), duration: formatTraceDuration(full.duration) })}
            min={0}
            max={full.duration}
            step="any"
            value={player.elapsed}
            onChange={(event) => player.seek(Number(event.target.value))}
            className={styles.scrubber()}
          />
          <span dir="ltr" className={styles.clock()}>{formatTraceDuration(player.elapsed)} / {formatTraceDuration(full.duration)}</span>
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
            label={messages.spans({ title })}
            range={replay ? full.duration : undefined}
            playhead={replaying ? player.elapsed : undefined}
            animate={replay}
          />
          <aside aria-label={messages.details} data-part="details" className={styles.details()}>
            {selected ? (
              <>
                <p className={styles.detailsTitle()}>{selected.name}</p>
                <dl className={styles.list()}>
                  <dt className={styles.term()}>{messages.service}</dt><dd className={styles.value()}><bdi>{selected.service}</bdi></dd>
                  {selected.agentKind ? <><dt className={styles.term()}>{messages.agentKind}</dt><dd className={styles.value()}><bdi>{selected.agentKind}</bdi></dd></> : null}
                  {selected.model ? <><dt className={styles.term()}>{messages.model}</dt><dd className={styles.value()}><bdi>{selected.model}</bdi></dd></> : null}
                  {selected.usage.inputTokens || selected.usage.outputTokens ? (
                    <><dt className={styles.term()}>{messages.tokens}</dt><dd className={styles.value()}><bdi>{messages.tokensValue({ input: formatTraceTokens(selected.usage.inputTokens), output: formatTraceTokens(selected.usage.outputTokens) })}</bdi></dd></>
                  ) : null}
                  {selected.usage.cost !== undefined ? <><dt className={styles.term()}>{messages.cost}</dt><dd className={styles.value()}><bdi>{formatTraceCost(selected.usage.cost, currency, locale)}</bdi></dd></> : null}
                  {selected.children.length && subtree ? (
                    <>
                      <dt className={styles.term()}>{messages.subtree}</dt>
                      <dd className={styles.value()}>
                        {messages.subtreeTotal(
                          { tokens: { count: subtree, written: formatTraceTokens(subtree) },
                          cost: selected.total.cost !== undefined ? formatTraceCost(selected.total.cost, currency, locale) : undefined,
                          partial: selected.total.partial },
                        )}
                      </dd>
                    </>
                  ) : null}
                  {selected.kind ? <><dt className={styles.term()}>{messages.kind}</dt><dd className={styles.value()}><bdi>{selected.kind}</bdi></dd></> : null}
                  <dt className={styles.term()}>{messages.status}</dt>
                  <dd className={selected.status === 'error' ? 'text-intent-danger' : selected.agentKind === 'decision' && selected.inFlight ? 'text-intent-warning' : styles.value()}>
                    {selected.agentKind === 'decision' && selected.inFlight ? messages.statusNeedsYou : selected.inFlight ? messages.statusInFlight : selected.status}
                  </dd>
                  <dt className={styles.term()}>{messages.start}</dt><dd className={styles.value()}><bdi>+{formatTraceDuration(selected.offset)}</bdi></dd>
                  <dt className={styles.term()}>{messages.duration}</dt><dd className={styles.value()}><bdi>{formatTraceDuration(selected.duration)}</bdi></dd>
                  <dt className={styles.term()}>{messages.selfTime}</dt><dd className={styles.value()}><bdi>{formatTraceDuration(selected.selfTime)}</bdi></dd>
                  {parent ? <><dt className={styles.term()}>{messages.parent}</dt><dd className={styles.value()}><bdi>{parent.name}</bdi></dd></> : null}
                  <dt className={styles.term()}>{messages.critical}</dt><dd className={styles.value()}><bdi>{selected.critical ? messages.yes : messages.no}</bdi></dd>
                  {/* The waterfall has no room for these marks when it is narrow. */}
                  {selected.slowest ? <><dt className={styles.term()}>{messages.slowest}</dt><dd className={styles.value()}><bdi>{messages.yes}</bdi></dd></> : null}
                  {selected.costliest ? <><dt className={styles.term()}>{messages.costliest}</dt><dd className={styles.value()}><bdi>{messages.yes}</bdi></dd></> : null}
                  <dt className={styles.term()}>{messages.spanId}</dt><dd className={styles.value()}><bdi>{selected.id}</bdi></dd>
                </dl>
                {Object.keys(selected.attributes).length ? (
                  <dl className={styles.list()} aria-label={messages.attributes}>
                    {Object.entries(selected.attributes).map(([key, value]) => (
                      <div key={key} className="contents">
                        <dt className={styles.term()}>{key}</dt>
                        <dd className={styles.value()}><bdi>{String(value)}</bdi></dd>
                      </div>
                    ))}
                  </dl>
                ) : null}
              </>
            ) : (
              <p className={styles.hint()}>{messages.hint}</p>
            )}
          </aside>
        </div>
      </div>
    </section>
  );
}
