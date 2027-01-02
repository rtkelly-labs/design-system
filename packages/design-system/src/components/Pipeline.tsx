'use client';

import { Popover as BasePopover } from '@base-ui/react/popover';
import type { CSSProperties, HTMLAttributes, ReactNode, RefAttributes } from 'react';
import {
  PIPELINE_MAX_ACROSS,
  PIPELINE_MAX_LANES,
  branchState,
  combineStates,
  foldSteps,
  isPipelineFork,
  itemState,
  itemStops,
  stageStops,
  lineAfter,
  type PipelineFork,
  type PipelineItem,
  type PipelineLine,
  type PipelineStage,
  type PipelineState,
  type PipelineStep,
} from '../lib/pipeline';
import { CheckIcon, FailedIcon, MinusIcon } from '../icons';
import { cn, recipe } from '../lib/recipe';
import { floatingParts, floatingSurface } from './floatingSurface';
import { pipeline as pipelineMessages } from '../messages/en/traces';
import type { Labels, MessagesOf } from '../messages/messages';
import { useMessages } from './LocaleProvider';
import { usePortalThemeAttribute } from './portalTheme';

type Words = MessagesOf<'pipeline'>;

/** Which message is the word for a state. */
const STATE_WORD = { done: 'stateDone', running: 'stateRunning', blocked: 'stateBlocked', waiting: 'stateWaiting', skipped: 'stateSkipped' } as const satisfies Record<PipelineState, keyof Words>;

// Borders, not fills: a border keeps its style in forced colours and on paper, so a broken line is
// still broken there. The three differ in weight and dash as well as colour.
const LINE: Record<PipelineLine, string> = {
  reached: 'border-solid border-accent-primary',
  broken: 'border-dashed border-intent-danger',
  ahead: 'border-dotted border-edge-default',
};

/** What stopped it is its own shape, so the icon is the marker: cropped to its edge, and as big as the box. */
const OCTAGON = { viewBox: '120 -840 720 720', className: 'size-full' };

