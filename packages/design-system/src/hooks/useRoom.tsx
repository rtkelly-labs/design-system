'use client';

import type { ReactNode } from 'react';
import { useMeasuredWidth } from './useMeasuredWidth';

const ROOM = 500;

/**
 * Whether a component's container has 500px to give, for one that has a wide
 * and a narrow layout. Returns a probe to render inside the container, and the
 * answer: true until measured, and on a phone, where the probe is not drawn.
 * Gate the wide layout's classes with `sm:`.
 *
 * It measures the probe, not the content. In a parent sized by its content, a
 * narrow layout makes the parent narrow, so content that measured itself would
 * never see the room come back. The probe has no height and always asks for
 * 500px, but its minimum is 0, so it never holds the container open.
 */
export function useRoom(): [probe: ReactNode, roomy: boolean] {
  const [ref, width] = useMeasuredWidth<HTMLDivElement>(ROOM);
  return [
    <div ref={ref} aria-hidden="true" className="hidden h-0 grid-cols-[minmax(0,500px)] sm:grid" />,
    width >= ROOM,
  ];
}
