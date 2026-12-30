import { CalendarIcon, CodeIcon, DashboardIcon, EditIcon, FileIcon, GitBranchIcon, InboxIcon, LineChartIcon, SettingsIcon } from '@rtkelly-labs/design-system';
import type { Icon as IconType } from '@rtkelly-labs/design-system';

export interface DesktopApp {
  /** The sample it opens, by its slug in `src/samples/registry.ts`. */
  id: string;
  name: string;
  Icon: IconType;
}

export const APPS: readonly DesktopApp[] = [
  { id: 'inbox', name: 'Inbox', Icon: InboxIcon },
  { id: 'kanban', name: 'Board', Icon: DashboardIcon },
  { id: 'calendar', name: 'Calendar', Icon: CalendarIcon },
  { id: 'editor', name: 'Editor', Icon: CodeIcon },
  { id: 'observability', name: 'Console', Icon: LineChartIcon },
  { id: 'pull-request', name: 'Review', Icon: GitBranchIcon },
  { id: 'review-report', name: 'Report', Icon: FileIcon },
  { id: 'blog-post', name: 'Writing', Icon: EditIcon },
  { id: 'settings', name: 'Settings', Icon: SettingsIcon },
];

export const APP_IDS = APPS.map((app) => app.id);

/** Open when the address does not say, from back to front. */
export const FIRST_OPEN = ['observability', 'inbox', 'editor'];
