import * as React from 'react';
import { CommitGraph, type CommitGraphCommit } from '../docs/figures/CommitGraph';

/**
 * Why a commit was the one to compare with, in the Diffra result's words. `ancestor` means the one
 * wanted had no record and an earlier one was used; `none` means nothing could be.
 */
export type ComparisonKind = 'target' | 'merge-base' | 'parent' | 'ancestor' | 'given' | 'none';

export interface ComparisonCommit {
  /** Its hash. A full one is printed short. */
  id: string;
  /** The first line of its message. */
  subject?: string;
  /** Makes the subject a link. */
  href?: string;
}

export interface ComparisonPointProps extends Omit<React.HTMLAttributes<HTMLDivElement>, 'children'> {
  /** Accessible name for the drawing. */
  label?: string;
  /** Why `base` is the commit compared with. */
  kind: ComparisonKind;
  /** The commit under review. */
  commit: ComparisonCommit;
  /** The commit it was compared with. Left out when `kind` is `none`. */
  base?: ComparisonCommit;
  /** For `ancestor`: how many commits were passed over because they have no record. */
  distance?: number;
  /** For `none`: why nothing could be compared. */
  reason?: string;
  /** Additional classes for the root. */
  className?: string;
}

const WHY: Record<Exclude<ComparisonKind, 'none'>, string> = {
  target: "Compared with this, the target branch's newest commit",
  'merge-base': 'Compared with this, where the branch left its target',
  parent: 'Compared with this, the commit before',
  ancestor: 'Compared with this, the nearest earlier commit with a record',
  given: 'Compared with this, as asked',
};

/** Stands for a parent that is not drawn. A space cannot be in a hash or a branch name. */
const EARLIER = 'an earlier commit';

/**
 * What a result was compared with, drawn: the commit under review, the one it was held against,
 * and any commits between them that had no record.
 *
 * It draws only what the result says. `target` and `given` get no line between the two, because
 * neither says that the change was built on the other commit. With nothing to compare (`none`) the
 * line runs off the end.
 *
 * @example
 * ```tsx
 * <ComparisonPoint kind="merge-base" commit={{ id: '9f31c02' }} base={{ id: '71a9e35' }} />
 * ```
 */
export const ComparisonPoint = React.forwardRef<HTMLDivElement, ComparisonPointProps>(function ComparisonPoint(
  { label = 'What was compared', kind, commit, base, distance = 0, reason, ...rest },
  ref,
) {
  // Two rows cannot share an id, and one commit is one dot, so its only row says both things.
  const itself = kind !== 'none' && base?.id === commit.id;
  const compared = kind !== 'none' && base && !itself ? { base, why: WHY[kind] } : undefined;
  // The row for the commits passed over is named by its count, so that is its id.
  const skipped = compared && kind === 'ancestor' && distance > 0 ? `${distance} ${distance === 1 ? 'commit' : 'commits'} with no record` : undefined;
  const related = kind !== 'target' && kind !== 'given';

  const parent = skipped ?? compared?.base.id ?? EARLIER;
  const joined = compared ? related : !itself;
  const note = itself ? 'This change, compared with itself' : compared ? 'This change' : ['Not compared.', reason].filter(Boolean).join(' ');

  const commits: CommitGraphCommit[] = [{ ...commit, state: 'current', parents: joined ? [parent] : [], note }];
  if (compared && skipped) commits.push({ id: skipped, state: 'missing', parents: [compared.base.id] });
  if (compared) commits.push({ ...compared.base, state: 'base', note: compared.why });

  return (
    <CommitGraph
      data-slot="comparison-point"
      ref={ref}
      label={label}
      commits={commits}
      // A branch is drawn beside the line it was compared with; a commit on that line is drawn in it.
      trunk={compared && (kind === 'target' || kind === 'merge-base') ? compared.base.id : undefined}
      {...rest}
    />
  );
});
