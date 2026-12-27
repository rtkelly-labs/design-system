'use client';

import type { ReactNode } from 'react';
import { useMeasuredWidth } from './useMeasuredWidth';

/**
 * Whether a component's container has 31.25rem to give (500px at the default
 * text size), for one that has a wide and a narrow layout. Returns a probe to
 * render inside the container, and the answer: true until measured, and on a
 * phone, where the probe is not drawn. Gate the wide layout's classes with
 * `sm:`, and give the probe a wrapper with a neighbour, so that it is never an
 * item of its own in a parent with a gap.
 *
 * It measures the probe, not the content. In a parent sized by its content, a
 * narrow layout makes the parent narrow, so content that measured itself would
 * never see the room come back. The probe has no height and always asks for
 * the full width, but its minimum is 0, so it never holds the container open.
 * The box inside it is always the full width, to compare with.
 */
export function useRoom(): [probe: ReactNode, roomy: boolean] {
  const [probe, room] = useMeasuredWidth<HTMLDivElement>(0);
  const [full, needed] = useMeasuredWidth<HTMLDivElement>(0);
  return [
    <div ref={probe} aria-hidden="true" className="hidden h-0 grid-cols-[minmax(0,31.25rem)] overflow-hidden sm:grid">
      <div ref={full} className="w-[31.25rem]" />
    </div>,
    room >= needed,
  ];
}
