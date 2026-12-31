'use client';

import { Collapsible } from '@base-ui/react/collapsible';
import { CheckIcon, ChevronDownIcon, ChevronRightIcon, FailedIcon, MinusIcon } from '../icons';
import { Children, cloneElement, forwardRef, isValidElement, useId, useMemo, useRef, useState, type HTMLAttributes, type ReactElement, type ReactNode } from 'react';
import { useControllableState } from '../hooks/useControllableState';
import { useCopyToClipboard } from '../hooks/useCopyToClipboard';
import { recipe } from '../lib/recipe';
import { formatTraceDuration, type TraceSpan } from '../lib/trace';
import { toolCall as toolCallMessages } from '../messages/en/traces';
import type { Labels, MessagesOf } from '../messages/messages';
import { InlineAction } from './InlineAction';
import { useMessages } from './LocaleProvider';
import { Spinner } from './Spinner';

/** Where a tool call stands. `cancelled` is a call stopped before it answered. */
export type ToolCallStatus = 'running' | 'ok' | 'error' | 'cancelled';

type Words = MessagesOf<'toolCall'>;

/** Which message is the word for a status. */
const STATUS_WORD = {
  running: 'statusRunning',
  ok: 'statusOk',
  error: 'statusError',
  cancelled: 'statusCancelled',
} as const satisfies Record<ToolCallStatus, keyof Words>;

const toolCall = recipe({
  slots: {
    root: 'flex min-w-0 flex-col border border-edge-subtle bg-surface-base text-content-primary',
    trigger:
      'grid w-full min-w-0 cursor-pointer grid-cols-[auto_auto_minmax(0,1fr)_auto_auto] items-center gap-2 px-2 py-1.5 text-left type-data hover:bg-surface-raised focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent-primary',
    chevron: 'text-content-muted',
    // A tool name is an identifier, so it is mono (DESIGN.md §7, §9).
    name: 'type-code type-strong whitespace-nowrap',
    summary: 'truncate text-content-secondary',
    state: 'inline-flex items-center gap-1 type-label whitespace-nowrap',
    time: 'min-w-[4ch] text-right type-note tabular-nums text-content-muted',
    panel: '@container flex flex-col gap-2 px-2 pb-2',
    wells: 'grid min-w-0 gap-2 @xl:grid-cols-2',
    well: 'flex min-w-0 flex-col bg-surface-sunken',
    wellHead: 'flex items-center justify-between gap-2 border-b border-edge-subtle px-2 py-1 type-label text-content-muted',
    pre: 'm-0 overflow-x-auto px-2 py-1.5 type-code whitespace-pre text-content-secondary',
    more: 'px-2 pb-1.5 type-note',
    error: 'flex flex-wrap items-baseline gap-x-3 gap-y-1 type-data text-intent-danger',
  },
  variants: {
    status: {
      running: { state: 'text-intent-info' },
      ok: { state: 'text-intent-success' },
      error: { root: 'border-intent-danger', state: 'text-intent-danger' },
      cancelled: { state: 'text-content-muted' },
    },
    open: { true: { root: 'border-edge-strong' } },
  },
  compoundVariants: [{ status: 'error', open: true, class: { root: 'border-intent-danger' } }],
});

/** A value as the text a reader sees: objects and JSON strings pretty-printed, anything else as written. */
export function formatToolPayload(value: unknown): string {
  if (value === undefined) return '';
  if (typeof value === 'string') {
    const text = value.trim();
    if ((text.startsWith('{') && text.endsWith('}')) || (text.startsWith('[') && text.endsWith(']'))) {
      try {
        return JSON.stringify(JSON.parse(text), null, 2);
      } catch {
        return value;
      }
    }
    return value;
  }
  try {
    return JSON.stringify(value, null, 2) ?? String(value);
  } catch {
    return String(value);
  }
}

/**
 * A payload well: title, copy, and the text capped at `maxLines` until asked
 * for all of it. A React element (an `error` given as markup) is shown as
 * itself, not stringified, and copy takes its text.
 */
