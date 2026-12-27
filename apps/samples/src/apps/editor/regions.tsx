'use client';

import { useRef } from 'react';
import { Separator, useGroupRef } from 'react-resizable-panels';
import type { Layout } from 'react-resizable-panels';
import { cn } from '@rtkelly-labs/design-system';

const EDGE = 'relative z-raised shrink-0 touch-none bg-edge-subtle outline-none! after:absolute before:absolute before:bg-accent-primary before:opacity-0 '
  + 'data-[separator=hover]:before:opacity-100 data-[separator=active]:before:opacity-100 focus-visible:before:opacity-100 print:hidden';

/** An edge to drag. It takes no room: it is the rule between two regions, and thickens under a pointer, with focus, or while it is dragged. */
export function Edge({ label, upright = false }: { label: string; upright?: boolean }) {
  return (
    <Separator
      aria-label={label}
      className={cn(EDGE, upright
        ? 'w-px after:inset-y-0 after:-inset-x-1 before:inset-y-0 before:-left-px before:w-0.75 max-lg:hidden'
        : 'h-px after:inset-x-0 after:-inset-y-1 pointer-coarse:after:-inset-y-3 before:inset-x-0 before:-top-px before:h-0.75')}
    />
  );
}

/** `react-resizable-panels` for a group with one region that can be dragged shut: that puts it away, at the size it had before. */
export function useShut(region: string, onShut: () => void) {
  const groupRef = useGroupRef();
  const last = useRef<Layout | null>(null);
  // Called on release, not while dragging.
  const onLayoutChanged = (layout: Layout) => {
    if (layout[region] !== 0) {
      if (region in layout) last.current = layout;
      return;
    }
    if (last.current) groupRef.current?.setLayout(last.current);
    onShut();
  };
  return { groupRef, onLayoutChanged };
}
