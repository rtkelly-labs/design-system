/**
 * What these components say by themselves, in English (ADR 0024). One export for each component, named as the
 * component is, so a bundler keeps only the ones that are drawn.
 */
import type { ShortCount } from '../noun';
import { plural, short } from '../plural';

export const logViewer = {
  /** The end of what a screen reader hears for one line, since its time is written without a zone. */
  timeZone: 'time in UTC',
  /** The name of the list of lines, when `label` is not given. */
  label: 'Log lines',
  /** Above the time column. */
  columnTime: 'Time (UTC)',
  /** Above the severity column. */
  columnLevel: 'Level',
  /** Above the service column. */
  columnService: 'Service',
  /** Above the message column. */
  columnMessage: 'Message',
  /** In an open line: the name of the field holding its trace id. */
  traceId: 'trace_id',
  /** In an open line: the name of the field holding its span id. */
  spanId: 'span_id',
  /** The button beside a line's trace id. */
  viewTrace: 'View trace',
  /** In place of the lines, when a query or a severity filter leaves none. */
  noMatch: 'No log lines match.',
  /** In place of the lines, when there are none in the window. */
  empty: 'No log lines in this range.',
  /** The button that returns to the newest line, with how many arrived since the reader scrolled away. */
  jump: ({ newLines }: { newLines: number }) => `Jump to latest${newLines ? ` (${newLines} new)` : ''}`,
};

export const pipeline = {
  /** The name of the list of stages, when `label` is not given. */
  label: 'Pipeline',
  /** In place of the line, when there are no stages and `empty` is not given. */
  empty: 'No stages yet.',
  /** Beside a stage or a step that has finished. */
  stateDone: 'Done',
  /** Beside a stage or a step that is going. */
  stateRunning: 'Running',
  /** Beside a stage or a step that something stopped. */
  stateBlocked: 'Blocked',
  /** Beside a stage or a step not reached yet. */
  stateWaiting: 'Waiting',
  /** Beside a stage or a step that was passed over. */
  stateSkipped: 'Skipped',
  /** The line that opens a stage's folded steps: how many, and how many in each state. */
  folded: ({ done, skipped, waiting }: { done: number; skipped: number; waiting: number }) => {
    const states = [done && `${done} done`, skipped && `${skipped} skipped`, waiting && `${waiting} waiting`].filter(Boolean);
    return `${done + skipped + waiting} more: ${states.join(', ')}`;
  },
};

export const runTree = {
  /** The name of the tree, when `label` is not given. */
  label: 'Agents',
  /** In the header: how many agents the run has. */
  agents: ({ count }: { count: number }) => `${count} ${plural(count, 'agent', 'agents')}`,
  /** In the header: how many agents are still going. */
  running: ({ count }: { count: number }) => `${count} running`,
  /** In the header: how many agents wait on a person. */
  waiting: ({ count }: { count: number }) => `${count} needs you`,
  /** In a row, after the task: the agent's own tool calls. */
  toolCalls: ({ count }: { count: number }) => `${count} tool ${plural(count, 'call', 'calls')}`,
  /** In a folded row, after the task: the agents under it. */
  folded: ({ count }: { count: number }) => `+${count} ${plural(count, 'agent', 'agents')}`,
  /** In a row, after the task: the failures under it. */
  failedBelow: ({ count }: { count: number }) => `${count} failed below`,
  /** A row's state: the agent is going. */
  statusRunning: 'running',
  /** A row's state: the agent waits on a person. */
  statusWaiting: 'needs you',
  /** A row's state: the agent finished. */
  statusDone: 'done',
  /** A row's state: the agent failed. */
  statusFailed: 'failed',
  /** In a row, after its time: the tokens it used. */
  tokenCount: (tokens: ShortCount) => short(tokens, 'token', 'tokens'),
  /** Read out after a row's time, when its cost is still growing. It follows the row's other text. */
  costSoFar: ', cost so far',
  /** In place of the tree, when the run has no agents. */
  empty: 'No agents in this run.',
};

export const stagedFiles = {
  /** Announced when the list changes: how many files, and how many are sent and have failed. */
  summary: ({ files, sent, failed }: { files: number; sent: number; failed: number }) =>
    `${files} ${plural(files, 'file', 'files')}${sent ? `, ${sent} sent` : ''}${failed ? `, ${failed} failed` : ''}`,
  /** In place of a file's size, once it is sent. */
  sent: 'Sent',
  /** The name of a file's progress bar. */
  sending: ({ name }: { name: string }) => `Sending ${name}`,
  /** Under a failed file that has no note. */
  notSent: 'It was not sent.',
  /** The button beside a failed file. */
  retry: 'Retry',
  /** The name of the button beside a failed file. */
  retrySending: ({ name }: { name: string }) => `Retry sending ${name}`,
  /** The name of the button that stops a file being sent. */
  stopSending: ({ name }: { name: string }) => `Stop sending ${name}`,
  /** The name of the button that takes a file out. */
  remove: ({ name }: { name: string }) => `Remove ${name}`,
};

