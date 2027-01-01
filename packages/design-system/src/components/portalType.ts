'use client';

import { useCallback, useRef } from 'react';
import { CONTROL_SIZES } from '../theme/media';
import { FACE_SETTING, HEADING_HYPHENS, STRENGTH_SETTING, TYPE_ROLES, TYPE_ROLE_FIELDS } from '../theme/type';

// The type settings for a surface portalled out of its trigger's subtree.
//
// `portalTheme.ts` carries the Level across by context. A type set or a swapped
// setting (ADR 0017) is an attribute or a custom property on any element, which
// React knows nothing about, so it is read from the trigger as the surface
// mounts: whatever differs there is written onto the portal's root. Not
// exported from the package.
const SETTINGS = [
  ...Object.values(FACE_SETTING),
  ...Object.values(STRENGTH_SETTING),
  '--ds-word-text',
  '--ds-word-code',
  HEADING_HYPHENS,
  // The control step (ADR 0012), which the options of a field with no `size` of its own take.
  '--ds-control-size',
  '--ds-control-leading',
  // And each named step, for a field that has one where the form has changed what it holds.
  ...CONTROL_SIZES.flatMap((size) => [`--ds-control-${size}-size`, `--ds-control-${size}-leading`]),
  ...Object.keys(TYPE_ROLES).flatMap((role) => TYPE_ROLE_FIELDS.map((field) => `--ds-role-${role}-${field}`)),
];

/**
 * `trigger` and `root` are refs for the element that opens a portalled surface and for the surface's
 * root. Call `sync` as it opens: a surface may stay mounted while closed, and the settings round its
 * trigger can change in between.
 */
export function usePortalType() {
  const trigger = useRef<HTMLElement | null>(null);
  const surface = useRef<HTMLElement | null>(null);
  const sync = useCallback(() => {
    const node = surface.current;
    if (!node || !trigger.current) return;
    for (const name of SETTINGS) node.style.removeProperty(name);
    const from = getComputedStyle(trigger.current);
    const to = getComputedStyle(node);
    // Collected before any is written, so a write does not send the next read back to style.
    const changed = SETTINGS.map((name) => [name, from.getPropertyValue(name)] as const).filter(([name, value]) => value !== to.getPropertyValue(name));
    // An empty value is a setting reset with `initial` round the trigger: say so, or the page's would be inherited.
    for (const [name, value] of changed) node.style.setProperty(name, value || 'initial');
  }, []);
  const root = useCallback(
    (node: HTMLElement | null) => {
      surface.current = node;
      sync();
    },
    [sync],
  );
  return { trigger, root, sync };
}
