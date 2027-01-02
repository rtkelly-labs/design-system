/**
 * What the review and code components say by themselves, in English (ADR 0024). One export for each component, named
 * as the component is, so a bundler keeps only the ones that are drawn.
 */
import { nounForm, type Noun } from '../noun';
import { counted, number, plural } from '../plural';

/** A count and the author's noun for it, or ours. */
const nouned = (count: number, noun: Noun): string => `${number(count)} ${nounForm(noun, count, 'en')}`;

type Direction = 'higher-is-better' | 'lower-is-better';
const DIRECTION: Record<Direction, string> = { 'higher-is-better': 'higher is better', 'lower-is-better': 'lower is better' };

export const codeLines = {
  /** In the gap between two excerpts: how many lines are left out. */
  notShown: ({ count }: { count: number }) => `${count} ${plural(count, 'line', 'lines')} not shown`,
  /** Read out before `line` and the number of a line with a finding on it. */
  finding: 'finding on',
  /** Read out before `line` and the number of a line that is picked out. */
  selected: 'selected',
  /** Read out before every line number. */
  line: 'line',
};

export const codeView = {
  // `CodeView` hands its words to the lines it draws, so its `labels` reach them.
  ...codeLines,
  /** The name of the code, when it has no path. */
  label: 'Code',
  /** In place of the code, when there is none. */
  empty: 'No code to show.',
};

export const referenceList = {
  // `ReferenceList` hands its words to the lines it draws, so its `labels` reach them.
  ...codeLines,
  /** Above the list: how many places, in how many files. `noun` is the author's word for a place. */
  total: ({ count, files, noun }: { count: number; files: number; noun?: Noun }) =>
    `${nouned(count, noun ?? ['use', 'uses'])} in ${files} ${plural(files, 'file', 'files')}`,
  /** Read out after the number beside a file: what it counts. `noun` is the author's word for a place. */
  noun: ({ count, noun }: { count: number; noun?: Noun }) => nounForm(noun ?? ['use', 'uses'], count, 'en'),
  /** In place of the list, when there are no places. */
  empty: 'Nothing uses it.',
};

export const symbolDetails = {
  /** The first line: what kind of thing it is, and what it is inside. */
  kindIn: ({ kind, container }: { kind: string; container: string }) => `${kind} in ${container}`,
  /** At the foot: the file it is in and its line. */
  place: ({ file, line }: { file: string; line: number }) => `${file}, line ${line}`,
  /** At the foot, when nothing uses it. */
  unused: 'Nothing uses it',
  /** At the foot: how many uses, and in how many files when that is known. */
  uses: ({ count, files }: { count: number; files?: number }) =>
    `${counted(count, 'use', 'uses')}${files === undefined ? '' : ` in ${files} ${plural(files, 'file', 'files')}`}`,
};

export const fileStrips = {
  /** Above the bars: what their lengths mean. */
  caption: ({ longest }: { longest: number }) => `Each bar is as long as its file. The longest is ${counted(longest, 'line', 'lines')}.`,
  /** In place of the bars, when there are no files. */
  empty: 'No files to show.',
  /** Read out after the number beside a bar: what it counts. `noun` is the author's word for a mark. */
  noun: ({ count, noun }: { count: number; noun?: Noun }) => nounForm(noun ?? ['place', 'places'], count, 'en'),
  /** Beside a bar: how many of its marks are findings. */
  findings: ({ count }: { count: number }) => counted(count, 'finding', 'findings'),
  /** Read out last beside a bar: how long the file is. */
  inLines: ({ lines }: { lines: number }) => `, in ${counted(lines, 'line', 'lines')}`,
};

