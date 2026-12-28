'use client';

import { useState } from 'react';
import { Bell, X } from 'lucide-react';
import { Badge, Button, Drawer, EmptyState, LEVELS, SegmentedControl, cn, useTheme } from '@rtkelly-labs/design-system';
import type { ThemeLevel } from '@rtkelly-labs/design-system';
import { useWeight } from '../../samples/useWeight';
import { APPS, CLOCK } from './data';
import { WALLPAPERS } from './Wallpaper';
import type { WallpaperName } from './Wallpaper';
import type { Notification, NotificationAction } from './notifications';

const EDGE = {
  info: 'border-l-intent-info',
  success: 'border-l-intent-success',
  warning: 'border-l-intent-warning',
  danger: 'border-l-intent-danger',
};

export interface ActionCentreProps {
  wallpaper: WallpaperName;
  onWallpaper: (name: WallpaperName) => void;
  notifications: readonly Notification[];
  onAction: (action: NotificationAction) => void;
  onOpenApp: (id: string, item?: string) => void;
}

/**
 * The clock, and behind it what the apps have said and how the desktop looks.
 *
 * A toast is gone in seconds and is drawn in its app's window, which may be
 * covered. Here it is kept, and leads back to the app.
 */
export function ActionCentre({ wallpaper, onWallpaper, notifications, onAction, onOpenApp }: ActionCentreProps) {
  const [open, setOpen] = useState(false);
  const theme = useTheme();
  const [weight, setWeight] = useWeight();
  const unread = notifications.filter((one) => one.unread).length;
  const change = (next: boolean) => {
    setOpen(next);
    // Read once they have been seen, so the marks stay while they are looked at.
    if (!next) onAction({ type: 'read' });
  };
  return (
    <>
      <Button size="sm" variant="quiet" aria-label={`Notifications, ${unread} unread. ${CLOCK}`} onClick={() => change(true)}>
        <Bell aria-hidden="true" className="size-4" />
        {unread > 0 && <span className="text-accent-primary">{unread}</span>}
        {/* A phone has a clock of its own, and the open windows need the room. */}
        <span className="tabular-nums max-md:hidden">{CLOCK}</span>
      </Button>
      <Drawer
        open={open}
        onOpenChange={change}
        title="Notifications"
        footer={(
          <div className="flex flex-col gap-3">
            <SegmentedControl
              label="Theme"
              value={theme.level}
              choices={theme.levels.map((value) => ({ value, label: LEVELS[value].label }))}
              onValueChange={(next) => theme.setLevel(next as ThemeLevel)}
            />
            <SegmentedControl
              label="Weight"
              value={weight}
              choices={[{ value: 'strong', label: 'Strong' }, { value: 'quiet', label: 'Quiet' }]}
              onValueChange={setWeight}
            />
            <SegmentedControl label="Wallpaper" value={wallpaper} choices={WALLPAPERS} onValueChange={(next) => onWallpaper(next as WallpaperName)} />
          </div>
        )}
      >
        {notifications.length === 0 ? <EmptyState title="Nothing new" description="What the apps say is kept here." /> : (
          <div className="flex flex-col gap-3">
            <ul className="m-0 flex list-none flex-col gap-2 p-0">
              {notifications.map(({ key, app, item, title, detail, intent, at, unread: isNew }) => {
                const { name, Icon } = APPS.find((one) => one.id === app)!;
                return (
                  <li key={key} className={cn('flex items-start border-2 border-l-8 border-edge-default bg-surface-raised', EDGE[intent])}>
                    <button
                      type="button"
                      onClick={() => {
                        change(false);
                        onOpenApp(app, item);
                      }}
                      className="min-w-0 flex-1 cursor-pointer border-0 bg-transparent p-3 text-left text-content-primary hover:bg-surface-sunken"
                    >
                      <span className="flex items-center gap-2 text-sm text-content-secondary">
                        <Icon aria-hidden="true" className="size-4 shrink-0" />
                        {name}
                        <span className="tabular-nums">{at}</span>
                        {isNew && <Badge accent="primary">New</Badge>}
                      </span>
                      <span className="mt-1 block font-bold">{title}</span>
                      {detail && <span className="block text-sm text-content-secondary">{detail}</span>}
                    </button>
                    <Button size="icon-xs" variant="quiet" aria-label={`Dismiss ${title}`} className="m-2" onClick={() => onAction({ type: 'dismiss', key })}>
                      <X aria-hidden="true" className="size-4" />
                    </Button>
                  </li>
                );
              })}
            </ul>
            <Button size="sm" variant="quiet" className="self-end" onClick={() => onAction({ type: 'clear' })}>Clear all</Button>
          </div>
        )}
      </Drawer>
    </>
  );
}
