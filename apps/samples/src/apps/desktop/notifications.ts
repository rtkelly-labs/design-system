/** What the apps have said, newest first: plain data, so the rules can be tested without a browser. */

import type { Intent } from '../../samples/bridge';

export interface Notification {
  key: number;
  /** The app it came from, which it opens. */
  app: string;
  /** What in that app it is about, which it opens there. */
  item?: string;
  title: string;
  detail?: string;
  intent: Intent;
  /** When, on the samples' fixed clock. */
  at: string;
  unread: boolean;
}

export type NotificationAction =
  | { type: 'add'; app: string; title: string; detail?: string; intent: Intent; at: string }
  | { type: 'read' | 'clear' }
  | { type: 'dismiss'; key: number };

/** More than this and nobody is reading them. */
const KEPT = 30;

export function reduceNotifications(list: readonly Notification[], action: NotificationAction): readonly Notification[] {
  switch (action.type) {
    case 'add': {
      const { app, title, detail, intent, at } = action;
      const key = Math.max(0, ...list.map((one) => one.key)) + 1;
      return [{ key, app, title, detail, intent, at, unread: true }, ...list].slice(0, KEPT);
    }
    case 'read':
      return list.map((one) => ({ ...one, unread: false }));
    case 'dismiss':
      return list.filter((one) => one.key !== action.key);
    case 'clear':
      return [];
  }
}
