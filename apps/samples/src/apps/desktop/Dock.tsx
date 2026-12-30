import { AppsIcon, ContextMenu, cn } from '@rtkelly-labs/design-system';
import { APPS } from './data';
import { WindowItems } from './WindowItems';
import type { WindowItemsProps } from './WindowItems';
import type { DesktopWindow } from './windows';

export const dockId = (id: string) => `dock-${id}`;

export interface DockProps extends Omit<WindowItemsProps, 'window'> {
  windows: readonly DesktopWindow[];
  front?: DesktopWindow;
  /** The workspace an app's window is in, counted from 1, when it is not this one. */
  elsewhere: (id: string) => number | undefined;
  /** Windows reach the bottom edge, so the dock goes under it until it is pointed at or tabbed to. */
  covered: boolean;
  onPick: (id: string) => void;
  /** Opens the index, on a page that has one. */
  onAll?: () => void;
}

const ENTRY =
  'relative flex h-16 w-16 cursor-pointer flex-col items-center justify-center gap-1 border-0 bg-transparent px-1 type-note text-content-primary '
  + '[--ds-focus-offset:-4px] xl:w-20';

/**
 * Every app, in the middle of the bottom edge: `IndexShell`'s dock, for windows
 * in place of pages. An app with a window has a bar under it, and the one in
 * front is filled. Below `md` the desktop's own icons stand in for it.
 */
export function Dock({ windows, front, elsewhere, covered, onPick, onAll, ...items }: DockProps) {
  return (
    <nav
      aria-label="Dock"
      data-covered={covered || undefined}
      className="group/dock pointer-events-none absolute inset-x-0 bottom-0 z-top flex justify-center max-md:hidden"
    >
      <span
        aria-hidden="true"
        className={cn(
          'pointer-events-auto absolute bottom-0 hidden h-4 w-28 items-center justify-center border border-b-0 border-edge-strong bg-surface-raised',
          'group-focus-within/dock:invisible group-hover/dock:invisible group-data-covered/dock:[@media(hover:hover)]:flex',
        )}
      >
        <span className="h-px w-10 bg-content-secondary" />
      </span>
      <div
        className={cn(
          'pointer-events-auto pb-3 transition-transform duration-(--ds-duration-quick) ease-brutalist motion-reduce:transition-none',
          covered && '[@media(hover:hover)]:not-group-hover/dock:not-group-focus-within/dock:pointer-events-none '
            + '[@media(hover:hover)]:not-group-hover/dock:not-group-focus-within/dock:translate-y-full '
            + '[@media(hover:hover)]:not-group-hover/dock:not-group-focus-within/dock:delay-200',
        )}
      >
        <ul className="m-0 flex list-none border-2 border-edge-strong bg-surface-raised p-0 shadow-hard-sm">
          {APPS.map(({ id, name, Icon }) => {
            const window = windows.find((w) => w.id === id);
            const active = window !== undefined && window === front;
            const other = elsewhere(id);
            const state = active ? ', in front' : other ? `, open in workspace ${other}` : window ? ', open' : '';
            const button = (
              <button type="button" id={dockId(id)} aria-label={name + state} onClick={() => onPick(id)} className={cn(ENTRY, active ? 'bg-accent-primary text-content-inverse' : 'hover:bg-surface-sunken')}>
                <Icon size="md" />
                <span className="max-w-full truncate">{name}</span>
                {window && !active && <span aria-hidden="true" className="absolute inset-x-4 bottom-0 h-1 bg-accent-primary" />}
                {other && <span aria-hidden="true" className="absolute top-1 right-2 type-label text-content-secondary">{other}</span>}
              </button>
            );
            return (
              <li key={id}>
                {window ? <ContextMenu label={`${name} window`} trigger={button}><WindowItems window={window} {...items} /></ContextMenu> : button}
              </li>
            );
          })}
          {onAll && (
            <li className="border-l border-edge-default">
              <button type="button" aria-label="Start" onClick={onAll} className={cn(ENTRY, 'hover:bg-surface-sunken')}>
                <AppsIcon size="md" />
                <span aria-hidden="true">All</span>
              </button>
            </li>
          )}
        </ul>
      </div>
    </nav>
  );
}