const pipeline = recipe({
  slots: {
    root: 'min-w-0 text-content-primary [--pipeline-marker:1.5rem] [--pipeline-bar-top:0.625rem] [--pipeline-bar-end:-0.875rem]',
    list: 'm-0 flex list-none flex-col p-0',
    stage: 'grid grid-cols-[1.5rem_minmax(0,1fr)] gap-x-3',
    rail: 'flex flex-col items-center',
    line: 'w-0 flex-1 border-s-4',
    marker: 'inline-flex size-6 shrink-0 items-center justify-center border-2',
    body: 'flex min-w-0 flex-col gap-2 pb-6',
    head: 'flex min-h-6 min-w-0 flex-wrap items-baseline gap-x-2',
    // A compact title is a label, which does not break a long word by itself.
    title: 'type-heading-3 min-w-0 wrap-anywhere',
    state: 'type-label',
    detail: 'type-note ms-auto tabular-nums text-content-muted',
    content: 'type-body min-w-0 text-content-secondary',
    steps: 'm-0 flex list-none flex-col gap-1 border-s-2 border-edge-subtle p-0 ps-3',
    step: 'grid grid-cols-[0.875rem_minmax(0,1fr)_auto] items-baseline gap-x-2',
    stepMark: 'mt-0.5 inline-flex size-3.5 items-center justify-center self-start border-2',
    stepTitle: 'type-note min-w-0 wrap-anywhere',
    stepDetail: 'type-note text-end tabular-nums text-content-muted',
    stepSummary: 'cursor-pointer underline-offset-2 hover:underline',
    stepContent: 'type-note min-w-0 pt-1 pb-2 text-content-secondary',
    foldSummary: 'type-note cursor-pointer text-content-secondary underline-offset-2 hover:underline',
    // The rail's column, kept clear: each listed lane draws its own length of the trunk in it.
    fork: '@container/fork',
    forkBody: 'grid grid-cols-[1.5rem_minmax(0,1fr)] gap-x-3',
    forkGutter: '',
    lanes: 'm-0 flex min-w-0 list-none flex-col p-0',
    // The trunk drops clear of the stage above before it splits.
    drop: 'hidden h-4 w-6 flex-col items-center',
    lane: 'relative flex min-w-0 flex-col',
    laneHead: 'relative flex gap-x-3',
    laneStages: 'relative flex flex-1 flex-col',
    count: 'type-note tabular-nums text-content-muted',
    // Underlined at rest: a dense stage with more to say has to look like it.
    preview: 'cursor-pointer text-start underline decoration-dotted underline-offset-4 hover:decoration-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-primary',
    // Side by side, the lanes meet in a bar; this is the trunk from there to the next stage.
    rejoin: 'hidden h-5 w-6 flex-col items-center',
    laneRail: 'hidden w-6 shrink-0 flex-col items-center',
    laneTitle: 'type-label min-w-0 pb-2 text-content-secondary wrap-anywhere',
    // The trunk beside a lane, and the way off it, when the lanes are listed one under another. Every
    // branch leaves a sound trunk, level with its first marker and below its name; the trunk turns
    // broken or dotted only after the last way off.
    trunk: 'absolute -start-6.5 border-s-4',
    tick: 'absolute top-2.5 -start-6 w-6 border-t-4',
    // From one lane's centre to the next's, when they are side by side.
    bar: 'absolute hidden border-t-4',
    split: 'top-0 start-2.5 -end-7.5',
    join: 'bottom-0 start-2.5 -end-7.5',
    // A branch's last stage only has a line where there is a join for it to run to.
    lastLine: 'hidden',
  },
  variants: {
    state: {
      done: { marker: 'border-accent-primary bg-accent-primary text-content-inverse', stepMark: 'border-accent-primary bg-accent-primary text-content-inverse', state: 'sr-only' },
      running: { marker: 'border-accent-primary', stepMark: 'border-accent-primary', state: 'text-accent-primary' },
      blocked: { marker: 'border-0 text-intent-danger', stepMark: 'border-0 text-intent-danger', state: 'text-intent-danger' },
      waiting: { marker: 'border-dashed border-edge-default', stepMark: 'border-dashed border-edge-default', state: 'sr-only', title: 'text-content-secondary', stepTitle: 'text-content-secondary' },
      skipped: { marker: 'border-edge-default text-content-muted', stepMark: 'border-edge-default text-content-muted', state: 'text-content-muted', title: 'text-content-secondary', stepTitle: 'text-content-secondary' },
    },
    /** One line a stage; what it would say is in a preview. */
    dense: {
      true: { root: '[--pipeline-marker:1rem] [--pipeline-bar-top:0.375rem] [--pipeline-bar-end:-0.625rem]', marker: 'size-4', body: 'gap-0 pb-3', head: 'min-h-4 items-center leading-none', title: 'type-label', tick: 'top-1.5 w-7' },
    },
    /** Lanes may sit side by side, once the fork itself has room for them. */
    spread: {
      true: {
        lastLine: '@[36rem]/fork:block',
        forkBody: '@[36rem]/fork:grid-cols-1',
        forkGutter: '@[36rem]/fork:hidden',
        lanes: '@[36rem]/fork:grid @[36rem]/fork:gap-x-4',
        trunk: '@[36rem]/fork:hidden',
        rejoin: '@[36rem]/fork:flex',
        drop: '@[36rem]/fork:flex',
        laneRail: '@[36rem]/fork:flex',
        laneTitle: '@[36rem]/fork:pt-3',
        tick: '@[36rem]/fork:hidden',
        bar: '@[36rem]/fork:block',
      },
    },
    /**
     * Lying down, once the pipeline has room for its stops: `near` is up to four, `far` is up to
     * seven. The two are the same classes at two widths, because a query's width has to be written out.
     * The trunk stays level with the first branch and the others drop below it.
     */
    across: {
      near: {
        root: '@container/pipeline w-full',
        list: '@[36rem]/pipeline:flex-row',
        stage: '@[36rem]/pipeline:flex @[36rem]/pipeline:min-w-0 @[36rem]/pipeline:grow-(--pipeline-room) @[36rem]/pipeline:basis-0 @[36rem]/pipeline:flex-col @[36rem]/pipeline:gap-y-2',
        rail: '@[36rem]/pipeline:w-full @[36rem]/pipeline:flex-row',
        line: '@[36rem]/pipeline:h-0 @[36rem]/pipeline:w-auto @[36rem]/pipeline:border-t-4 @[36rem]/pipeline:border-s-0',
        body: '@[36rem]/pipeline:pe-4 @[36rem]/pipeline:pb-0',
        detail: '@[36rem]/pipeline:ms-0',
        fork: '@[36rem]/pipeline:flex @[36rem]/pipeline:min-w-0 @[36rem]/pipeline:grow-(--pipeline-room) @[36rem]/pipeline:basis-29 @[36rem]/pipeline:[container-type:normal]',
        forkBody: '@[36rem]/pipeline:flex @[36rem]/pipeline:min-w-0 @[36rem]/pipeline:flex-1',
        forkGutter: '@[36rem]/pipeline:hidden',
        lanes: '@[36rem]/pipeline:flex-1',
        lane: '@[36rem]/pipeline:flex-row @[36rem]/pipeline:not-last:pb-5',
        laneHead: '@[36rem]/pipeline:w-24 @[36rem]/pipeline:shrink-0 @[36rem]/pipeline:flex-col @[36rem]/pipeline:gap-y-2',
        laneRail: '@[36rem]/pipeline:flex @[36rem]/pipeline:h-(--pipeline-marker) @[36rem]/pipeline:w-full @[36rem]/pipeline:flex-row',
        laneTitle: '@[36rem]/pipeline:pe-3 @[36rem]/pipeline:ps-3 @[36rem]/pipeline:pb-0',
        laneStages: '@[36rem]/pipeline:min-w-0 @[36rem]/pipeline:flex-row',
        trunk: '@[36rem]/pipeline:hidden',
        tick: '@[36rem]/pipeline:hidden',
        bar: '@[36rem]/pipeline:top-(--pipeline-bar-top) @[36rem]/pipeline:bottom-(--pipeline-bar-end) @[36rem]/pipeline:block @[36rem]/pipeline:border-t-0 @[36rem]/pipeline:border-s-4',
        split: '@[36rem]/pipeline:end-auto @[36rem]/pipeline:start-0',
        join: '@[36rem]/pipeline:end-0 @[36rem]/pipeline:start-auto',
        rejoin: '@[36rem]/pipeline:flex @[36rem]/pipeline:h-(--pipeline-marker) @[36rem]/pipeline:w-5 @[36rem]/pipeline:flex-row',
        lastLine: '@[36rem]/pipeline:block',
      },
      far: {
        root: '@container/pipeline w-full',
        list: '@[60rem]/pipeline:flex-row',
        stage: '@[60rem]/pipeline:flex @[60rem]/pipeline:min-w-0 @[60rem]/pipeline:grow-(--pipeline-room) @[60rem]/pipeline:basis-0 @[60rem]/pipeline:flex-col @[60rem]/pipeline:gap-y-2',
        rail: '@[60rem]/pipeline:w-full @[60rem]/pipeline:flex-row',
        line: '@[60rem]/pipeline:h-0 @[60rem]/pipeline:w-auto @[60rem]/pipeline:border-t-4 @[60rem]/pipeline:border-s-0',
        body: '@[60rem]/pipeline:pe-4 @[60rem]/pipeline:pb-0',
        detail: '@[60rem]/pipeline:ms-0',
        fork: '@[60rem]/pipeline:flex @[60rem]/pipeline:min-w-0 @[60rem]/pipeline:grow-(--pipeline-room) @[60rem]/pipeline:basis-29 @[60rem]/pipeline:[container-type:normal]',
        forkBody: '@[60rem]/pipeline:flex @[60rem]/pipeline:min-w-0 @[60rem]/pipeline:flex-1',
        forkGutter: '@[60rem]/pipeline:hidden',
        lanes: '@[60rem]/pipeline:flex-1',
        lane: '@[60rem]/pipeline:flex-row @[60rem]/pipeline:not-last:pb-5',
        laneHead: '@[60rem]/pipeline:w-24 @[60rem]/pipeline:shrink-0 @[60rem]/pipeline:flex-col @[60rem]/pipeline:gap-y-2',
        laneRail: '@[60rem]/pipeline:flex @[60rem]/pipeline:h-(--pipeline-marker) @[60rem]/pipeline:w-full @[60rem]/pipeline:flex-row',
        laneTitle: '@[60rem]/pipeline:pe-3 @[60rem]/pipeline:ps-3 @[60rem]/pipeline:pb-0',
        laneStages: '@[60rem]/pipeline:min-w-0 @[60rem]/pipeline:flex-row',
        trunk: '@[60rem]/pipeline:hidden',
        tick: '@[60rem]/pipeline:hidden',
        bar: '@[60rem]/pipeline:top-(--pipeline-bar-top) @[60rem]/pipeline:bottom-(--pipeline-bar-end) @[60rem]/pipeline:block @[60rem]/pipeline:border-t-0 @[60rem]/pipeline:border-s-4',
        split: '@[60rem]/pipeline:end-auto @[60rem]/pipeline:start-0',
        join: '@[60rem]/pipeline:end-0 @[60rem]/pipeline:start-auto',
        rejoin: '@[60rem]/pipeline:flex @[60rem]/pipeline:h-(--pipeline-marker) @[60rem]/pipeline:w-5 @[60rem]/pipeline:flex-row',
        lastLine: '@[60rem]/pipeline:block',
      },
    },
  },
});