function Payload({ title, value, maxLines, tone, messages }: { title: string; value: unknown; maxLines: number; tone?: 'danger'; messages: Words }) {
  const element = isValidElement(value) ? value : null;
  const rendered = useRef<HTMLPreElement>(null);
  const text = useMemo(() => (element ? '' : formatToolPayload(value)), [element, value]);
  const lines = text.split('\n');
  const [all, setAll] = useState(false);
  const { copied, copy } = useCopyToClipboard();
  const capped = !all && lines.length > maxLines;
  const styles = toolCall();
  return (
    <section aria-label={title} data-slot="tool-call-payload" className={styles.well()}>
      <header data-slot="tool-call-payload-head" className={styles.wellHead()}>
        <span data-slot="tool-call-payload-title">{title}</span>
        <InlineAction tone="quiet" onClick={() => void copy(element ? (rendered.current?.textContent ?? '') : text)}>
          {copied ? messages.copied : messages.copy}
        </InlineAction>
      </header>
      <pre ref={rendered} data-slot="tool-call-payload-body" className={styles.pre({ class: tone === 'danger' ? 'text-intent-danger' : undefined })}>
        {element ?? (capped ? lines.slice(0, maxLines).join('\n') : text)}
      </pre>
      {/* Capped with words, never faded out (DESIGN.md §9). */}
      {capped ? (
        <span data-slot="tool-call-payload-more" className={styles.more()}>
          <InlineAction tone="quiet" onClick={() => setAll(true)}>
            {messages.showAll(lines.length)}
          </InlineAction>
        </span>
      ) : null}
    </section>
  );
}

function StatusMark({ status, still }: { status: ToolCallStatus; still: boolean }) {
  if (status === 'running') {
    return (
      <span aria-hidden="true" className="inline-flex">
        <Spinner size="sm" accent="current" still={still} label="" />
      </span>
    );
  }
  const Mark = status === 'ok' ? CheckIcon : status === 'error' ? FailedIcon : MinusIcon;
  return <span aria-hidden="true"><Mark /></span>;
}

export interface ToolCallProps extends Omit<HTMLAttributes<HTMLDivElement>, 'title' | 'onToggle'> {
  /** The tool's name as the agent calls it, `search_web`. Set in mono: it is an identifier. */
  name: string;
  /** One line saying what the call did, in words. Truncates. */
  summary?: ReactNode;
  /** Where the call stands: `running`, `ok`, `error` or `cancelled`. Shown as a mark and a word. */
  status: ToolCallStatus;
  /** When the call started, in milliseconds on the same clock as `now`. */
  startedAt?: number;
  /** When it ended. With `startedAt`, gives the duration of a finished call. */
  endedAt?: number;
  /** The duration, in milliseconds, when there is no `startedAt`/`endedAt` pair. */
  duration?: number;
  /** The current time, for a running call's elapsed time. Never read from the clock here. */
  now?: number;
  /** What the call was given. Objects and JSON strings are pretty-printed. */
  args?: unknown;
  /** What came back. Objects and JSON strings are pretty-printed. */
  result?: unknown;
  /** Why it failed, shown in the row and in the panel when `status` is `error`. */
  error?: ReactNode;
  /** Offered beside a failure. Omitted, there is no retry. */
  onRetry?: () => void;
  /** Open state. Controlled when defined. */
  open?: boolean;
  /** Open on mount when uncontrolled. Default false. */
  defaultOpen?: boolean;
  /** Called with the new open state when the row is opened or closed. */
  onOpenChange?: (open: boolean) => void;
  /** Lines of a payload shown before "show all". Default 12. */
  maxLines?: number;
  /**
   * Hold the running mark still instead of stepping it. Inside a
   * `ToolCallGroup` this is on: the group header carries the one live mark
   * (`DESIGN.md` §8). Default false.
   */
  still?: boolean;
  /** Words to use instead of this component's own, for this one alone (ADR 0024). */
  labels?: Labels<'toolCall'>;
}

/** The elapsed or total time of a call, or nothing when it cannot be known. */
export function toolCallDuration({ status, startedAt, endedAt, duration, now }: Pick<ToolCallProps, 'status' | 'startedAt' | 'endedAt' | 'duration' | 'now'>): number | undefined {
  if (status === 'running') return startedAt !== undefined && now !== undefined ? Math.max(0, now - startedAt) : duration;
  if (startedAt !== undefined && endedAt !== undefined) return Math.max(0, endedAt - startedAt);
  return duration;
}

/**
 * One tool call an agent made, readable at a glance and checkable on demand.
 *
 * Collapsed, it is one line: the tool's name in mono, a summary in words, its
 * state as a mark and a word, and how long it took. Open, it shows what the
 * call was given and what came back, each in a sunken well with a copy action,
 * capped at `maxLines` with a plain "show all". A failure shows why, and a
 * retry when `onRetry` is given.
 *
 * Time is passed in. A running call shows `now - startedAt`, so feed it a clock
 * (`useTraceClock`) and it ticks; a story or snapshot stays a function of its
 * props. The elapsed time is hidden from assistive technology: what a screen
 * reader hears is the state, once, in the trigger's name.
 */
