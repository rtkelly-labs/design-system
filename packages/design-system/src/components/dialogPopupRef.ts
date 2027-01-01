'use client';

import { useCallback, useRef } from 'react';
import type { Ref } from 'react';

/**
 * The ref plumbing every dialog surface needs, in one place.
 *
 * A module of its own for the reason `dialogSurface.ts` is one: `src/index.ts`
 * re-exports `Modal.tsx` and `Drawer.tsx` wholesale, so a helper living in
 * either would be published — and a hook in the `.d.ts` is API, whatever it
 * was written for. Nothing exports this file, so it stays internal.
 *
 * It was `Modal`'s, verbatim, until `Drawer` needed the same thing. Copying it
 * would have meant two `initialFocus` races to fix the day one of them is
 * found.
 */

/**
 * Module scope on purpose: written inline, the assignment reads to the
 * compiler lint as a component mutating a value it captured during render.
 * It returns the cleanup a callback ref may have returned.
 */
function assignRef<T>(ref: Ref<T> | undefined, node: T | null): void | (() => void) {
  if (typeof ref === 'function') return ref(node);
  if (ref) {
    ref.current = node;
  }
}

/**
 * Keeps a local handle on the popup while still honouring a caller's ref.
 *
 * `initialFocus` needs the popup *element*, and the only ref slot Base UI
 * offers is the one the caller may also have asked for. Merging them here is
 * cheaper than making the caller give theirs up.
 */
export function usePopupRef<T extends HTMLElement = HTMLDivElement>(forwarded: Ref<T> | undefined) {
  const popup = useRef<T | null>(null);

  const attach = useCallback(
    (node: T | null) => {
      popup.current = node;
      const cleanup = assignRef(forwarded, node);
      return () => {
        popup.current = null;
        // As React does: a ref in JavaScript may return anything.
        if (typeof cleanup === 'function') cleanup();
        else assignRef(forwarded, null);
      };
    },
    [forwarded],
  );

  return [popup, attach] as const;
}