type Styles = ReturnType<typeof pipeline>;
type Across = 'near' | 'far';

/** A part's share of the length. A variable, so that only a pipeline lying down reads it. */
const roomStyle = (stops: number | undefined) => ({ '--pipeline-room': stops }) as CSSProperties;

function Marker({ state, dense, styles }: { state: PipelineState; dense: boolean; styles: Styles }) {
  const size = dense ? 'size-3.5' : 'size-5';
  return (
    <span aria-hidden="true" data-slot="pipeline-marker" className={styles.marker({ state, dense })}>
      {state === 'done' ? <CheckIcon className={size} /> : null}
      {state === 'blocked' ? <FailedIcon {...OCTAGON} /> : null}
      {state === 'skipped' ? <MinusIcon className={size} /> : null}
      {state === 'running' ? <span className={cn('border-4 border-accent-primary', dense ? 'size-1.5' : 'size-2.5')} /> : null}
    </span>
  );
}

function Step({ step, styles, messages }: { step: PipelineStep; styles: Styles; messages: Words }) {
  const title = (
    <>
      {step.title} <span className={styles.state({ state: step.state })}>{messages[STATE_WORD[step.state]]}</span>
    </>
  );
  return (
    <li data-slot="pipeline-step" data-state={step.state} className={styles.step()}>
      <span aria-hidden="true" className={styles.stepMark({ state: step.state })}>
        {step.state === 'done' ? <CheckIcon className="size-3" /> : null}
        {step.state === 'blocked' ? <FailedIcon {...OCTAGON} /> : null}
        {step.state === 'skipped' ? <MinusIcon className="size-3" /> : null}
      </span>
      {step.content === undefined ? (
        <span className={styles.stepTitle({ state: step.state })}>{title}</span>
      ) : (
        // What stopped it is the first thing anyone wants, so a blocked step starts open.
        <details data-slot="pipeline-step-content" open={step.state === 'blocked'} className={styles.stepTitle({ state: step.state })}>
          <summary className={styles.stepSummary()}>{title}</summary>
          <div className={styles.stepContent()}>{step.content}</div>
        </details>
      )}
      {step.detail === undefined ? null : <span className={styles.stepDetail()}><bdi>{step.detail}</bdi></span>}
    </li>
  );
}

