import { PREVIEW_KEYDOWN } from 'storybook/internal/core-events';
import { addons } from 'storybook/preview-api';
import { SAMPLES } from '../src/samples/registry';
import { storyId } from '../src/stories/names';

/**
 * Leaves the desktop its keys. Storybook hears every key pressed in a story, and has its own use for Alt with an
 * arrow, D, F or T: the desktop would go to the next window and Storybook to the next story.
 */
const channel = addons.getChannel();
const desktop = storyId(SAMPLES.find(({ slug }) => slug === 'desktop')!);
const isShown = () => new URLSearchParams(location.search).get('id') === desktop;
const emit = channel.emit.bind(channel);

channel.emit = (name: string, ...said: unknown[]) => {
  const [first] = said as [{ event?: { altKey?: boolean } } | undefined];
  if (!(name === PREVIEW_KEYDOWN && first?.event?.altKey && isShown())) emit(name, ...said);
};

/**
 * The keys pressed in Storybook's sidebar or toolbar, which has focus after a story is picked there. The desktop is
 * asked first, and Storybook gets those it has no use for. On its window, since Storybook listens on its document.
 */
function askFirst(event: KeyboardEvent) {
  // A composed Storybook keeps this page, with no size, while it shows another's story.
  if (!event.altKey || !isShown() || innerWidth === 0) return;
  const { key, code, altKey, ctrlKey, metaKey, shiftKey, repeat } = event;
  const taken = !document.body.dispatchEvent(new KeyboardEvent('keydown', { key, code, altKey, ctrlKey, metaKey, shiftKey, repeat, bubbles: true, cancelable: true }));
  if (!taken) return;
  event.preventDefault();
  event.stopImmediatePropagation();
}

// `null` when that Storybook is on another site, as in development, whose keys cannot be heard.
if (parent !== window && window.frameElement) {
  const left = new AbortController();
  parent.addEventListener('keydown', askFirst, { capture: true, signal: left.signal });
  window.addEventListener('pagehide', () => left.abort());
}
