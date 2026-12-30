/**
 * Calls back with the text of every copy made on this page, by hand or by a
 * button. Nothing for one made by a button marked `data-private`, or by hand
 * from any of an element that is, such as a secret key. `begin` is called as a
 * copy starts, and what it returns once there is one, which a button has to
 * wait for. Returns what stops it.
 */
export function listenForCopies(page: Document, begin: () => (text: string) => void): () => void {
  const onCopyEvent = ({ target }: ClipboardEvent) => {
    const text = selected(page, target);
    if (text.trim()) begin()(text);
  };
  page.addEventListener('copy', onCopyEvent);
  const stop = listenForWrites(page, begin);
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
function listenForWrites(page: Document, begin: () => (text: string) => void): () => void {
  // Not there on a page that is not served securely.
  const clipboard = page.defaultView?.navigator.clipboard;
  if (!clipboard) return () => {};
  let secret = false;
  let stopped = false;
  // On the way down, so before the button's own handler.
  const onClick = ({ target }: MouseEvent) => {
    secret = target instanceof Element && target.closest('[data-private]') !== null;
  };
  const write = clipboard.writeText;
  const heard = async (text: string) => {
    const copied = secret || !text.trim() ? null : begin();
    await write.call(clipboard, text);
    if (!stopped) copied?.(text);
  };
  page.addEventListener('click', onClick, true);
  clipboard.writeText = heard;
  return () => {
    stopped = true;
    page.removeEventListener('click', onClick, true);
    clipboard.writeText = write;
  };
}