function Steps({ steps, limit, styles, messages }: { steps: readonly PipelineStep[]; limit: number; styles: Styles; messages: Words }) {
  const { shown, folded } = foldSteps(steps, limit);
  const foldedIn = (state: PipelineState) => folded.filter((step) => step.state === state).length;
  return (
    <div className="flex flex-col gap-1">
      <ol data-slot="pipeline-steps" className={styles.steps()}>
        {shown.map((step) => <Step key={step.id} step={step} styles={styles} messages={messages} />)}
      </ol>
      {folded.length ? (
        <details data-slot="pipeline-fold">
          <summary className={styles.foldSummary()}>{messages.folded({ done: foldedIn('done'), skipped: foldedIn('skipped'), waiting: foldedIn('waiting') })}</summary>
          <ol className={styles.steps({ class: 'mt-1' })}>
            {folded.map((step) => <Step key={step.id} step={step} styles={styles} messages={messages} />)}
          </ol>
        </details>
      ) : null}
    </div>
  );
}

const previewSurface = recipe({
  extend: floatingSurface,
  slots: { popup: 'w-80 max-h-(--available-height) overflow-y-auto' },
});

/**
 * What a dense stage has no room for. It opens on hover, and on a press, a tap or Enter, so it does
 * not need a mouse. A popover and not a tooltip: a stage's content may hold a link.
 */
