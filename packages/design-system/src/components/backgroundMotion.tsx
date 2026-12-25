'use client';

import { useEffect, useRef } from 'react';

import { openShow, type Playing } from '../lib/backgrounds/connectStage';
import type { Show } from '../lib/backgrounds/stage';
import { THEME_ATTRIBUTE } from './themeInitScript';

interface MotionProps {
  show: Omit<Show, 'roles'> & { ceiling: number };
  paused: boolean;
}

const CONTROLS = [
  'a, button, input, select, textarea, label, summary, video, audio, [contenteditable]',
  ...['button', 'link', 'checkbox', 'radio', 'switch', 'slider', 'scrollbar', 'spinbutton', 'separator', 'tab', 'option'],
  ...['menuitem', 'menuitemcheckbox', 'menuitemradio', 'combobox', 'listbox', 'textbox', 'searchbox', 'treeitem', 'gridcell'],
]
  .map((each, i) => (i ? `[role="${each}"]` : each))
  .join();

/** Whether a press lands on open ground. One on a control uses it, and one on words selects them. */
function onGround(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return true;
  if (target.closest(CONTROLS)) return false;
  return ![...target.childNodes].some((node) => node.nodeType === Node.TEXT_NODE && node.nodeValue?.trim());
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
    /** A background the stage cannot play, which is left as its still. */
    let refused = '';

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
      const playing = await openShow(surface, show, (news) => {
        if (mine !== turn) return;
        if (news === 'drawn') {
          root.dataset.live = '';
          return;
        }
        refused = currentShow().name;
        stop();
      });
      if (mine !== turn) {
        playing.close();
        return;
      }
      opening = false;
      sentShow = JSON.stringify(show);
      sentPlaying = true;
      bridge.playing = playing;
      // Before the size, which is what it waits for to draw: a paused one must not take a step first.
      sync();
      sendSize();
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
        if (onScreen && !opening && currentShow().name !== refused) void start();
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

  const stirs = show.fluid !== null;
  useEffect(() => {
    if (!stirs) return undefined;
    let held = false;
    let inside = false;
    /** Paused, or stopped for a reader who asked for less motion, there is nothing to take hold of. */
    const stirring = (): boolean => live.current.playing !== null && !latest.current.paused;
    /** The window is listened to because what the reader points at is the content on top, which may be anywhere in the page. */
    const point = (event: PointerEvent): void => {
      const box = host.current?.getBoundingClientRect();
      if (!box?.width || !box.height) return;
      const x = (event.clientX - box.left) / box.width;
      const y = (event.clientY - box.top) / box.height;
      const now = x >= 0 && y >= 0 && x <= 1 && y <= 1;
      if (now || inside) live.current.playing?.point(now ? { x, y } : null, held);
      inside = now;
    };
    const press = (event: PointerEvent): void => {
      held = event.button === 0 && stirring() && onGround(event.target);
      point(event);
    };
    /** A drag from open ground would select every word it passes. */
    const select = (event: Event): void => {
      if (held && inside && stirring()) event.preventDefault();
    };
    const release = (event: PointerEvent): void => {
      held = false;
      point(event);
    };
    const leave = (): void => {
      held = false;
      if (inside) live.current.playing?.point(null, false);
      inside = false;
    };
    const { documentElement } = document;
    window.addEventListener('pointermove', point, { passive: true });
    window.addEventListener('pointerdown', press, { passive: true });
    window.addEventListener('pointerup', release, { passive: true });
    window.addEventListener('pointercancel', leave);
    document.addEventListener('selectstart', select);
    documentElement.addEventListener('pointerleave', leave);
    return () => {
      window.removeEventListener('pointermove', point);
      window.removeEventListener('pointerdown', press);
      window.removeEventListener('pointerup', release);
      window.removeEventListener('pointercancel', leave);
      document.removeEventListener('selectstart', select);
      documentElement.removeEventListener('pointerleave', leave);
    };
  }, [stirs]);

  return <div ref={host} className="absolute inset-0" />;
}