export const terminal = {
  /** The name of the pane, when `label` is not given. */
  label: 'Terminal',
  /** The name of the field to type a command at. */
  command: 'Command',
  /** After a command that failed: its exit code. */
  exit: ({ code }: { code: number }) => `exit ${code}`,
  /** Announced while the last command is going. */
  running: ({ command }: { command: string }) => `${command} is running`,
  /** Announced when the last command ends well. */
  finished: ({ command }: { command: string }) => `${command} finished`,
  /** Announced when the last command fails. */
  failed: ({ command, code }: { command: string; code: number }) => `${command} failed, exit ${code}`,
};

export const toolCall = {
  /** A call's state: still going. */
  statusRunning: 'running',
  /** A call's state: it answered. */
  statusOk: 'done',
  /** A call's state: it failed. */
  statusError: 'failed',
  /** A call's state: stopped before it answered. */
  statusCancelled: 'cancelled',
  /** Read out between a finished call's state and its time: "done in 1.2s". The time follows it. */
  timePrefix: 'in ',
  /** Above what the call was given. */
  argumentsTitle: 'Arguments',
  /** Above why the call failed. */
  errorTitle: 'Error',
  /** Above what came back. */
  resultTitle: 'Result',
  /** The action that copies a payload. */
  copy: 'copy',
  /** The same action, once it has copied. */
  copied: 'copied',
  /** Under a capped payload: the action that shows the rest. */
  showAll: ({ lines }: { lines: number }) => `show all (${lines} lines)`,
  /** In an open failed call, before the retry action. */
  failed: 'The call failed.',
  /** The action beside a failure. */
  retry: 'retry',
  /** A group's header: how many calls it holds. */
  groupCalls: ({ count }: { count: number }) => `${count} tool ${plural(count, 'call', 'calls')}`,
  /** A group's header, while any call is going: how many. */
  groupRunning: ({ count }: { count: number }) => `${count} running`,
  /** A group's header: how many calls failed. */
  groupFailed: ({ count }: { count: number }) => `${count} failed`,
  /** Announced when a group's counts change. `duration` is the time of all its calls, already written (`2.4s`). */
  groupSummary: ({ count, running, duration, failed }: { count: number; running: number; duration: string; failed: number }) =>
    `${count} tool ${plural(count, 'call', 'calls')}${running ? `, ${running} running` : ` · ${duration}`}${failed ? `, ${failed} failed` : ''}`,
};

