import { Calendar, Code2, FileText, GitPullRequest, Inbox, Kanban, LineChart, Newspaper, Settings } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

export interface DesktopApp {
  /** The sample it opens, by its slug in `src/samples/registry.ts`. */
  id: string;
  name: string;
  Icon: LucideIcon;
}

export const APPS: readonly DesktopApp[] = [
  { id: 'inbox', name: 'Inbox', Icon: Inbox },
  { id: 'kanban', name: 'Board', Icon: Kanban },
  { id: 'calendar', name: 'Calendar', Icon: Calendar },
  { id: 'editor', name: 'Editor', Icon: Code2 },
  { id: 'observability', name: 'Console', Icon: LineChart },
  { id: 'pull-request', name: 'Review', Icon: GitPullRequest },
  { id: 'review-report', name: 'Report', Icon: FileText },
  { id: 'blog-post', name: 'Writing', Icon: Newspaper },
  { id: 'settings', name: 'Settings', Icon: Settings },
];

export const APP_IDS = APPS.map((app) => app.id);

/** Open when the address does not say, from back to front. */
export const FIRST_OPEN = ['observability', 'inbox', 'editor'];