function Preview({ stage, stepLimit, styles, messages }: { stage: PipelineStage; stepLimit: number; styles: Styles; messages: Words }) {
  const surface = previewSurface();
  const parts = floatingParts();
  const portalTheme = usePortalThemeAttribute();
  return (
    <BasePopover.Root>
      <BasePopover.Trigger openOnHover delay={150} closeDelay={100} data-slot="pipeline-preview-trigger" className={styles.preview()}>
        {stage.title}
      </BasePopover.Trigger>
      <BasePopover.Portal>
        <BasePopover.Positioner {...portalTheme} side="bottom" align="start" sideOffset={8} collisionPadding={8} className={surface.positioner()}>
          <BasePopover.Popup data-slot="pipeline-preview" data-state={stage.state} className={surface.popup()}>
            <div className={parts.header({ class: 'justify-start gap-0' })}>
              <Marker state={stage.state} dense styles={styles} />
              <BasePopover.Title className={parts.title({ class: 'ps-2' })} render={<p />}>
                {stage.title}
                <span className="sr-only">, {messages[STATE_WORD[stage.state]]}</span>
              </BasePopover.Title>
            </div>
            <div className={parts.body({ class: 'flex flex-col gap-3' })}>
              {stage.content === undefined ? null : <div className={styles.content()}>{stage.content}</div>}
              {stage.steps?.length ? <Steps steps={stage.steps} limit={stepLimit} styles={styles} messages={messages} /> : null}
            </div>
          </BasePopover.Popup>
        </BasePopover.Positioner>
      </BasePopover.Portal>
    </BasePopover.Root>
  );
}

function Stage({ stage, line, room, end, spread, stepLimit, dense, styles, messages }: {
  stage: PipelineStage;
  /** The line down to the next part; none after the last. */
  line?: PipelineLine;
  /** Its share of the length when lying down. A branch's last stage takes all that is left before the join. */
  room?: number;
  end?: boolean;
  spread?: boolean;
  stepLimit: number;
  dense: boolean;
  styles: Styles;
  messages: Words;
}) {
  const more = stage.content !== undefined || Boolean(stage.steps?.length);
  return (
    <li data-slot="pipeline-stage" data-state={stage.state} className={styles.stage({ class: end ? 'flex-1' : undefined })} style={roomStyle(room)}>
      <span aria-hidden="true" className={styles.rail()}>
        <Marker state={stage.state} dense={dense} styles={styles} />
        {line ? <span data-slot="pipeline-line" data-line={line} className={styles.line({ class: cn(LINE[line], end && styles.lastLine({ spread })) })} /> : null}
      </span>
      <div className={styles.body({ dense, class: dense && end && spread ? 'pb-5' : undefined })}>
        <div className={styles.head({ dense })}>
          <span className={styles.title({ state: stage.state, dense })}>
            {dense && more ? <Preview stage={stage} stepLimit={stepLimit} styles={styles} messages={messages} /> : stage.title}
          </span>
          {dense && stage.steps?.length ? (
            <span className={styles.count()}>{stage.steps.filter((step) => step.state === 'done').length}/{stage.steps.filter((step) => step.state !== 'skipped').length}</span>
          ) : null}
          <span className={styles.state({ state: stage.state })}>{messages[STATE_WORD[stage.state]]}</span>
          {stage.detail === undefined ? null : <span className={styles.detail()}><bdi>{stage.detail}</bdi></span>}
        </div>
        {dense || stage.content === undefined ? null : <div className={styles.content()}>{stage.content}</div>}
        {!dense && stage.steps?.length ? <Steps steps={stage.steps} limit={stepLimit} styles={styles} messages={messages} /> : null}
      </div>
    </li>
  );
}

