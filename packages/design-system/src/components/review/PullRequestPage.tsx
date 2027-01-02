import type { ReactNode } from 'react';
import type * as React from 'react';
import { CheckIcon, ChevronDownIcon, ChevronRightIcon, CloseIcon, FailedIcon, type Icon } from '../../icons';
import { cn } from '../../lib/recipe';
import { sentence } from '../../lib/sentence';
import { pullRequestPage as pullRequestPageMessages } from '../../messages/en/review';
import { withLabels, type Labels, type MessagesOf, type MessagesOverride } from '../../messages/messages';
import { ChangeCount } from './ChangeCount';
import { ChangeIndex } from './ChangeIndex';
import { DiffView } from './DiffView';
import { StatusMark } from './StatusMark';
import { VerdictBand } from './VerdictBand';
import { countDiff, type DiffHunk } from './diff';
import { STATUS_APPEARANCE, STATUS_TONE_TEXT, type AssessmentOutcome, type StatusTone, drawGlyph } from './vocabulary';

export type PullRequestState = 'open' | 'draft' | 'merged' | 'closed';
export type ReviewerState = 'approved' | 'changes-requested' | 'commented' | 'pending';

type Words = MessagesOf<'pullRequestPage'>;

/** The status panel's reason, under its headline. A finished pull request says how it finished; only an open one weighs checks and reviews. */
function mergeSummary(pr: Pick<PullRequestData, 'state' | 'base' | 'reviewers'>, failing: number, messages: Words): string {
  if (pr.state === 'merged') return messages.summaryMerged({ base: pr.base });
  if (pr.state === 'closed') return messages.summaryClosed;
  const checks = messages.failingChecks({ count: failing });
  if (pr.state === 'draft') return messages.summaryDraft({ checks });
  const blocking = pr.reviewers.filter((r) => r.state === 'changes-requested').map((r) => r.name);
  if (blocking.length > 0) return messages.summaryBlocked({ reviewers: blocking, checks });
  if (pr.reviewers.length > 0 && pr.reviewers.every((r) => r.state === 'approved')) return messages.summaryApproved({ checks });
  return messages.summaryWaiting({ checks });
}

/** The status panel's headline and its tone: whether this can merge, before any reason why. */
function mergeHeadline(pr: Pick<PullRequestData, 'state' | 'reviewers'>, failing: number, messages: Words): { title: string; tone: StatusTone } {
  if (pr.state === 'merged') return { title: messages.headlineMerged, tone: 'success' };
  if (pr.state === 'closed') return { title: messages.headlineClosed, tone: 'neutral' };
  if (pr.state === 'draft') return { title: messages.headlineDraft, tone: 'hollow' };
  if (failing > 0 || pr.reviewers.some((r) => r.state === 'changes-requested')) return { title: messages.headlineBlocked, tone: 'danger' };
  if (pr.reviewers.length > 0 && pr.reviewers.every((r) => r.state === 'approved')) return { title: messages.headlineReady, tone: 'success' };
  return { title: messages.headlineWaiting, tone: 'warning' };
}

const TONE_RULE: Record<StatusTone, string> = {
  success: 'border-intent-success',
  warning: 'border-intent-warning',
  danger: 'border-intent-danger',
  info: 'border-intent-info',
  neutral: 'border-edge-strong',
  hollow: 'border-edge-default',
};

/** Worst first, so the tally reads as what needs attention. */
const OUTCOME_ORDER: readonly AssessmentOutcome[] = ['fail', 'warn', 'needs-review', 'inconclusive', 'none', 'pass'];
const REVIEWER_ORDER: readonly ReviewerState[] = ['changes-requested', 'pending', 'commented', 'approved'];

/** One CI check. Its status is an Assessment outcome, because a check is a policy that ran. */
export interface PullRequestCheck {
  name: string;
  status: AssessmentOutcome;
  /** Replaces the printed status word, e.g. `pending` for a queued run drawn as `inconclusive`. */
  label?: string;
  /** One line on what it found. */
  summary?: string;
  /** Pre-formatted, e.g. `6m 12s`. */
  duration?: string;
}

