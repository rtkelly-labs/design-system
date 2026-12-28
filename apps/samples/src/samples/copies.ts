/**
 * Calls back with the text of every copy made by hand on this page. Nothing
 * for a copy that takes in any of an element marked `data-private`, such as a
 * secret key. A button that writes to the clipboard itself makes no event, and
 * says so with `copied` in `useDesktop.ts`. Returns what stops it.
 */
export function listenForCopies(page: Document, onCopy: (text: string) => void): () => void {
  const onCopyEvent = ({ target }: ClipboardEvent) => {
    const text = selected(page, target);
    if (text.trim()) onCopy(text);
  };
  page.addEventListener('copy', onCopyEvent);
  return () => page.removeEventListener('copy', onCopyEvent);
}

function selected(page: Document, target: EventTarget | null): string {
  if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) {
    return target.closest('[data-private]') ? '' : target.value.slice(target.selectionStart ?? 0, target.selectionEnd ?? 0);
  }
  const selection = page.getSelection();
  if (!selection || [...page.querySelectorAll('[data-private]')].some((one) => selection.containsNode(one, true))) return '';
  return selection.toString();
}