export const dependencyLayers = {
  /** Above the layers: the rule that lets a layer use any layer under it. */
  ruleDown: 'The rule: a layer uses only what is under it.',
  /** Above the layers: the rule that lets a layer use only the next one. */
  ruleNext: 'The rule: a layer uses only the layer right under it.',
  /** After the rule: how many links break it. */
  broken: ({ count }: { count: number }) => `${counted(count, 'link', 'links')} ${plural(count, 'breaks', 'break')} it.`,
  /** After the rule, when no link breaks it. */
  unbroken: 'Nothing breaks it.',
  /** In place of the drawing, when there are no layers. */
  empty: 'No layers to draw.',
  /** The name of the list of layers. */
  layers: 'Layers, the top one first',
  /** In a layer's box: how many things are in it. `noun` is the author's word for one. */
  items: ({ count, noun }: { count: number; noun?: Noun }) => nouned(count, noun ?? ['item', 'items']),
  /** Between two layers: how many links go down. */
  down: ({ count }: { count: number }) => `${counted(count, 'link', 'links')} down`,
  /** Between two layers, when no link goes down. */
  noneDown: 'No links down',
  /** A link that breaks the rule, and the heading of a pair of layers with such links. */
  uses: ({ from, to }: { from: string; to: string }) => `${from} uses ${to}`,
  /** The name of the list of links between two layers. */
  linksBetween: ({ from, to }: { from: string; to: string }) => `Links from ${from} to ${to}`,
  /** After a link that nothing has confirmed. */
  notConfirmed: '(not confirmed)',
  /** The button beside a link that asks for its lines. */
  lines: 'Lines',
  /** The name of that button. */
  linesWhere: ({ from, to }: { from: string; to: string }) => `Lines where ${from} uses ${to}`,
  /** Under the drawing: how many things are in no layer. `noun` is the author's word for one. */
  outside: ({ count, noun }: { count: number; noun?: Noun }) => `${nouned(count, noun ?? ['item', 'items'])} in no layer here, and not checked.`,
};

export const dependencyLink = {
  // `DependencyLink` hands these to the lines it draws, so its `labels` reach them.
  ...codeLines,
  /** The name of the link and the heading of each direction. A link that means something else has a sentence of its own in `labels`. */
  link: ({ from, to }: { from: string; to: string }) => `${from} uses ${to}`,
  /** Under a direction with no lines behind it. */
  notFound: 'No line was found that makes this link, so it is not confirmed.',
  /** Above both directions, when the two use each other. */
  mutual: 'They use each other, so neither can change alone.',
  /** Above the lines of a direction: how many places, in how many files. */
  places: ({ count, files }: { count: number; files: number }) => `${counted(count, 'place', 'places')} in ${files} ${plural(files, 'file', 'files')}`,
  /** Read out after the number beside a file: what it counts. */
  place: ({ count }: { count: number }) => plural(count, 'place', 'places'),
};

export const dependencyNeighbours = {
  /** In place of the drawing, when the graph has nothing with the id asked for. */
  unknown: ({ id }: { id: string }) => `Nothing here is called ${id}.`,
  /** In place of the drawing, when the graph is empty. */
  empty: 'No dependencies to draw.',
  /** The heading of the left list, with how many are in it. */
  usedBy: ({ count }: { count: number }) => (count ? `Used by ${count}` : 'Used by'),
  /** The name of the left list. */
  usedByList: ({ name }: { name: string }) => `Used by ${name}`,
  /** The heading of the right list, with how many are in it. */
  uses: ({ count }: { count: number }) => (count ? `Uses ${count}` : 'Uses'),
  /** The name of the right list. */
  usesList: ({ name }: { name: string }) => `Uses ${name}`,
  /** On a neighbour that the centre uses and is used by. */
  mutual: 'use each other',
  /** On a neighbour whose link nothing has confirmed. */
  notConfirmed: 'not confirmed',
  /** The button beside a neighbour that asks for the lines of its link. */
  lines: 'Lines',
  /** The name of that button. */
  linesWhere: ({ from, to }: { from: string; to: string }) => `Lines where ${from} uses ${to}`,
  /** In place of a list with nothing in it. */
  nothing: 'Nothing.',
  /** The name of the box in the middle. */
  centre: ({ name, uses, usedBy }: { name: string; uses: number; usedBy: number }) => `${name}, uses ${uses}, used by ${usedBy}`,
  /** Under the name in the middle: the group it is in. */
  inGroup: ({ group }: { group: string }) => `In ${group}`,
  /** The name of the key under the drawing. */
  key: 'Key',
  /** In the key: the line with a head at each end. */
  keyMutual: 'Use each other',
  /** In the key: the dashed line. */
  keyNotConfirmed: 'Not confirmed',
};

