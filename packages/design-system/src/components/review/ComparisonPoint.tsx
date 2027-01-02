import type * as React from 'react';
import { comparisonPoint as comparisonPointMessages } from '../../messages/en/review';
import { withLabels, type Labels } from '../../messages/messages';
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

interface ComparisonPointOwnProps extends Omit<React.HTMLAttributes<HTMLDivElement>, 'children'> {
  /** Accessible name for the drawing. */
  label?: string;
  /** The commit under review. */
  commit: ComparisonCommit;
  /** For `ancestor`: how many commits were passed over because they have no record. */
  distance?: number;
  /** For `none`: why nothing could be compared. */
  reason?: string;
  /** Words to use instead of this component's own, for this one alone (ADR 0024). */
  labels?: Labels<'comparisonPoint'> & Labels<'commitGraph'>;
  /** Additional classes for the root. */
  className?: string;
}

interface ComparisonPointCompared {
  /** Why `base` is the commit compared with, or `none` when nothing was. */
  kind: Exclude<ComparisonKind, 'none'>;
  /** The commit it was compared with. Left out when `kind` is `none`. */
  base: ComparisonCommit;
}

interface ComparisonPointNotCompared {
  kind: 'none';
  base?: never;
}

export type ComparisonPointProps = ComparisonPointOwnProps & (ComparisonPointCompared | ComparisonPointNotCompared);

/**
 * What a result was compared with, drawn: the commit under review, the one it was held against,
 * and any commits between them that had no record.
 *
 * It draws only what the result says. `target` and `given` get no line between the two, because
 * neither says that the change was built on the other commit. With nothing to compare (`none`) the
 * change is drawn alone.
 *
 * @example
 * ```tsx
 * <ComparisonPoint kind="merge-base" commit={{ id: '9f31c02' }} base={{ id: '71a9e35' }} />
 * ```
 */
export function ComparisonPoint(
  { ref, label, kind, commit, base, distance = 0, reason, labels, ...rest }: ComparisonPointProps & React.RefAttributes<HTMLDivElement>,
) {
  const messages = withLabels(comparisonPointMessages, labels);
  // Two rows cannot share an id, and one commit is one dot, so its only row says both things.
  const itself = kind !== 'none' && base?.id === commit.id;
  const compared = kind !== 'none' && base && !itself ? { base, why: messages.comparedWith({ kind }) } : undefined;
  // The row for the commits passed over is named by its count, so that is its id. With no words it is still a row.
  const skipped = compared && kind === 'ancestor' && distance > 0 ? messages.skipped({ count: distance }) || '…' : undefined;
  const related = kind !== 'target' && kind !== 'given';

  const parents = compared && related ? [skipped ?? compared.base.id] : [];
  const note = itself ? messages.itself({ kind }) : compared ? messages.change : messages.notCompared({ reason });

  const commits: CommitGraphCommit[] = [{ ...commit, state: 'current', parents, note }];
  if (compared && skipped) commits.push({ id: skipped, state: 'missing', parents: [compared.base.id] });
  if (compared) commits.push({ ...compared.base, state: 'base', note: compared.why });

  return (
    <CommitGraph
      data-slot="comparison-point"
      ref={ref}
      label={label ?? messages.label}
      commits={commits}
      labels={labels}
      // A branch is drawn beside the line it was compared with; a commit on that line is drawn in it.
      trunk={compared && (kind === 'target' || kind === 'merge-base') ? compared.base.id : undefined}
      {...rest}
    />
  );
}
