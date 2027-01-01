/*
 * The icons Material does not have, in its hand. Look for it there first, under another name.
 *
 * 1. Write only the centre lines, on a 24px grid. The weight, the ends and the colour are given.
 * 2. Whole numbers from 3 to 21. Straight lines at 0, 45 or 90 degrees. A curve is a whole circle,
 *    and only where the thing is round.
 * 3. Draw the object, not a scene: about as many lines as its neighbours, no two closer than 2px.
 *
 * `iconProblems` measures 1 and 2, and icons.test.tsx holds every icon here to it. Whether it looks
 * like the thing it cannot tell: look at it at 16px among the others, in the `Drawn here` story.
 */
import { drawIcon } from './createIcon';

/** Two square commits on a trunk, and one on a branch from it. */
export const GitBranchIcon = /* @__PURE__ */ drawIcon('GitBranch', 'M3 3h6v6H3zM3 15h6v6H3zM15 3h6v6h-6zM6 9v6M18 9v3H6');

/** An index, small: a heading over its entries. The heading is the lead. */
export const IndexIcon = /* @__PURE__ */ drawIcon('Index', 'M3 12h12M3 18h12', 'M3 6h18');

/** The shape, not the gem: a point that matters on a line. */
export const DiamondIcon = /* @__PURE__ */ drawIcon('Diamond', 'M12 4l8 8l-8 8l-8 -8z');
