import { CalendarIcon, CodeIcon, DashboardIcon, EditIcon, FileIcon, GitBranchIcon, InboxIcon, LineChartIcon, PipetteIcon, SettingsIcon, SlidersIcon } from '@rtkelly-labs/design-system';
import type { Icon as IconType } from '@rtkelly-labs/design-system';
import { MIN_DAY, NOW_MIN, SEED_EVENTS, TODAY, hhmm } from '../calendar/model';
import { SAMPLES } from '../../samples/registry';
import type { Notification } from './notifications';

export interface DesktopApp {
  /** The sample it opens, by its slug in `src/samples/registry.ts`. */
  id: string;
  name: string;
  Icon: IconType;
  /** Where it is, when it is not a sample of this site. It has to join the desktop: see `src/samples/bridge.ts`. */
  href?: string;
}

/** Where every setting of the reader's is: what a panel of them links to. */
export const DISPLAY: DesktopApp = { id: 'display', name: 'Display', Icon: SlidersIcon };

export const APPS: readonly DesktopApp[] = [
  { id: 'inbox', name: 'Inbox', Icon: InboxIcon },
  { id: 'kanban', name: 'Board', Icon: DashboardIcon },
  { id: 'calendar', name: 'Calendar', Icon: CalendarIcon },
  { id: 'editor', name: 'Editor', Icon: CodeIcon },
  { id: 'observability', name: 'Console', Icon: LineChartIcon },
  { id: 'pull-request', name: 'Review', Icon: GitBranchIcon },
  { id: 'review-report', name: 'Report', Icon: FileIcon },
  { id: 'blog-post', name: 'Writing', Icon: EditIcon },
  { id: 'colours', name: 'Colours', Icon: PipetteIcon },
  { id: 'settings', name: 'Settings', Icon: SettingsIcon },
  DISPLAY,
];

/** The time on the desktop: the calendar's, which stands still so that every render is the same. */
export const CLOCK = hhmm(NOW_MIN - TODAY * MIN_DAY);

/** The next thing in the calendar. */
export const NEXT_EVENT = SEED_EVENTS.filter((event) => !event.allDay && event.s >= NOW_MIN).sort((a, b) => a.s - b.s)[0]!;

/** Said before the desktop was opened. */
export const EARLIER: readonly Notification[] = [
  { key: 3, app: 'calendar', item: NEXT_EVENT.id, title: `${NEXT_EVENT.title} in ${NEXT_EVENT.s - NOW_MIN} minutes`, detail: NEXT_EVENT.where, intent: 'info', at: '10:42', unread: true },
  { key: 2, app: 'observability', title: 'Inventory sync lag > 10m', detail: 'Firing for 14 minutes', intent: 'warning', at: '10:28', unread: true },
  { key: 1, app: 'pull-request', title: 'kestrel asked for changes', detail: 'FieldId and AdjustedToUtc on column attributes', intent: 'info', at: '09:51', unread: false },
];

/** What the window of an app says: what is open in it, for one that is always the same, or its name. */
export const titleOf = ({ id, name }: DesktopApp) => SAMPLES.find(({ slug }) => slug === id)?.heading ?? name;

export const APP_IDS = APPS.map((app) => app.id);

/** The app's whole address. In the browser only, since the site can be served from anywhere. */
export const addressOf = ({ id, href = `/${id}/` }: DesktopApp) => new URL(href, location.origin).href;

/** Open when the address does not say, from back to front. */
export const FIRST_OPEN = ['observability', 'inbox', 'editor'];
