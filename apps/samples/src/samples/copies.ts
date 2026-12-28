/**
 * Calls back with the text of every copy made on this page, by hand or by a
 * button. Nothing for one made by a button marked `data-private`, or by hand
 * from any of an element that is, such as a secret key. Returns what stops it.
 */
export function listenForCopies(page: Document, onCopy: (text: string) => void): () => void {
  const onCopyEvent = ({ target }: ClipboardEvent) => {
    const text = selected(page, target);
    if (text.trim()) onCopy(text);
  };
  page.addEventListener('copy', onCopyEvent);
  const stop = listenForWrites(page, (text) => text.trim() && onCopy(text));
  return () => {
    page.removeEventListener('copy', onCopyEvent);
    stop();
  };
}

function selected(page: Document, target: EventTarget | null): string {
  if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) {
    return target.closest('[data-private]') ? '' : target.value.slice(target.selectionStart ?? 0, target.selectionEnd ?? 0);
  }
  const selection = page.getSelection();
  if (!selection || [...page.querySelectorAll('[data-private]')].some((one) => selection.containsNode(one, true))) return '';
  return selection.toString();
}

/** A button writes to the clipboard itself, the package's own too, and there is no event for that. So the write is heard. */
function listenForWrites(page: Document, onWrite: (text: string) => void): () => void {
  // Not there on a page that is not served securely.
  const clipboard = page.defaultView?.navigator.clipboard;
  if (!clipboard) return () => {};
  let pressed: EventTarget | null = null;
  // On the way down, so before the button's own handler.
  const onClick = ({ target }: MouseEvent) => {
    pressed = target;
  };
  const write = clipboard.writeText;
  const heard = async (text: string) => {
    const secret = pressed instanceof Element && pressed.closest('[data-private]');
    await write.call(clipboard, text);
    if (!secret) onWrite(text);
  };
  page.addEventListener('click', onClick, true);
  clipboard.writeText = heard;
  return () => {
    page.removeEventListener('click', onClick, true);
    clipboard.writeText = write;
  };
}
