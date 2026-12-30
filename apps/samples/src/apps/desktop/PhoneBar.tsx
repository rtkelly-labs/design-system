import type { ReactNode } from 'react';
import { cn } from '@rtkelly-labs/design-system';
import type { Icon as IconType } from '@rtkelly-labs/design-system';

/** The dock's stand-in on a phone: one bar under the app, for all there is round it. */
export function PhoneBar({ children }: { children: ReactNode }) {
  return (
    <nav aria-label="Desktop" className="flex shrink-0 border-t-2 border-edge-strong bg-surface-raised">
      {children}
    </nav>
  );
}

export interface PhoneBarButtonProps {
  id?: string;
  label: string;
  Icon: IconType;
  /** What is showing now. */
  current?: boolean;
  /** How many there are, or are waiting. */
  count?: number;
  /** What the count is of: "2 unread". */
  counted?: string;
  disabled?: boolean;
  onClick: () => void;
}

/** On its side a phone has little height, so there the name is beside the icon. */
export function PhoneBarButton({ id, label, Icon, current = false, count = 0, counted, disabled, onClick }: PhoneBarButtonProps) {
  return (
    <button
      type="button"
      id={id}
      aria-label={counted ? `${label}, ${counted}` : label}
      aria-pressed={current}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        'relative flex h-14 min-w-0 flex-auto cursor-pointer flex-col items-center justify-center gap-1 border-0 px-1 type-note [--ds-focus-offset:-4px] landscape:h-11 landscape:flex-row landscape:gap-2',
        current ? 'bg-accent-primary text-content-inverse' : 'bg-transparent text-content-primary',
        disabled && 'cursor-default text-content-muted',
      )}
    >
      <span className="flex items-center gap-1">
        <Icon size="md" />
        {count > 0 && <span className={cn('font-bold tabular-nums', !current && 'text-accent-primary')}>{count}</span>}
      </span>
      <span className="max-w-full truncate">{label}</span>
    </button>
  );
}
