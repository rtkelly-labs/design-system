'use client';

import Link from 'next/link';
import { ThemeMenu } from './ThemeMenu';

/**
 * The one strip of site on a sample page: a way back and the level picker.
 *
 * Hidden under `?embed=1` (the init script sets `data-embed` on `<html>`): in a
 * blind trial both panes would show the same bar, and the title in it is the
 * one thing that must not differ by variant.
 */
export function SampleBar({ title }: { title: string }) {
  return (
    <nav
      aria-label="Sample"
      className="flex flex-wrap items-center justify-between gap-3 border-b strong:border-b-2 border-edge-default strong:border-edge-strong bg-surface-raised px-4 py-2 font-mono text-xs font-bold uppercase tracking-wider [[data-embed]_&]:hidden"
    >
      <div className="flex min-w-0 items-center gap-3">
        <Link href="/" className="text-accent-primary no-underline hover:underline">
          ← Samples
        </Link>
        <span className="truncate text-content-muted">{title}</span>
      </div>
      <ThemeMenu />
    </nav>
  );
}