export const traceViewer = {
  /** The heading, when `title` is not given. */
  title: 'Trace',
  /** In the strip: how long the trace took. */
  statDuration: 'Duration',
  /** In the strip: what an agent run cost. */
  statCost: 'Cost',
  /** In the strip: the tokens an agent run used. */
  statTokens: 'Tokens',
  /** In the strip: how many model calls an agent run made. */
  statModelCalls: 'Model calls',
  /** In the strip: how many tool calls an agent run made. */
  statToolCalls: 'Tool calls',
  /** In the strip: how many spans failed. */
  statErrors: 'Errors',
  /** In the strip: how many decisions wait on a person. */
  statNeedsYou: 'Needs you',
  /** In the strip: how many spans the trace has. */
  statSpans: 'Spans',
  /** In the strip: how many services the trace crosses. */
  statServices: 'Services',
  /** In the strip: how many spans have not ended. */
  statInFlight: 'In flight',
  /** In the strip: a cost or a token count that is still growing. */
  soFar: ({ figure }: { figure: string }) => `${figure} so far`,
  /** The label of the filter field. */
  filter: 'Filter spans',
  /** In the empty filter field: what it matches. */
  filterPlaceholder: 'name, service or key=value',
  /** The name of the group of replay controls. */
  replay: 'Replay',
  /** The replay button, while playing. */
  pause: 'Pause',
  /** The replay button, when stopped part of the way. */
  play: 'Play',
  /** The replay button, at the end. */
  replayAgain: 'Replay',
  /** The button that goes back to the start. */
  restart: 'Restart',
  /** The name of the group of playback rates. */
  speed: 'Speed',
  /** The name of the slider that moves through the replay. */
  position: 'Replay position',
  /** What the slider reads out: how far, of how long. Both already written (`1.2s`). */
  positionValue: ({ elapsed, duration }: { elapsed: string; duration: string }) => `${elapsed} of ${duration}`,
  /** The name of the span tree, from the heading. */
  spans: ({ title }: { title: string }) => `${title} spans`,
  /** The name of the panel beside the waterfall. */
  details: 'Span details',
  /** In the panel, when no span is selected. */
  hint: 'Select a span to see its details.',
  /** In the panel: the span's service. */
  service: 'service',
  /** In the panel: what the span is in an agent run. */
  agentKind: 'agent kind',
  /** In the panel: the model a span called. */
  model: 'model',
  /** In the panel: the span's own tokens. */
  tokens: 'tokens',
  /** In the panel: tokens in and out, already written short (`12.4k`). */
  tokensValue: ({ input, output }: { input: string; output: string }) => `${input} in · ${output} out`,
  /** In the panel: the span's own cost. */
  cost: 'cost',
  /** In the panel: the span and everything under it. */
  subtree: 'subtree',
  /** In the panel: the subtree's tokens, its cost when there is one, and whether they are still growing. */
  subtreeTotal: ({ tokens, cost, partial }: { tokens: ShortCount; cost: string | undefined; partial: boolean }) =>
    `${short(tokens, 'token', 'tokens')}${cost === undefined ? '' : ` · ${cost}`}${partial ? ', so far' : ''}`,
  /** In the panel: the span's OpenTelemetry kind. */
  kind: 'kind',
  /** In the panel: how the span ended. */
  status: 'status',
  /** In the panel, as the status of a decision waiting on a person. */
  statusNeedsYou: 'needs you',
  /** In the panel, as the status of a span that has not ended. */
  statusInFlight: 'in flight',
  /** In the panel: when the span started, from the start of the trace. */
  start: 'start',
  /** In the panel: how long the span took. */
  duration: 'duration',
  /** In the panel: the span's time without its children's. */
  selfTime: 'self time',
  /** In the panel: the span's parent. */
  parent: 'parent',
  /** In the panel: whether the span is on the critical path. */
  critical: 'critical',
  /** In the panel: the span is the slowest finished call. */
  slowest: 'slowest',
  /** In the panel: the span is the costliest finished call. */
  costliest: 'costliest',
  /** In the panel: the answer to critical, slowest and costliest. */
  yes: 'yes',
  /** In the panel: the span is not on the critical path. */
  no: 'no',
  /** In the panel: the span's id. */
  spanId: 'span id',
  /** The name of the list of the span's attributes. */
  attributes: 'Attributes',
};

export const traceWaterfall = {
  /** The name of the span tree, when `label` is not given. */
  label: 'Trace waterfall',
  /** Read out before the tree: the size of the trace. `duration` is already written (`1.2s`). */
  summary: ({ spans, services, duration, errors, inFlight }: { spans: number; services: number; duration: string; errors: number; inFlight: number }) =>
    `${spans} spans across ${services} services over ${duration}${errors ? `, ${errors} with errors` : ''}${inFlight ? `, ${inFlight} in flight` : ''}.`,
  /** In place of the waterfall, when there are no spans. */
  empty: 'No spans to display.',
  /** Above the tree, when the filter leaves no span. */
  noMatch: 'No spans match the filter.',
  /** Above the column of span names. */
  span: 'Span',
  /** In place of a row's time, while a decision waits on a person. */
  needsYou: 'needs you',
  /** Beside a row, and read out after it: the slowest finished call. */
  slowest: 'slowest',
  /** Beside a row, and read out after it: the costliest finished call. */
  costliest: 'costliest',
  /** What a span is, read out after its row: an agent. */
  kindAgent: 'agent',
  /** What a span is, read out after its row: a call to a model. */
  kindLlm: 'model call',
  /** What a span is, read out after its row: a call to a tool. */
  kindTool: 'tool call',
  /** What a span is, read out after its row: a decision for a person. */
  kindDecision: 'decision',
  /** Read out after the row of a decision waiting on a person. `duration` is already written (`1.2s`). */
  waiting: ({ duration }: { duration: string }) => `decision, waiting on you for ${duration}`,
  /**
   * Read out after any other row: what the bar shows, in words. `kind` is one of the kinds above, and `start` is
   * already written (`1.2s`).
   */
  described: (span: { kind?: string; model?: string; service: string; start: string; running: boolean; tokenCount?: ShortCount; error: boolean; critical: boolean }) =>
    [
      // First, because the row shows it only by colour and someone listening may move on before the rest.
      ...(span.error ? ['error'] : []),
      ...(span.kind ? [span.kind] : []),
      ...(span.model ? [span.model] : []),
      span.service,
      `starts at ${span.start}`,
      ...(span.running ? ['still running'] : []),
      ...(span.tokenCount ? [short(span.tokenCount, 'token', 'tokens')] : []),
      ...(span.critical ? ['on the critical path'] : []),
    ].join(', '),
  /** Read out after a row outside an agent run: what the span and everything under it cost. */
  costs: ({ cost }: { cost: string }) => `costs ${cost}`,
};
