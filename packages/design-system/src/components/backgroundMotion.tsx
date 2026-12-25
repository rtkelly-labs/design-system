'use client';

import { useEffect, useRef } from 'react';

import { openShow, type Playing } from '../lib/backgrounds/connectStage';
import type { Show } from '../lib/backgrounds/stage';
import { THEME_ATTRIBUTE } from './themeInitScript';

interface MotionProps {
  show: Omit<Show, 'roles'> & { ceiling: number };
  paused: boolean;
}

/** The Roles as this element resolves them now. The parent puts each on a property that paints nothing here. */
function resolveRoles(host: Element, ceiling: number): Show['roles'] {
  const style = getComputedStyle(host);
  return { from: style.color, to: style.textDecorationColor, ground: style.outlineColor, ceiling };
}

/** Lays a playing canvas over a `GeneratedBackground`'s still, and hides the still once there is a picture on it. */
export function GeneratedBackgroundMotion({ show, paused }: MotionProps) {
  const host = useRef<HTMLDivElement>(null);
  const showKey = JSON.stringify(show);
  // Read by the effect that opens the show, which must not re-run when they change.
  const latest = useRef({ showKey, paused });
  const live = useRef<{ playing: Playing | null; sync: () => void }>({ playing: null, sync: () => {} });

  // After every render, because the parent's colours can change without anything here changing. It sends only differences.
  useEffect(() => {
    latest.current = { showKey, paused };
    live.current.sync();
  });

  useEffect(() => {
    const box = host.current;
    const bridge = live.current;
    const root = box?.parentElement;
    if (!box || !root || typeof ResizeObserver === 'undefined' || typeof IntersectionObserver === 'undefined') {
      return undefined;
    }
    const still = window.matchMedia('(prefers-reduced-motion: reduce)');
    let onScreen = false;
    /** Bumped on every stop, so a show that finishes opening after one is closed again. */
    let turn = 0;
    let canvas: HTMLCanvasElement | null = null;
    let sentShow = '';
    let sentPlaying = true;
    let opening = false;

    const currentShow = (): Show => {
      const { ceiling, ...rest } = JSON.parse(latest.current.showKey) as MotionProps['show'];
      return { ...rest, roles: resolveRoles(root, ceiling) };
    };

    const sendSize = (): void => {
      const ratio = window.devicePixelRatio || 1;
      bridge.playing?.size(box.clientWidth * ratio, box.clientHeight * ratio);
    };

    const stop = (): void => {
      turn++;
      opening = false;
      bridge.playing?.close();
      bridge.playing = null;
      canvas?.remove();
      canvas = null;
      delete root.dataset.live;
    };

    const start = async (): Promise<void> => {
      opening = true;
      const mine = ++turn;
      const surface = document.createElement('canvas');
      surface.className = 'absolute inset-0 size-full';
      box.append(surface);
      canvas = surface;
      const show = currentShow();
      const playing = await openShow(surface, show, () => {
        if (mine === turn) root.dataset.live = '';
      });
      if (mine !== turn) {
        playing.close();
        return;
      }
      opening = false;
      sentShow = JSON.stringify(show);
      sentPlaying = true;
      bridge.playing = playing;
      sendSize();
      sync();
    };

    /** Brings the stage up to date with everything that can change while it plays. */
    const sync = (): void => {
      if (still.matches) {
        stop();
        return;
      }
      const { playing } = bridge;
      if (!playing) {
        // Nothing is opened until it is first seen.
        if (onScreen && !opening) void start();
        return;
      }
      const show = currentShow();
      const key = JSON.stringify(show);
      if (key !== sentShow) {
        sentShow = key;
        playing.show(show);
      }
      const shouldPlay = onScreen && !latest.current.paused;
      if (shouldPlay !== sentPlaying) {
        sentPlaying = shouldPlay;
        playing.play(shouldPlay);
      }
    };

    bridge.sync = sync;
    const seen = new IntersectionObserver((entries) => {
      onScreen = entries[entries.length - 1]?.isIntersecting ?? false;
      sync();
    });
    const resized = new ResizeObserver(sendSize);
    // The Level is an attribute on some ancestor, and which one can change.
    const themed = new MutationObserver(sync);
    seen.observe(root);
    resized.observe(box);
    themed.observe(document.documentElement, { attributes: true, subtree: true, attributeFilter: [THEME_ATTRIBUTE] });
    still.addEventListener('change', sync);
    return () => {
      seen.disconnect();
      resized.disconnect();
      themed.disconnect();
      still.removeEventListener('change', sync);
      stop();
      bridge.sync = () => {};
    };
  }, []);

  return <div ref={host} className="absolute inset-0" />;
}
