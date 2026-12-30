'use client';

import { useCallback, useInsertionEffect, useRef, useState } from 'react';

/**
 * A value that is controlled when the prop is defined, and owned here otherwise.
 *
 * Only `undefined` means "uncontrolled", so `null` can be a real value
 * ("nothing is selected"). The setter reports to `onChange` in both modes, and
 * when controlled it does nothing else: the caller's prop is the answer.
 *
 * `onChange` is read at call time, so the setter keeps one identity for as long
 * as the value is controlled the same way. An effect can depend on it without
 * running again for a caller that passes an inline arrow.
 *
 * `Next` is for a setter narrower than the value: read a `readonly string[]`,
 * hand the caller a `string[]`.
 */
export function useControllableState<Value, Next extends Value = Value>(
  value: Value | undefined,
  initial: Value | (() => Value),
  onChange?: (next: Next) => void,
): [Value, (next: Next) => void] {
  const [owned, setOwned] = useState(initial);
  const latest = useRef(onChange);
  // The earliest effect there is, so a layout effect that calls the setter, above
  // or below this component, already reaches the callback of the same render.
  useInsertionEffect(() => {
    latest.current = onChange;
  });
  const controlled = value !== undefined;
  const set = useCallback(
    (next: Next) => {
      if (!controlled) setOwned(() => next);
      latest.current?.(next);
    },
    [controlled],
  );
  return [controlled ? value : owned, set];
}
