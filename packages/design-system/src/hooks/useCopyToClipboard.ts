'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

export interface UseCopyToClipboardResult {
  /** True for `resetAfter` ms following a successful copy. */
  copied: boolean;
  /** True if the last attempt threw — permissions, insecure context, no API. */
  failed: boolean;
  copy: (value: string) => Promise<boolean>;
}

/**
 * Clipboard write with transient "copied" feedback.
 *
 * Falls back to a hidden `<textarea>` + `document.execCommand('copy')` when the
 * async Clipboard API is unavailable. That matters more than it looks: the API
 * requires a secure context, so a docs site opened over plain `http://` on a
 * LAN address — exactly how you'd preview a static build — has no
 * `navigator.clipboard` at all, and the copy-link affordance would silently do
 * nothing.
 */
export function useCopyToClipboard(resetAfter = 2000): UseCopyToClipboardResult {
  const [copied, setCopied] = useState(false);
  const [failed, setFailed] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  /** The latest press. Unmounting counts as one, so a clipboard that answers late is ignored. */
  const attempt = useRef(0);

  useEffect(() => {
    return () => {
      attempt.current += 1;
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  const copy = useCallback(
    async (value: string): Promise<boolean> => {
      const mine = ++attempt.current;

      // Back to nothing first: a status that says the same thing twice is only
      // announced once, so a second press would be silent.
      if (timer.current) clearTimeout(timer.current);
      setCopied(false);
      setFailed(false);

      const ok = await writeToClipboard(value);
      if (mine !== attempt.current) return ok;

      setCopied(ok);
      setFailed(!ok);

      timer.current = setTimeout(() => {
        setCopied(false);
        setFailed(false);
      }, resetAfter);

      return ok;
    },
    [resetAfter],
  );

  return { copied, failed, copy };
}

async function writeToClipboard(value: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(value);
      return true;
    } catch {
      // Fall through to the execCommand path.
    }
  }

  if (typeof document === 'undefined') return false;

  const el = document.createElement('textarea');
  const focused = document.activeElement;
  try {
    el.value = value;
    el.setAttribute('readonly', '');
    el.style.position = 'fixed';
    el.style.top = '-9999px';
    el.style.opacity = '0';
    document.body.appendChild(el);
    el.focus({ preventScroll: true });
    el.select();
    return document.execCommand('copy');
  } catch {
    return false;
  } finally {
    el.remove();
    // It went with the field, so a keyboard user would start again from the top of the page.
    if (focused instanceof HTMLElement) focused.focus({ preventScroll: true });
  }
}
