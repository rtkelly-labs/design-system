/** What the apps have said, newest first: plain data, so the rules can be tested without a browser. */

export type Intent = 'info' | 'success' | 'warning' | 'danger';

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

const INTENTS: readonly string[] = ['info', 'success', 'warning', 'danger'] satisfies Intent[];

export interface Said {
  title: string;
  detail?: string;
  intent: Intent;
}

/**
 * Calls back with every toast a page shows from now on.
 *
 * It reads them off the page, so an app says nothing it would not say on its
 * own and does not know it is in a window. Returns what stops it.
 */
export function listenForToasts(page: Document, onToast: (said: Said) => void): () => void {
  const text = (toast: Element, slot: string) => toast.querySelector(`[data-slot="${slot}"]`)?.textContent ?? '';
  const observer = new MutationObserver((changes) => {
    for (const node of changes.flatMap((change) => [...change.addedNodes])) {
      if (node.nodeType !== Node.ELEMENT_NODE) continue;
      const added = node as Element;
      const toasts = added.matches('[data-slot="toast"]') ? [added] : added.querySelectorAll('[data-slot="toast"]');
      for (const toast of toasts) {
        const intent = toast.getAttribute('data-intent') ?? '';
        onToast({
          title: text(toast, 'toast-title'),
          detail: text(toast, 'toast-description') || undefined,
          intent: INTENTS.includes(intent) ? (intent as Intent) : 'info',
        });
      }
    }
  });
  observer.observe(page.body, { childList: true, subtree: true });
  return () => observer.disconnect();
}
