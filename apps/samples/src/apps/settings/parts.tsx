'use client';

import { useEffect, useId, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Button, ButtonGroup, Switch, useOptionalToast } from '@umbound/design-system';
import { useWords } from '../../languages/useWords';
import { settingsWords } from './words';

/**
 * Pieces the settings examples share. None of these exist in the package; each
 * is recorded as a gap in the evaluation findings (SAVE-BAR, COPY, SETTING-ROW).
 */

/**
 * One group of settings: its name and its reason on the left, its controls on
 * the right, and a rule before the next. The controls are named by the title,
 * so `children` is given its id.
 */
export function SettingGroup({
  title,
  lede,
  children,
}: {
  title: string;
  lede: string;
  children: (titleId: string) => ReactNode;
}) {
  const id = useId();
  return (
    <section
      aria-labelledby={id}
      className="grid grid-cols-[minmax(0,1fr)] gap-x-12 gap-y-6 border-b strong:border-b-2 border-edge-default strong:border-edge-strong py-10 last-of-type:border-b-0 lg:grid-cols-[18rem_minmax(0,1fr)]"
    >
      <div>
        <h2 id={id} className="m-0 font-display text-2xl font-bold text-content-primary">{title}</h2>
        <p className="m-0 mt-1 font-sans text-sm leading-relaxed text-content-secondary">{lede}</p>
      </div>
      {children(id)}
    </section>
  );
}

/** A switch on its own row, with the helper line beneath it. */
export function SettingRow({
  id,
  label,
  helperText,
  checked,
  onCheckedChange,
  disabled,
}: {
  id: string;
  label: string;
  helperText: string;
  checked: boolean;
  onCheckedChange: (next: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <div className="border-b border-edge-subtle py-3 first:pt-0 last:border-b-0">
      <Switch
        id={id}
        label={label}
        helperText={helperText}
        checked={checked}
        onCheckedChange={onCheckedChange}
        disabled={disabled}
      />
    </div>
  );
}

/**
 * Pinned to the bottom of the viewport while a form differs from what was
 * saved. A status region, so "3 unsaved changes" is announced when it appears.
 */
export function SaveBar({
  dirtyCount,
  onDiscard,
  saving,
}: {
  dirtyCount: number;
  onDiscard: () => void;
  saving?: boolean;
}) {
  const words = useWords(settingsWords);
  return (
    <div
      className="sticky bottom-0 z-10 mt-8 flex flex-wrap items-center gap-3 border-t strong:border-t-2 border-edge-default strong:border-edge-strong bg-surface-raised px-4 py-3 strong:shadow-hard-sm"
      data-dirty={dirtyCount > 0}
    >
      <p role="status" className="m-0 me-auto type-data text-content-secondary">
        {dirtyCount > 0 ? words.unsaved(dirtyCount) : words.allSaved}
      </p>
      <ButtonGroup aria-label={words.save}>
        <Button type="button" size="sm" onClick={onDiscard} disabled={dirtyCount === 0 || saving}>
          {words.discard}
        </Button>
        <Button type="submit" variant="primary" size="sm" disabled={dirtyCount === 0 || saving}>
          {saving ? words.saving : words.save}
        </Button>
      </ButtonGroup>
    </div>
  );
}

/**
 * Copies `value`, then says so in a status region. The clipboard is reached
 * from the click handler only, which is the one place the browser permits it.
 * A `secret` value is not kept in the desktop's clipboard.
 */
export function CopyButton({ value, label, secret = false }: { value: string; label: string; secret?: boolean }) {
  const words = useWords(settingsWords);
  const [copied, setCopied] = useState(false);
  const toast = useOptionalToast();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (timer.current !== null) clearTimeout(timer.current);
  }, []);
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      toast?.show({ intent: 'success', title: words.copiedToast, timeout: 2500 });
      if (timer.current !== null) clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(false), 1800);
    } catch {
      toast?.show({ intent: 'warning', title: words.copyBlocked, description: words.copyBlockedHelp });
    }
  }
  return (
    <Button type="button" size="xs" data-private={secret || undefined} onClick={copy} aria-label={label}>
      {copied ? words.copied : words.copy}
    </Button>
  );
}