export const ToolCall = forwardRef<HTMLDivElement, ToolCallProps>(function ToolCall(
  { name, summary, status, startedAt, endedAt, duration, now, args, result, error, onRetry, open, defaultOpen = false, onOpenChange, maxLines = 12, still = false, labels, className, ...props },
  ref,
) {
  const [isOpen, setOpen] = useControllableState(open, defaultOpen, onOpenChange);
  const styles = toolCall({ status, open: isOpen });
  const elapsed = toolCallDuration({ status, startedAt, endedAt, duration, now });
  const time = elapsed === undefined ? '' : formatTraceDuration(elapsed);
  const messages = useMessages('toolCall', toolCallMessages, labels);
  const failure = status === 'error' && error ? error : null;

  return (
    <Collapsible.Root
      ref={ref}
      open={isOpen}
      onOpenChange={setOpen}
      data-slot="tool-call"
      data-status={status}
      {...props}
      className={styles.root({ className })}
    >
      {/*
       * Named by its own text: tool, summary (or why it failed), state word and,
       * once finished, its time. `aria-expanded` says open or closed. A running
       * call's time ticks, so it is hidden: it would be read out every frame.
       */}
      <Collapsible.Trigger data-slot="tool-call-trigger" className={styles.trigger()}>
        <span aria-hidden="true" data-slot="tool-call-chevron" className={styles.chevron()}>
          {isOpen ? <ChevronDownIcon size="sm" /> : <ChevronRightIcon size="sm" />}
        </span>
        <span data-slot="tool-call-name" className={styles.name()}>{name}</span>
        <span data-slot="tool-call-summary" className={styles.summary()}>{failure && !isOpen ? failure : summary}</span>
        <span data-slot="tool-call-state" className={styles.state()}>
          {/* Its own element, so the flex gap separates mark and word: two bare text nodes merge into one item. */}
          <StatusMark status={status} still={still} />
          <span>{messages[STATUS_WORD[status]]}</span>
        </span>
        <span aria-hidden={status === 'running' || !time ? true : undefined} data-slot="tool-call-time" className={styles.time()}>
          {time && status !== 'running' ? <span className="sr-only">{messages.timePrefix}</span> : null}
          {time}
        </span>
      </Collapsible.Trigger>
      <Collapsible.Panel data-slot="tool-call-panel" className={styles.panel()}>
        {args !== undefined || result !== undefined || failure ? (
          <div data-slot="tool-call-wells" className={styles.wells()}>
            {args !== undefined ? <Payload title={messages.argumentsTitle} value={args} maxLines={maxLines} messages={messages} /> : null}
            {failure ? (
              <Payload title={messages.errorTitle} value={failure} maxLines={maxLines} tone="danger" messages={messages} />
            ) : result !== undefined ? (
              <Payload title={messages.resultTitle} value={result} maxLines={maxLines} messages={messages} />
            ) : null}
          </div>
        ) : null}
        {status === 'error' && onRetry ? (
          <p data-slot="tool-call-retry" className={styles.error()}>
            <span>{messages.failed}</span>
            <InlineAction onClick={onRetry}>{messages.retry}</InlineAction>
          </p>
        ) : null}
      </Collapsible.Panel>
    </Collapsible.Root>
  );
});

ToolCall.displayName = 'ToolCall';

const toolCallGroup = recipe({
  slots: {
    root: 'flex min-w-0 flex-col gap-1.5',
    trigger:
      'inline-flex w-fit cursor-pointer items-center gap-2 py-0.5 type-data type-strong text-content-primary hover:text-accent-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-primary',
    meta: 'type-normal tabular-nums text-content-muted',
    failed: 'border border-current px-1 type-label text-intent-danger',
    list: 'flex flex-col gap-1.5',
  },
});

/**
 * What a group's header and its one live region say, from the calls in it. `text` leaves the failures out, and is in
 * English unless `messages` is given.
 */
