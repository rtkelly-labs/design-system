'use client';

import '@fontsource/big-shoulders-display/latin-900.css';
import { useSyncExternalStore } from 'react';
import { cn } from '@rtkelly-labs/design-system';
import { planStatement, statementSize } from './statement';

/** What the front pages say unless they are told otherwise. */
const TITLE = 'Design System';

/** Stands a title's last line on the bottom edge of what it is in: the space under its capitals is taken off. */
export const STANDING = '-mb-[calc((1lh-0.735em)/2)]';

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
 * `drawn` is the same words again as part of a picture, so not a heading, and not read out.
 */
export function Title({ children = TITLE, drawn = false, className, textClassName }: {
  children?: string;
  drawn?: boolean;
  className?: string;
  textClassName?: string;
}) {
  const title = useSyncExternalStore(never, asked, () => null) ?? children;
  const statement = planStatement(title);
  const Box = drawn ? 'div' : 'h1';
  return (
    <Box aria-hidden={drawn || undefined} className={cn('m-0 [container-type:inline-size]', className)}>
      {/* The package sets the face of a heading itself, so this one goes on an element inside it. */}
      <span
        style={{ fontSize: statementSize(statement), lineHeight: statement.leading }}
        // Not `font-[…]`, which `cn` takes for a second weight and drops.
        className={cn("-ml-[0.03em] block [font-family:'Big_Shoulders_Display',var(--font-display)] font-black text-balance wrap-anywhere uppercase", textClassName)}
      >
        {statement.text}
      </span>
    </Box>
  );
}