/** A change in words: `1 line added, 50 lines removed`. */
const changes = ({ added, removed, moved, noun }: { added: number; removed: number; moved?: number; noun?: Noun }): string => {
  const say = (count: number, verb: string) => `${count} ${noun ? `${nounForm(noun, count, 'en')} ` : ''}${verb}`;
  return [say(added, 'added'), say(removed, 'removed'), ...(moved == null ? [] : [say(moved, 'moved')])].join(', ');
};
const changedLines = ({ added, removed }: { added: number; removed: number }): string => changes({ added, removed, noun: ['line', 'lines'] });

export const changeCount = {
  /** Read out in place of the signs. `moved` is given only when it is drawn, and `noun` is the author's word for what is counted. */
  spoken: changes,
};

export const changeIndex = {
  /** The name of the index. */
  label: 'Changed files',
  /** In place of the index, when no group has a file. */
  empty: 'No files changed.',
  /** Read out for a change count: the lines added and removed. */
  lines: changedLines,
};

type ComparedKind = 'target' | 'merge-base' | 'parent' | 'ancestor' | 'given';
const WHY: Record<ComparedKind, string> = {
  target: "the target branch's newest commit",
  'merge-base': 'where the branch left its target',
  parent: 'the commit before',
  ancestor: 'the nearest earlier commit with a record',
  given: 'as asked',
};

export const comparisonPoint = {
  /** The name of the drawing. */
  label: 'What was compared',
  /** Beside the commit the change was held against: why that one. */
  comparedWith: ({ kind }: { kind: ComparedKind }) => `Compared with this, ${WHY[kind]}`,
  /** Beside the change, when it was compared with itself. */
  itself: ({ kind }: { kind: ComparedKind }) => `This change, compared with itself, ${WHY[kind]}`,
  /** Beside the change, when it was compared with another commit. */
  change: 'This change',
  /** Beside the change, when nothing was compared. `reason` is the author's. */
  notCompared: ({ reason }: { reason?: string }) => ['Not compared.', reason].filter(Boolean).join(' '),
  /** The row for the commits passed over because they had no record. */
  skipped: ({ count }: { count: number }) => `${count} ${plural(count, 'commit', 'commits')} with no record`,
};

export const deltaValue = {
  /** Read out in place of a value that is not a measurement. */
  notMeasured: 'not measured',
  /** Before a value with no baseline. */
  new: 'New',
  /** After a baseline's value with nothing to compare it with. */
  gone: 'Gone',
  /** Read out after a value that did not move. */
  unchanged: 'unchanged',
  /** Read out between the baseline's value and the candidate's. */
  to: 'to',
  /** In place of the relative change, when the baseline is zero. */
  notApplicable: 'n/a',
  /** Read out last: whether the move is with or against the direction the measurement prefers. */
  trend: ({ trend, direction }: { trend: 'against' | 'with'; direction: Direction }) =>
    trend === 'against' ? `, against the preferred direction (${DIRECTION[direction]})` : `, with the preferred direction (${DIRECTION[direction]})`,
};

export const diffView = {
  /** Read out before a line number in the first gutter. */
  baselineLine: 'baseline line',
  /** Read out before a line number in the second gutter. */
  candidateLine: 'candidate line',
  /** In place of the lines, when the file has no hunks. */
  empty: 'No line changes.',
  /** The name of the region that scrolls. */
  region: ({ path }: { path: string }) => `Diff of ${path}`,
  /** The caption of the table of lines. */
  caption: ({ path, added, removed }: { path: string; added: number; removed: number }) => `Changes to ${path}: ${added} added, ${removed} removed`,
  /** Read out in the row that starts a hunk. */
  hunk: 'hunk',
  /** Read out for the `+` of an added line. */
  added: 'added',
  /** Read out for the `−` of a removed line. */
  removed: 'removed',
  /** Read out after a comment's author: which line it is on. */
  commented: ({ removed, line }: { removed: boolean; line?: number }) => `commented on ${removed ? 'removed' : ''} line ${line ?? ''}`,
  /** Read out for the change count in the summary: the lines added and removed. */
  lines: changedLines,
};

