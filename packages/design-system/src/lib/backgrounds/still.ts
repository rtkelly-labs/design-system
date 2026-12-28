import type { InkRoles } from './ink';
import { svgMarks } from './svgPen';
import type { Background, SceneOptions } from './types';

/** Enough for every background on a page. A still is tens of kilobytes. */
const KEEP = 24;
const kept = new Map<string, { background: Background; marks: string }>();

/** The drawing at one moment, kept for each set of options, so a parent that re-renders does not redraw it. */
export function stillMarks(background: Background, options: SceneOptions, roles: InkRoles, at = 0): string {
  const key = JSON.stringify([background.name, options, roles, at]);
  const found = kept.get(key);
  // Two definitions can share a name.
  if (found?.background === background) return found.marks;
  const marks = svgMarks(background, options, roles, at);
  if (kept.size >= KEEP) kept.delete(kept.keys().next().value!);
  kept.set(key, { background, marks });
  return marks;
}
