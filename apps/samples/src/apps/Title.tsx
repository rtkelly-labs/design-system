'use client';

import '@fontsource/big-shoulders-display/latin-900.css';
import { useMemo, useSyncExternalStore } from 'react';
import { cn } from '@rtkelly-labs/design-system';
import { planStatement, statementSize } from './statement';

/** What the front pages say unless they are told otherwise. */
export const TITLE = 'Design System';

const LONGEST = 60;
const never = () => () => {};
const asked = () => new URLSearchParams(window.location.search).get('title')?.trim().slice(0, LONGEST) || null;

/**
 * The title of a front page, in the statement face: Big Shoulders at its heaviest, for one line to a
 * page and nothing else.
 *
 * Barlow is drawn with softened corners and ships no cut above bold. Neither shows in a heading, and
 * both do at this size. Big Shoulders has square corners and is narrow, so it can be set larger.
 *
 * Any title is made as large as its box allows. `className` gives the box: a width, and in `--tall`
 * the height it may take, where `cqw` is a share of that width. `?title=` in the address stands in for `title`, to try one.
 */
export function Title({ children = TITLE, as: Tag = 'h1', clear, className, textClassName }: {
  children?: string;
  /** A second copy of the same title is no heading. */
  as?: 'h1' | 'p';
  /** Marks the words for a drawing to keep clear of. */
  clear?: boolean;
  className?: string;
  textClassName?: string;
}) {
  const title = useSyncExternalStore(never, asked, () => null) ?? children;
  const statement = useMemo(() => planStatement(title), [title]);
  return (
    <Tag className={cn('m-0 [container-type:inline-size]', className)}>
      {/* The package sets the face of a heading itself, so this one goes on an element inside it. */}
      <span
        data-clear={clear ? '' : undefined}
        style={{ fontSize: statementSize(statement), lineHeight: statement.leading }}
        // Not `font-[…]`, which `cn` takes for a second weight and drops.
        className={cn("-ml-[0.03em] block [font-family:'Big_Shoulders_Display',var(--font-display)] font-black text-balance wrap-anywhere uppercase", textClassName)}
      >
        {statement.text}
      </span>
    </Tag>
  );
}