export function describeToolCalls(
  calls: ReadonlyArray<Pick<ToolCallProps, 'status' | 'startedAt' | 'endedAt' | 'duration' | 'now'>>,
  messages: Pick<Words, 'groupSummary'> = toolCallMessages,
): {
  count: number;
  running: number;
  failed: number;
  total: number;
  text: string;
} {
  const running = calls.filter((call) => call.status === 'running').length;
  const failed = calls.filter((call) => call.status === 'error').length;
  const total = calls.reduce((sum, call) => sum + (toolCallDuration(call) ?? 0), 0);
  const text = messages.groupSummary(calls.length, running, formatTraceDuration(total), 0);
  return { count: calls.length, running, failed, total, text };
}

export interface ToolCallGroupProps extends HTMLAttributes<HTMLDivElement> {
  /** `ToolCall` elements, in the order they were made. */
  children: ReactNode;
  /** Open state. Controlled when defined. */
  open?: boolean;
  /** Open on mount when uncontrolled. Default true. */
  defaultOpen?: boolean;
  /** Called with the new open state when the group is folded or unfolded. */
  onOpenChange?: (open: boolean) => void;
  /** Words to use instead of the group's own, for this one alone (ADR 0024). The calls inside take their own. */
  labels?: Labels<'toolCall'>;
}

/**
 * Consecutive tool calls folded into one line: how many, how long in all, how
 * many failed, and how many are still running.
 *
 * The group owns the region's one live mark (`DESIGN.md` §8): while any call
 * runs, its header steps the quadrant and every call inside holds still. It
 * also owns the one polite live region, which speaks when the counts change
 * rather than once per row, so a burst of calls does not flood a screen reader.
 */
export const ToolCallGroup = forwardRef<HTMLDivElement, ToolCallGroupProps>(function ToolCallGroup(
  { children, open, defaultOpen = true, onOpenChange, labels, className, ...props },
  ref,
) {
  const [isOpen, setOpen] = useControllableState(open, defaultOpen, onOpenChange);
  const listId = useId();
  const calls = Children.toArray(children).filter((child): child is ReactElement<ToolCallProps> => isValidElement<ToolCallProps>(child));
  const messages = useMessages('toolCall', toolCallMessages, labels);
  const summary = describeToolCalls(calls.map((call) => call.props), messages);
  const styles = toolCallGroup();

  return (
    <div ref={ref} data-slot="tool-call-group" {...props} className={styles.root({ className })}>
      <button type="button" aria-expanded={isOpen} aria-controls={listId} onClick={() => setOpen(!isOpen)} data-slot="tool-call-group-trigger" className={styles.trigger()}>
        <span aria-hidden="true">{isOpen ? <ChevronDownIcon size="sm" /> : <ChevronRightIcon size="sm" />}</span>
        {summary.running ? <Spinner size="sm" label="" aria-hidden="true" /> : null}
        <span>{messages.groupCalls(summary.count)}</span>
        <span data-slot="tool-call-group-meta" className={styles.meta()}>{summary.running ? messages.groupRunning(summary.running) : formatTraceDuration(summary.total)}</span>
        {summary.failed ? <span data-slot="tool-call-group-failed" className={styles.failed()}>{messages.groupFailed(summary.failed)}</span> : null}
      </button>
      <p className="sr-only" role="status">
        {messages.groupSummary(summary.count, summary.running, formatTraceDuration(summary.total), summary.failed)}
      </p>
      <div id={listId} hidden={!isOpen} data-slot="tool-call-group-list" className={styles.list()}>
        {calls.map((call) => cloneElement(call, { still: call.props.still ?? true }))}
      </div>
    </div>
  );
});

ToolCallGroup.displayName = 'ToolCallGroup';

/**
 * A tool span from `buildTrace`, as `ToolCall` props: name, status, timing and
 * its `gen_ai.tool.call.arguments` / `.result` when the span carries them.
 * Times are the span's offsets from the trace start, so a running span's
 * `now` is the same: milliseconds since the trace began.
 */
export function toolCallFromSpan(span: TraceSpan): Pick<ToolCallProps, 'name' | 'status' | 'startedAt' | 'endedAt' | 'args' | 'result' | 'error'> {
  const attr = span.attributes;
  const toolName = typeof attr['gen_ai.tool.name'] === 'string' ? (attr['gen_ai.tool.name'] as string) : span.name;
  const error = typeof attr['error.type'] === 'string' ? (attr['error.type'] as string) : undefined;
  return {
    name: toolName,
    status: span.inFlight ? 'running' : span.status === 'error' ? 'error' : 'ok',
    startedAt: span.offset,
    endedAt: span.inFlight ? undefined : span.offset + span.duration,
    args: attr['gen_ai.tool.call.arguments'],
    result: attr['gen_ai.tool.call.result'],
    error,
  };
}
