import { SELECT_STORY, SET_CURRENT_STORY, STORY_RENDERED } from 'storybook/internal/core-events';
import { addons } from 'storybook/preview-api';
import { SAMPLES } from '../src/samples/registry';
import { NO_STORY, storyId } from '../src/stories/names';

/**
 * The samples link to each other by address, and here each of them is a story. A link opens the story, with the
 * query and the fragment it had: `/kanban/?item=DS-114` picks out a card, and `/docs-home/#docs` goes to a section.
 */
const channel = addons.getChannel();
/** The link last followed, until its story is drawn. */
let link: URL | undefined;

const shown = () => new URLSearchParams(location.search).get('id');

/** Storybook leaves in the address whatever it finds there, so another story starts from its own link, or from nothing. */
function arrive(id: string) {
  const query = new URLSearchParams(link?.search);
  const was = new URLSearchParams(location.search);
  for (const key of ['viewMode', 'refId', 'globals']) if (was.has(key)) query.set(key, was.get(key)!);
  query.set('id', id);
  history.replaceState(null, '', `${location.pathname}?${query}${link?.hash ?? ''}`);
}

function goToSection() {
  if (link) document.getElementById(link.hash.slice(1))?.scrollIntoView();
  link = undefined;
}

document.addEventListener('click', (event) => {
  const anchor = (event.target as Element).closest<HTMLAnchorElement>('a[href^="/"]');
  if (!anchor) return;
  event.preventDefault();
  const url = new URL(anchor.href);
  const sample = SAMPLES.find(({ slug }) => slug === url.pathname.split('/')[1]);
  if (!sample || NO_STORY.includes(sample.slug)) return;
  link = url;
  if (storyId(sample) === shown()) goToSection();
  else channel.emit(SELECT_STORY, { storyId: storyId(sample) });
});

channel.on(SET_CURRENT_STORY, ({ storyId: id }: { storyId: string }) => {
  if (id !== shown()) arrive(id);
});
channel.on(STORY_RENDERED, goToSection);