function Fork({ fork, arriving, line, stepLimit, dense, across, styles, messages }: { fork: PipelineFork; arriving: PipelineLine; line?: PipelineLine; stepLimit: number; dense: boolean; across: boolean; styles: Styles; messages: Words }) {
  const { branches } = fork;
  const spread = branches.length <= PIPELINE_MAX_LANES;
  const stops = itemStops(fork, !dense);
  const joins = line !== undefined && (spread || across);
  return (
    <li data-slot="pipeline-fork" data-state={itemState(fork)} className={styles.fork()} style={roomStyle(stops)}>
      <span aria-hidden="true" className={styles.drop({ spread })}>
        <span className={styles.line({ class: LINE[arriving] })} />
      </span>
      <div className={styles.forkBody({ spread })}>
        <span aria-hidden="true" className={styles.forkGutter({ spread })} />
        <ul className={styles.lanes({ spread, class: spread && (branches.length === 3 ? '@[36rem]/fork:grid-cols-3' : branches.length === 2 && '@[36rem]/fork:grid-cols-2') })}>
          {branches.map((branch, index) => {
            const isLast = index === branches.length - 1;
            // What the join still has to carry back to the trunk from here: this side's worst news.
            const joining = lineAfter(combineStates(branches.slice(index + 1).map(branchState)), arriving);
            let lane = arriving;
            let left = stops;
            return (
              <li key={branch.id} data-slot="pipeline-branch" data-state={branchState(branch)} className={styles.lane()}>
                {isLast ? null : <span aria-hidden="true" className={styles.bar({ spread, class: cn(styles.split(), LINE[arriving]) })} />}
                <div className={styles.laneHead()}>
                  <span aria-hidden="true" className={styles.trunk({ spread, class: cn(LINE[arriving], 'inset-y-0') })} />
                  <span aria-hidden="true" className={styles.laneRail({ spread })}>
                    <span className={styles.line({ class: LINE[arriving] })} />
                  </span>
                  <span className={styles.laneTitle({ spread })}>{branch.title}</span>
                </div>
                <div className={styles.laneStages()}>
                  <span aria-hidden="true">
                    <span className={styles.trunk({ spread, class: cn(LINE[arriving], isLast ? cn('top-0', dense ? 'h-2.5' : 'h-3.5') : 'inset-y-0') })} />
                    {isLast && line ? <span className={styles.trunk({ spread, class: cn(LINE[line], 'bottom-0', dense ? 'top-2.5' : 'top-3.5') })} /> : null}
                    <span className={styles.tick({ spread, dense, class: LINE[arriving] })} />
                  </span>
                  <ol className={styles.list({ class: 'flex-1' })}>
                  {branch.stages.map((stage, at) => {
                    const end = at === branch.stages.length - 1;
                    lane = lineAfter(stage.state, lane);
                    const room = end ? left : stageStops(stage, !dense);
                    left -= room;
                    return (
                      <Stage
                        key={stage.id}
                        stage={stage}
                        line={end && !joins ? undefined : lane}
                        room={room}
                        end={end}
                        spread={spread}
                        stepLimit={stepLimit}
                        dense={dense}
                        styles={styles}
                        messages={messages}
                      />
                    );
                  })}
                  </ol>
                </div>
                {isLast || !line ? null : <span aria-hidden="true" className={styles.bar({ spread, class: cn(styles.join(), LINE[joining]) })} />}
              </li>
            );
          })}
        </ul>
      </div>
      {line && joins ? (
        <span aria-hidden="true" className={styles.rejoin({ spread })}>
          <span className={styles.line({ class: LINE[line] })} />
        </span>
      ) : null}
    </li>
  );
}

export interface PipelineProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  /** The stops in order. An item with `branches` is a fork. */
  stages: readonly PipelineItem[];
  /** How many of a stage's steps to show before folding the rest. A running or blocked step is always shown. Default 5. */
  stepLimit?: number;
  /**
   * `compact` is one line a stage, for a sidebar or a table's row. A stage's content and steps move into a preview that
   * opens on hover, or on a press or a tap. Not for paper, where nothing can open it.
   */
  density?: 'comfortable' | 'compact';
  /**
   * `horizontal` runs left to right where there is room, and top to bottom where there is not. It takes up to seven
   * stops, counting a fork as its longest branch and a stage drawn with its steps as two; a longer pipeline stays top to
   * bottom. Default `vertical`.
   */
  orientation?: 'vertical' | 'horizontal';
  /** Accessible name for the list of stages. Default: the `label` message, `Pipeline`. */
  label?: string;
  /** Shown in place of the line when there are no stages. Default: the `empty` message. */
  empty?: ReactNode;
  /** Words to use instead of this component's own, for this one alone (ADR 0024). */
  labels?: Labels<'pipeline'>;
}

