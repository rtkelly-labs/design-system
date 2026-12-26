/*
 * The icons Material does not have, in its hand. DESIGN.md §6 says how one is drawn, and
 * icons.test.tsx measures it.
 */
import { drawIcon } from './createIcon';

/** Two square commits on a trunk, and one on a branch from it. */
export const GitBranchIcon = /* @__PURE__ */ drawIcon('GitBranch', 'M3 3h6v6H3zM3 15h6v6H3zM15 3h6v6h-6zM6 9v6M18 9v3H6');

/** An index, small: a heading over its entries. The heading is the lead. */
export const IndexIcon = /* @__PURE__ */ drawIcon('Index', 'M3 12h12M3 18h12', 'M3 6h18');

/** The shape, not the gem: a point that matters on a line. */
export const DiamondIcon = /* @__PURE__ */ drawIcon('Diamond', 'M12 4l8 8l-8 8l-8 -8z');