/** Everything a pull request page shows. */
export interface PullRequestData {
  /** `owner/name`. */
  repository: string;
  number: number;
  title: string;
  state: PullRequestState;
  author: string;
  /** The branch merged into. */
  base: string;
  /** The branch merged from. */
  head: string;
  /** Pre-formatted, e.g. `opened 23 Oct 2026`. Formatted by the caller so a render never reads the clock. */
  opened: string;
  labels?: readonly string[];
  /** The description, one paragraph per entry. */
  description: readonly ReactNode[];
  reviewers: readonly { name: string; state: ReviewerState }[];
  checks: readonly PullRequestCheck[];
  /** A comparison tool's summary of the change, drawn as a verdict band at the top of the conversation. */
  verdict?: { outcome: AssessmentOutcome; title: string; context?: string };
  /** Top-level comments, oldest first. */
  conversation?: readonly { author: string; meta?: string; body: ReactNode }[];
  /** Changed files. Lines may carry review comments. */
  files: readonly { path: string; hunks: readonly DiffHunk[] }[];
}

export interface PullRequestPageProps extends React.HTMLAttributes<HTMLElement> {
  /** The pull request to draw. `DEFAULT_PULL_REQUEST` is a sample to start from. */
  pullRequest: PullRequestData;
  /** Words to use instead of this component's own, for this one alone (ADR 0024). */
  labels?: Labels<'pullRequestPage'>;
  /** The words of the components it draws, by their names in the catalogue: `{ diffView: { empty: '…' } }`. A page drawn on the server reads no provider. */
  partLabels?: Pick<MessagesOverride, 'changeIndex' | 'diffView' | 'vocabulary'>;
  /** Additional classes for the page. */
  className?: string;
}

const STATE: Record<PullRequestState, { glyph: Icon | string; tone: string }> = {
  open: { glyph: '●', tone: 'border-accent-primary text-accent-primary' },
  draft: { glyph: '○', tone: 'border-dashed border-content-muted text-content-muted' },
  merged: { glyph: '◆', tone: 'border-accent-secondary text-accent-secondary' },
  closed: { glyph: CloseIcon, tone: 'border-content-secondary text-content-secondary' },
};

const REVIEWER: Record<ReviewerState, { glyph: Icon | string; tone: StatusTone }> = {
  approved: { glyph: CheckIcon, tone: 'success' },
  'changes-requested': { glyph: FailedIcon, tone: 'danger' },
  commented: { glyph: '●', tone: 'neutral' },
  pending: { glyph: '○', tone: 'hollow' },
};

const label = 'type-label text-content-muted';

/** A section link above the header's own rule: an accent underline on hover, not a boxed tab. */
const TAB = 'pb-3 pt-1 large-targets:pt-4 text-content-primary no-underline decoration-accent-primary decoration-[3px] underline-offset-[0.6rem] hover:underline focus-visible:underline';

/** A comment is a quoted voice, not a panel: a rule beside it, the author above it, no box. */
function Comment({ author, meta, children }: { author: string; meta?: string; children: ReactNode }) {
  return (
    <article className="flex flex-col gap-1.5 border-s-2 border-edge-subtle ps-4">
      <header className="flex flex-wrap items-baseline gap-x-2 type-note">
        <span className="type-strong text-content-primary">{author}</span>
        {meta ? <span className="text-content-muted">{meta}</span> : null}
      </header>
      <div className="type-body text-content-primary">{children}</div>
    </article>
  );
}

/** Counts per status, worst first, each in its own tone with its glyph and word. */
const BRANCH = 'border border-edge-subtle bg-surface-sunken px-1.5 type-code';

