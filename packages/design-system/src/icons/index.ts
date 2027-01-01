/*
 * Every interface icon. To add one of Material's, add a line to `material.json` and run `pnpm icons:build`.
 *
 * An icon means one thing wherever it is met (DESIGN.md §6):
 *
 * - `CloseIcon` closes or removes, and `CheckIcon` is chosen, passed or done;
 * - `FailedIcon`, the solid octagon, is a thing that failed: the one solid status, so it is found first in a list;
 * - `WarningIcon`, the triangle, is a warning, and `ErrorIcon`, the circle, heads a message about danger;
 * - `HandIcon` is waiting on a person.
 */
export { createIcon, drawIcon, type Icon, type IconProps, type IconSize } from './createIcon';
export { iconProblems } from './iconProblems';
export * from './drawn';
export * from './material';
