'use client';

import { useCallback, useEffect, useState } from 'react';
import { POST_FPS } from './posts';

/**
 * Plays a clip in the page, frame by frame. It asks for whichever frame is due,
 * so a slow machine drops frames and stays in time. `null` is the still.
 */
export function useClip(last: number) {
  const [frame, setFrame] = useState<number | null>(null);
  const [from, setFrom] = useState<number | null>(null);

  useEffect(() => {
    if (from === null) return undefined;
    let request = 0;
    let began: number | undefined;
    const tick = (now: number) => {
      began ??= now;
      const due = from + Math.floor(((now - began) / 1000) * POST_FPS);
      setFrame(Math.min(due, last));
      if (due < last) request = requestAnimationFrame(tick);
      else setFrom(null);
    };
    request = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(request);
  }, [from, last]);

  /** Stops, and shows a frame, or the still for `null`. */
  const show = useCallback((next: number | null) => {
    setFrom(null);
    setFrame(next);
  }, []);
  const play = useCallback((start = 0) => {
    setFrame(start);
    setFrom(start);
  }, []);
  return { frame, playing: from !== null, play, show };
}