function Tally({ label: name, items }: { label: string; items: readonly { key: string; count: number; glyph: Icon | string; tone: StatusTone; word: string }[] }) {
  return (
    <div className="col-span-2 grid grid-cols-subgrid items-baseline">
      <span className={label}>{name}</span>
      <ul aria-label={name} className="m-0 flex list-none flex-wrap gap-x-3 gap-y-1 p-0 type-note">
        {items.map((item) => (
          <li key={item.key} className={cn('inline-flex items-baseline gap-1', STATUS_TONE_TEXT[item.tone])}>
            {drawGlyph(item.glyph)}
            <span className="type-strong tabular-nums">{item.count}</span>
            <span>{item.word}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * A pull request under review, the page a code host shows: title and state, the branches, a
 * conversation led by a comparison tool's verdict, reviewers and labels in a side rail, the
 * checks as status marks, and the changed files as line diffs with review comments pinned under
 * their lines.
 *
 * The first phone screen answers whether it can merge: the header carries a status panel with
 * the merge headline, the reason, and the checks and reviews as tallies, worst first. Below the
 * fold the detail stays, quieter: comments are rules rather than boxes, passing checks fold, and
 * only files with review comments open.
 *
 * Static: the section links are anchors, the files fold as `<details>`, and nothing posts. A
 * check is drawn with the Assessment vocabulary because a check is a policy that ran; the files
 * use the `delta` roles because a diff is not a verdict.
 */
export function PullRequestPage(
  { ref, pullRequest: pr, className, labels, partLabels, ...rest }: PullRequestPageProps & React.RefAttributes<HTMLElement>,
) {
  const messages = withLabels(pullRequestPageMessages, labels);
  const outcomeWord = partLabels?.vocabulary?.outcome;
  const files = pr.files.map((file) => ({ ...file, ...countDiff(file.hunks) }));
  const added = files.reduce((sum, file) => sum + file.added, 0);
  const removed = files.reduce((sum, file) => sum + file.removed, 0);
  const max = Math.max(1, ...files.map((file) => file.added + file.removed));
  const commentCount = files.reduce((sum, file) => sum + file.hunks.reduce((n, hunk) => n + hunk.lines.reduce((m, line) => m + (line.comments?.length ?? 0), 0), 0), 0);
  const failing = pr.checks.filter((check) => check.status === 'fail').length;
  const state = STATE[pr.state];
  const headline = mergeHeadline(pr, failing, messages);
  const checkTally = OUTCOME_ORDER.flatMap((status) => {
    const matching = pr.checks.filter((check) => check.status === status);
    if (matching.length === 0) return [];
    const look = STATUS_APPEARANCE.outcome[status];
    // A queued run is drawn `inconclusive` but labelled `pending`; the tally says what the rows say.
    const word = matching.every((check) => check.label === matching[0]!.label) && matching[0]!.label ? matching[0]!.label : messages.checkTally({ status, count: matching.length });
    return [{ key: status, count: matching.length, glyph: look.glyph, tone: look.tone, word }];
  });
  const reviewTally = REVIEWER_ORDER.flatMap((reviewState) => {
    const count = pr.reviewers.filter((reviewer) => reviewer.state === reviewState).length;
    return count === 0 ? [] : [{ key: reviewState, count, ...REVIEWER[reviewState], word: messages.reviewTally({ state: reviewState, count }) }];
  });
  const passing = pr.checks.filter((check) => check.status === 'pass');
  const attention = pr.checks.filter((check) => check.status !== 'pass');

  return (
    <main ref={ref} data-slot="pull-request-page" {...rest} className={cn('mx-auto flex w-full max-w-6xl flex-col gap-8 px-4 py-8 font-sans text-content-primary sm:px-6', className)}>
      {/* A long title is 24px on a phone. The size goes to the type role, which adds the reader's text size to it. */}
      <header className="flex flex-col gap-3 border-b strong:border-b-4 border-edge-default strong:border-edge-strong [--phone-title:min(1.5rem,var(--ds-role-heading-2-size,1.75rem))]">
        <p className="m-0 type-label text-content-muted">
          {messages.kicker({ repository: pr.repository, number: pr.number })}
        </p>
        <h1 className="m-0 type-heading-2 max-sm:[--ds-role-heading-2-size:var(--phone-title)]">
          {pr.title} <span className="type-normal text-content-muted">#{pr.number}</span>
        </h1>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 type-data">
          <span data-slot="pull-request-state" className={cn('inline-flex items-center gap-1.5 border px-2 py-1 type-status', state.tone)}>
            {drawGlyph(state.glyph)}
            {messages.state({ state: pr.state })}
          </span>
          <span className="type-note text-content-secondary">
            {sentence(
              messages.wantsToMerge,
              {
                author: <span className="type-strong text-content-primary">{pr.author}</span>,
                head: <code className={BRANCH}>{pr.head}</code>,
                base: <code className={BRANCH}>{pr.base}</code>,
              },
            )} · <bdi>{pr.opened}</bdi>
          </span>
        </div>
        <section data-slot="pull-request-status" aria-label={messages.mergeStatus} className={cn('flex flex-col gap-2.5 border-s-4 bg-surface-sunken px-4 py-3', TONE_RULE[headline.tone])}>
          <p className={cn('m-0 type-heading-3', STATUS_TONE_TEXT[headline.tone])}>{headline.title}</p>
          <p className="m-0 type-data text-content-secondary">{mergeSummary(pr, failing, messages)}</p>
          {pr.state === 'open' || pr.state === 'draft' ? (
            <div className="grid grid-cols-[minmax(4rem,max-content)_minmax(0,1fr)] gap-x-4 gap-y-1.5">
              <Tally label={messages.checks} items={checkTally} />
              {reviewTally.length > 0 ? <Tally label={messages.reviews} items={reviewTally} /> : null}
            </div>
          ) : null}
        </section>
        <nav aria-label={messages.sections} className="mt-1 flex max-w-full flex-wrap gap-x-6 type-label">
          <a href="#conversation" className={TAB}>{messages.conversation}</a>
          <a href="#checks" className={TAB}>
            {messages.checks} <span className="text-content-muted">{pr.checks.length}</span>
          </a>
          <a href="#files" className={cn(TAB, 'flex items-center gap-2')}>
            {messages.filesChanged} <span className="text-content-muted">{files.length}</span>
            <ChangeCount added={added} removed={removed} labels={{ spoken: messages.lines }} className="type-label" />
          </a>
        </nav>
      </header>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_16rem]">
        <section id="conversation" aria-label={messages.conversation} className="flex min-w-0 scroll-mt-4 flex-col gap-4">
          {pr.verdict ? (
            <VerdictBand outcome={pr.verdict.outcome} title={pr.verdict.title} label={outcomeWord?.({ status: pr.verdict.outcome })}>
              {pr.verdict.context}
            </VerdictBand>
          ) : null}
          <Comment author={pr.author} meta={messages.opened}>
            <div className="flex flex-col gap-2">
              {pr.description.map((paragraph, i) => (
                <p key={i} className="m-0">{paragraph}</p>
              ))}
            </div>
          </Comment>
          {pr.conversation?.map((entry, i) => (
            <Comment key={i} author={entry.author} meta={entry.meta}>
              {entry.body}
            </Comment>
          ))}
          <p className="m-0 type-note text-content-muted">
            {messages.reviewComments({ count: commentCount })}
          </p>
        </section>

        <aside aria-label={messages.details} className="flex flex-col gap-6 type-data">
          <section className="flex flex-col gap-2">
            <h2 className={cn('m-0', label)}>{messages.reviewers}</h2>
            <ul className="m-0 flex list-none flex-col gap-2 p-0">
              {pr.reviewers.map((reviewer) => {
                const look = REVIEWER[reviewer.state];
                return (
                  <li key={reviewer.name} className="flex items-center justify-between gap-2">
                    <span>{reviewer.name}</span>
                    <span className={cn('inline-flex items-center gap-1 type-status', STATUS_TONE_TEXT[look.tone])}>
                      {drawGlyph(look.glyph)}
                      {messages.reviewer({ state: reviewer.state })}
                    </span>
                  </li>
                );
              })}
            </ul>
          </section>
          {pr.labels && pr.labels.length > 0 ? (
            <section className="flex flex-col gap-2">
              <h2 className={cn('m-0', label)}>{messages.labels}</h2>
              <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
                {pr.labels.map((name) => (
                  <li key={name} className="border border-edge-subtle bg-surface-sunken px-1.5 py-0.5 type-note">{name}</li>
                ))}
              </ul>
            </section>
          ) : null}
        </aside>
      </div>

      <section id="checks" aria-labelledby="checks-heading" className="flex scroll-mt-4 flex-col gap-3">
        <h2 id="checks-heading" className="m-0 border-b-2 border-edge-subtle pb-2 type-heading-3">{messages.checks}</h2>
        <ul className="m-0 flex list-none flex-col p-0">
          {attention.map((check) => (
            <li key={check.name} data-slot="pull-request-check" className="grid grid-cols-[minmax(7.5rem,auto)_minmax(0,1fr)] items-start gap-x-4 gap-y-1 border-b border-edge-subtle py-2.5 last:border-b-0 sm:grid-cols-[minmax(9rem,auto)_minmax(0,1fr)_auto]">
              <StatusMark vocabulary="outcome" status={check.status} label={check.label ?? outcomeWord?.({ status: check.status })} className="w-fit" />
              <div className="flex min-w-0 flex-col gap-0.5">
                <span className="type-code type-strong [overflow-wrap:anywhere]">{check.name}</span>
                {check.summary ? <span className="[overflow-wrap:anywhere] type-data text-content-secondary">{check.summary}</span> : null}
              </div>
              {check.duration ? <span className="col-start-2 type-note tabular-nums text-content-muted sm:col-start-auto">{check.duration}</span> : null}
            </li>
          ))}
        </ul>
        {passing.length > 0 ? (
          <details data-slot="pull-request-passing" className="group">
            <summary className="flex cursor-pointer list-none items-center gap-2 py-1 type-label text-intent-success [&::-webkit-details-marker]:hidden">
              <ChevronRightIcon className="text-content-muted group-open:hidden" />
              <ChevronDownIcon className="hidden text-content-muted group-open:inline-block" />
              <span><CheckIcon /> {messages.passing({ count: passing.length })}</span>
            </summary>
            <ul className="m-0 flex list-none flex-col p-0">
              {passing.map((check) => (
                <li key={check.name} data-slot="pull-request-check" className="grid grid-cols-[minmax(7.5rem,auto)_minmax(0,1fr)] items-start gap-x-4 gap-y-1 border-b border-edge-subtle py-2.5 last:border-b-0 sm:grid-cols-[minmax(9rem,auto)_minmax(0,1fr)_auto]">
              <StatusMark vocabulary="outcome" status={check.status} label={check.label ?? outcomeWord?.({ status: check.status })} className="w-fit" />
              <div className="flex min-w-0 flex-col gap-0.5">
                <span className="type-code type-strong [overflow-wrap:anywhere]">{check.name}</span>
                {check.summary ? <span className="[overflow-wrap:anywhere] type-data text-content-secondary">{check.summary}</span> : null}
              </div>
              {check.duration ? <span className="col-start-2 type-note tabular-nums text-content-muted sm:col-start-auto">{check.duration}</span> : null}
            </li>
              ))}
            </ul>
          </details>
        ) : null}
      </section>

      <section id="files" aria-labelledby="files-heading" className="flex scroll-mt-4 flex-col gap-4">
        <h2 id="files-heading" className="m-0 flex flex-wrap items-baseline gap-3 border-b-2 border-edge-subtle pb-2 type-heading-3">
          {messages.filesChanged} <ChangeCount added={added} removed={removed} labels={{ spoken: messages.lines }} className="type-strong" />
        </h2>
        <ChangeIndex label={messages.filesChanged} labels={partLabels?.changeIndex} groups={[{ title: messages.files({ count: files.length }), files: files.map(({ path, added: a, removed: r }) => ({ path, added: a, removed: r })) }]} />
        {files.map((file) => (
          <DiffView key={file.path} path={file.path} hunks={file.hunks} max={max} defaultOpen={file.hunks.some((hunk) => hunk.lines.some((line) => (line.comments?.length ?? 0) > 0))} labels={partLabels?.diffView} />
        ))}
      </section>
    </main>
  );
}
