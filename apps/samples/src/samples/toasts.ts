import type { Intent, Said } from './bridge';

const INTENTS: readonly string[] = ['info', 'success', 'warning', 'danger'] satisfies Intent[];

/**
 * Calls back with every toast this page shows from now on.
 *
 * It reads them off the page, so a sample says nothing it would not say on its
 * own and does not know it is in a window. Returns what stops it.
 */
export function listenForToasts(page: Document, onToast: (said: Said) => void): () => void {
  const text = (toast: Element, slot: string) => toast.querySelector(`[data-slot="${slot}"]`)?.textContent ?? '';
  const observer = new MutationObserver((changes) => {
    for (const node of changes.flatMap((change) => [...change.addedNodes])) {
      if (!(node instanceof Element)) continue;
      const toasts = node.matches('[data-slot="toast"]') ? [node] : node.querySelectorAll('[data-slot="toast"]');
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
