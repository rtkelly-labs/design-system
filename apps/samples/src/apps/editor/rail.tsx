'use client';

import { CircleAlert, Files, GitCompare, SquareTerminal } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { cn } from '@rtkelly-labs/design-system';
import type { PanelView } from './panel';
import type { Side } from './sidebar';

const RAIL = 'relative flex size-14 cursor-pointer items-center justify-center border-0 bg-transparent p-0 font-sans text-xs text-content-muted '
  + 'hover:text-content-primary focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent-primary '
  + 'aria-expanded:text-content-primary sm:aria-expanded:shadow-[inset_2px_0_0_var(--color-accent-primary)] '
  + 'max-sm:h-full max-sm:w-auto max-sm:flex-1 max-sm:flex-col max-sm:gap-1 max-sm:aria-expanded:shadow-[inset_0_2px_0_var(--color-accent-primary)]';

function RailButton({ label, icon: Icon, open, count = 0, onClick, className }: {
  label: string;
  icon: LucideIcon;
  open: boolean;
  count?: number;
  onClick: () => void;
  className?: string;
}) {
  return (
    <button type="button" title={label} aria-expanded={open} onClick={onClick} className={cn(RAIL, className)}>
      <span className="relative">
        <Icon aria-hidden="true" className="size-6 max-sm:size-5" strokeWidth={1.75} />
        {count > 0 && (
          <span aria-hidden="true" className="absolute -right-2.5 -bottom-2 min-w-4 bg-accent-primary px-1 text-center text-xs leading-4 font-semibold text-content-inverse tabular-nums">{count}</span>
        )}
      </span>
      <span className="sm:sr-only">{label}</span>
      {count > 0 && <span className="sr-only">, {count}</span>}
    </button>
  );
}

export interface RailProps {
  side: Side | null;
  onSide: (side: Side) => void;
  panel: PanelView | null;
  onPanel: (panel: PanelView) => void;
  /** How many files have changed. */
  changed: number;
  /** How many problems there are. */
  problems: number;
}

/** What opens the side bar and the panel. On a phone it is along the bottom. */
export function Rail({ side, onSide, panel, onPanel, changed, problems }: RailProps) {
  return (
    <nav aria-label="Editor" className="flex shrink-0 border-edge-subtle bg-surface-sunken max-sm:order-last max-sm:h-14 max-sm:border-t sm:w-14 sm:flex-col sm:border-r print:hidden">
      <RailButton label="Files" icon={Files} open={side === 'files'} onClick={() => onSide('files')} />
      <RailButton label="Changes" icon={GitCompare} open={side === 'changes'} count={changed} onClick={() => onSide('changes')} />
      <RailButton label="Problems" icon={CircleAlert} open={panel === 'problems'} count={problems} onClick={() => onPanel('problems')} className="sm:mt-auto" />
      <RailButton label="Terminal" icon={SquareTerminal} open={panel === 'terminal'} onClick={() => onPanel('terminal')} />
    </nav>
  );
}