export const keyedDiff = {
  /** The heading of the first column. */
  change: 'Change',
  /** The heading of the identity column. */
  identity: 'Record',
  /** In place of the rows, when there are none. */
  empty: 'No records changed.',
  /** The word for a record that was added. */
  added: 'Added',
  /** The word for a record that was removed. */
  removed: 'Removed',
  /** The word for a record that changed. */
  changed: 'Changed',
  /** The word for a record that was renamed. */
  renamed: 'Renamed',
  /** The word for a record that did not change. */
  unchanged: 'Unchanged',
};

export const provenanceStrip = {
  /** The name of the strip. */
  label: 'Provenance',
};

const OUTCOME = { pass: 'Pass', warn: 'Warn', fail: 'Fail', 'needs-review': 'Needs review', inconclusive: 'Inconclusive', none: 'No verdict' };
const DELTA = {
  unchanged: 'Unchanged',
  changed: 'Changed',
  unavailable: 'Unavailable',
  invalid: 'Invalid',
  incompatible: 'Incompatible',
  inconclusive: 'Inconclusive',
  unsupported: 'Unsupported',
};
const EVIDENCE = { produced: 'Produced', unavailable: 'Unavailable', invalid: 'Invalid', inconclusive: 'Inconclusive' };
const TRUST = { trusted: 'Trusted', candidate: 'Candidate', untrusted: 'Untrusted', missing: 'Missing', corrupt: 'Corrupt', incompatible: 'Incompatible' };

export const vocabulary = {
  /** The word for an Assessment's outcome. */
  outcome: ({ status }: { status: keyof typeof OUTCOME }): string => OUTCOME[status],
  /** The word for a Delta's status. */
  delta: ({ status }: { status: keyof typeof DELTA }): string => DELTA[status],
  /** The word for an Evidence document's status. */
  evidence: ({ status }: { status: keyof typeof EVIDENCE }): string => EVIDENCE[status],
  /** The word for a baseline's trust state. */
  trust: ({ status }: { status: keyof typeof TRUST }): string => TRUST[status],
};

type PullRequestState = 'open' | 'draft' | 'merged' | 'closed';
type ReviewerState = 'approved' | 'changes-requested' | 'commented' | 'pending';
const STATE: Record<PullRequestState, string> = { open: 'Open', draft: 'Draft', merged: 'Merged', closed: 'Closed' };
const REVIEWER: Record<ReviewerState, string> = {
  approved: 'Approved',
  'changes-requested': 'Changes requested',
  commented: 'Commented',
  pending: 'Review pending',
};
const REVIEW_TALLY: Record<ReviewerState, string> = {
  approved: 'approved',
  'changes-requested': 'changes requested',
  commented: 'commented',
  pending: 'pending',
};
const CHECK_TALLY: Record<keyof typeof OUTCOME, string> = {
  pass: 'pass',
  warn: 'warn',
  fail: 'fail',
  'needs-review': 'needs review',
  inconclusive: 'inconclusive',
  none: 'no verdict',
};

