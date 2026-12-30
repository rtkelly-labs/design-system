'use client';

import { useRef } from 'react';
import type { PointerEvent } from 'react';

interface Drag {
  /** Called once, when the pointer has moved far enough to mean it. */
  onStart: (event: PointerEvent<HTMLElement>) => void;
  /** Called with how far the pointer is from where it went down. */
  onMove: (dx: number, dy: number, event: PointerEvent<HTMLElement>) => void;
  /** Taken away before it was let go, by the system or another gesture. */
  onCancel?: () => void;
  onEnd?: (event: PointerEvent<HTMLElement>) => void;
}

/** Below this a press is a click, however unsteady the hand. */
const THRESHOLD = 4;

/**
 * Drag handlers for one element. The pointer is captured, so the drag goes on
 * when it is faster than the element, and over an iframe, which would
 * otherwise take the events for its own page.
 */
export function useDrag({ onStart, onMove, onEnd, onCancel }: Drag) {
  // One pointer's at a time: a second finger neither moves it nor ends it.
  const from = useRef<{ id: number; x: number; y: number; dragging: boolean } | null>(null);
  return {
    onPointerDown: (event: PointerEvent<HTMLElement>) => {
      if (event.button !== 0 || (from.current && event.currentTarget.hasPointerCapture(from.current.id))) return;
      event.currentTarget.setPointerCapture(event.pointerId);
      from.current = { id: event.pointerId, x: event.clientX, y: event.clientY, dragging: false };
    },
    onPointerMove: (event: PointerEvent<HTMLElement>) => {
      const start = from.current;
      if (start?.id !== event.pointerId) return;
      const dx = event.clientX - start.x;
      const dy = event.clientY - start.y;
      if (!start.dragging) {
        if (Math.hypot(dx, dy) < THRESHOLD) return;
        start.dragging = true;
        onStart(event);
      }
      onMove(dx, dy, event);
    },
    onPointerUp: (event: PointerEvent<HTMLElement>) => {
      const start = from.current;
      if (start?.id !== event.pointerId) return;
      from.current = null;
      if (start.dragging) onEnd?.(event);
    },
    onPointerCancel: (event: PointerEvent<HTMLElement>) => {
      if (from.current?.id !== event.pointerId) return;
      from.current = null;
      onCancel?.();
    },
  };
}
