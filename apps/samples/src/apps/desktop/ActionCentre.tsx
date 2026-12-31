'use client';

import { Badge, Button, CloseIcon, Drawer, EmptyState, cn } from '@rtkelly-labs/design-system';
import { APPS } from './data';
import type { Notification, NotificationAction } from './notifications';

const EDGE = {
  info: 'border-l-intent-info',
  success: 'border-l-intent-success',
  warning: 'border-l-intent-warning',
  danger: 'border-l-intent-danger',
};

export interface ActionCentreProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  notifications: readonly Notification[];
  onAction: (action: NotificationAction) => void;
  onOpenApp: (id: string, item?: string) => void;
}

/**
 * What the apps have said.
 *
 * A toast is gone in seconds and is drawn in its app's window, which may be
 * covered. Here it is kept, and leads back to the app.
 */
export function ActionCentre({ open, onOpenChange, notifications, onAction, onOpenApp }: ActionCentreProps) {
  const change = (next: boolean) => {
    onOpenChange(next);
    // Read once they have been seen, so the marks stay while they are looked at.
    if (!next) onAction({ type: 'read' });
  };
  return (
    <Drawer open={open} onOpenChange={change} title="Notifications">
      {notifications.length === 0 ? <EmptyState title="Nothing new" description="What the apps say is kept here." /> : (
        <div className="flex flex-col gap-3">
          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {notifications.map(({ key, app, item, title, detail, intent, at, unread: isNew }) => {
              const { name, Icon } = APPS.find((one) => one.id === app)!;
              return (
                <li key={key} className={cn('flex items-start border border-l-8 strong:border-y-2 strong:border-r-2 border-edge-default bg-surface-raised', EDGE[intent])}>
                  <button
                    type="button"
                    onClick={() => {
                      change(false);
                      onOpenApp(app, item);
                    }}
                    className="min-w-0 flex-1 cursor-pointer border-0 bg-transparent p-3 text-left text-content-primary hover:bg-surface-sunken"
                  >
                    <span className="flex items-center gap-2 text-sm text-content-secondary">
                      <Icon size="sm" />
                      {name}
                      <span className="tabular-nums">{at}</span>
                      {isNew && <Badge accent="primary">New</Badge>}
                    </span>
                    <span className="mt-1 block font-bold">{title}</span>
                    {detail && <span className="block text-sm text-content-secondary">{detail}</span>}
                  </button>
                  <Button size="icon-xs" variant="quiet" aria-label={`Dismiss ${title}`} className="m-2" onClick={() => onAction({ type: 'dismiss', key })}>
                    <CloseIcon size="sm" />
                  </Button>
                </li>
              );
            })}
          </ul>
          <Button size="sm" variant="quiet" className="self-end" onClick={() => onAction({ type: 'clear' })}>Clear all</Button>
        </div>
      )}
    </Drawer>
  );
}