export const pullRequestPage = {
  /** Above the title: the repository and the pull request's number. */
  kicker: ({ repository, number }: { repository: string; number: number }) => `${repository} · pull request #${number}`,
  /** The chip under the title: the pull request's state. */
  state: ({ state }: { state: PullRequestState }): string => STATE[state],
  /**
   * Beside the chip: who wants to merge which branch into which. Each value stands for an element the page draws: put it
   * where it goes and leave it as it is.
   */
  wantsToMerge: ({ author, head, base }: { author: string; head: string; base: string }) => `${author} wants to merge ${head} into ${base}`,
  /** The name of the status panel. */
  mergeStatus: 'Merge status',
  /** The panel's headline for a merged pull request. */
  headlineMerged: 'Merged',
  /** The panel's headline for a closed pull request. */
  headlineClosed: 'Closed',
  /** The panel's headline for a draft. */
  headlineDraft: 'Draft',
  /** The panel's headline when a check fails or a reviewer asked for changes. */
  headlineBlocked: 'Cannot merge yet',
  /** The panel's headline when every reviewer approved and no check fails. */
  headlineReady: 'Ready to merge',
  /** The panel's headline when reviews are still to come. */
  headlineWaiting: 'Waiting on review',
  /** The panel's reason for a merged pull request. */
  summaryMerged: ({ base }: { base: string }) => `Merged into ${base}.`,
  /** The panel's reason for a closed pull request. */
  summaryClosed: 'Closed without merging.',
  /** The part of the panel's reason about checks, which the four reasons under it take as `checks`. */
  failingChecks: ({ count }: { count: number }) => (count > 0 ? `${count} failing ${plural(count, 'check', 'checks')}.` : 'No failing checks.'),
  /** The panel's reason for a draft. */
  summaryDraft: ({ checks }: { checks: string }) => `${checks} Still a draft, so it cannot merge yet.`,
  /** The panel's reason when reviewers asked for changes. */
  summaryBlocked: ({ reviewers, checks }: { reviewers: readonly string[]; checks: string }) => `Changes requested by ${reviewers.join(' and ')}. ${checks}`,
  /** The panel's reason when every reviewer approved. */
  summaryApproved: ({ checks }: { checks: string }) => `${checks} Approved.`,
  /** The panel's reason when reviews are still to come. */
  summaryWaiting: ({ checks }: { checks: string }) => `${checks} Waiting on review.`,
  /** In the panel and as a heading: the checks. */
  checks: 'Checks',
  /** In the panel: the reviews. */
  reviews: 'Reviews',
  /** In the panel's tally of checks, after a number: the outcome counted. `count` is that number, for its form. */
  checkTally: ({ status }: { status: keyof typeof OUTCOME; count: number }) => CHECK_TALLY[status],
  /** In the panel's tally of reviews, after a number: the state counted. `count` is that number, for its form. */
  reviewTally: ({ state }: { state: ReviewerState; count: number }) => REVIEW_TALLY[state],
  /** The name of the links to the page's sections. */
  sections: 'Pull request sections',
  /** The link to the conversation, and its name. */
  conversation: 'Conversation',
  /** The link to the files, their heading, and the name of their index. */
  filesChanged: 'Files changed',
  /** After the author's name on the description. */
  opened: 'opened this pull request',
  /** Under the conversation: how many comments are on the files. */
  reviewComments: ({ count }: { count: number }) => `${count} review ${plural(count, 'comment', 'comments')} on the changed files.`,
  /** The name of the side rail. */
  details: 'Details',
  /** The heading of the reviewers in the side rail. */
  reviewers: 'Reviewers',
  /** Beside a reviewer: what they did. */
  reviewer: ({ state }: { state: ReviewerState }): string => REVIEWER[state],
  /** The heading of the labels in the side rail. */
  labels: 'Labels',
  /** The fold of checks that passed: how many. */
  passing: ({ count }: { count: number }) => `${count} passing`,
  /** The title of the index of files: how many. */
  files: ({ count }: { count: number }) => `${count} ${plural(count, 'file', 'files')}`,
  /** Read out for a change count: the lines added and removed. */
  lines: changedLines,
};

export const reviewReportPage = {
  /** The heading of the measurements. */
  measuredDrift: 'Measured drift',
  /** The heading of the caveats, when there are no measurements. */
  caveats: 'Caveats',
  /** Under the heading of the measurements: how to read them. */
  measuredNote:
    'Each measurement with its direction. Red with ▲ or ▼ in bold marks a move against the preferred direction, green a move with it; a move under 2% stays uncoloured as noise. That says which way the number went, not whether it is acceptable: that is for a policy to decide.',
  /** Read out after a column's heading: the direction it prefers. */
  direction: ({ direction }: { direction: Direction }): string => DIRECTION[direction],
  /** The heading of the records. */
  records: 'Records by identity',
  /** The heading of the files, and the name of their index. */
  changedFiles: 'Changed files',
};