/**
 * Work moving through stages, and where it has stopped: a release, a CI run, an
 * approval, an order.
 *
 * The line is worked out from the states and is never styled by hand. It is
 * solid as far as the work has got, broken from a `blocked` stage onwards, and
 * dotted where nothing has been reached; it runs past a `skipped` stage unchanged. Each state also has its own marker
 * and a word, so none rests on colour.
 *
 * The shape is data, because the line cannot be drawn without knowing every
 * state. What is said about each part is yours: a stage and a step both take a
 * short `detail` and any `content`.
 *
 * It goes two ways, once each. A stage can have `steps`, the work inside it;
 * and the line can fork into `branches` that run at the same time and join
 * again. A step has no steps and a branch does not fork, and the types say so.
 * For more depth, put another `Pipeline` in a stage's or a step's `content`, or a link to it.
 *
 * Up to three branches sit side by side where there is room. More than three,
 * or a narrow container, lists them one under another.
 *
 * `density="compact"` draws one line a stage and moves the rest into a preview.
 *
 * `orientation="horizontal"` runs it left to right. The first branch of a fork
 * keeps the trunk's level and the others drop below it.
 *
 * For what happened and when, use `IncidentTimeline`; for instructions, `Steps`.
 *
 * @example
 * ```tsx
 * <Pipeline
 *   label="Release"
 *   stages={[
 *     { id: 'merge', title: 'Merge', state: 'done' },
 *     { id: 'build', title: 'Build', state: 'blocked', content: 'The daily limit is used up.' },
 *     { id: 'live', title: 'Live', state: 'waiting' },
 *   ]}
 * />
 * ```
 */
export function Pipeline(
  { ref, stages, stepLimit = 5, density = 'comfortable', orientation = 'vertical', label, empty, className, labels, ...props }: PipelineProps & RefAttributes<HTMLDivElement>,
) {
  const messages = useMessages('pipeline', pipelineMessages, labels);
  const dense = density === 'compact';
  const stops = stages.reduce((sum, item) => sum + itemStops(item, !dense), 0);
  const across: Across | undefined = orientation === 'vertical' || stops > PIPELINE_MAX_ACROSS ? undefined : stops <= 4 ? 'near' : 'far';
  const styles = pipeline({ across });
  // A fork that opens the pipeline has no line into it to copy, so it takes its own state.
  const start: PipelineLine = stages[0] && itemState(stages[0]) !== 'waiting' ? 'reached' : 'ahead';
  // `lines[i]` arrives at stage `i`, and `lines[i + 1]` leaves it.
  const lines = stages.reduce<PipelineLine[]>((all, item) => [...all, lineAfter(itemState(item), all.at(-1))], [start]);
  return (
    <div ref={ref} data-slot="pipeline" data-state={stages.length ? combineStates(stages.map(itemState)) : undefined} {...props} className={styles.root({ dense, className })}>
      {stages.length === 0 ? (
        <p className="type-body text-content-muted">{empty === undefined ? messages.empty : empty}</p>
      ) : (
        <ol aria-label={label ?? messages.label} className={styles.list()}>
          {stages.map((item, index) => {
            const arriving = lines[index]!;
            const leaving = index === stages.length - 1 ? undefined : lines[index + 1];
            return isPipelineFork(item)
              ? <Fork key={item.id} fork={item} arriving={arriving} line={leaving} stepLimit={stepLimit} dense={dense} across={across !== undefined} styles={styles} messages={messages} />
              : <Stage key={item.id} stage={item} room={stageStops(item, !dense)} line={leaving} stepLimit={stepLimit} dense={dense} styles={styles} messages={messages} />;
          })}
        </ol>
      )}
    </div>
  );
}
