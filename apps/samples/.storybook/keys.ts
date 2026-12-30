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
const emit = channel.emit.bind(channel);

channel.emit = (name: string, ...said: unknown[]) => {
  const [first] = said as [{ event?: { altKey?: boolean } } | undefined];
  const taken = name === PREVIEW_KEYDOWN && first?.event?.altKey && new URLSearchParams(location.search).get('id') === desktop;
  if (!taken) emit(name, ...said);
};
