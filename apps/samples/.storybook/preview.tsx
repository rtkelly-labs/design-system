import '@rtkelly-labs/design-system/styles.css';
import { A11yProvider, DEFAULT_LEVEL, LEVELS, THEME_ATTRIBUTE, THEME_LEVELS, ThemeProvider, ToastProvider } from '@rtkelly-labs/design-system';
import type { ThemeLevel } from '@rtkelly-labs/design-system';
import type { Preview } from '@storybook/nextjs-vite';
import { SELECT_STORY } from 'storybook/internal/core-events';
import { addons } from 'storybook/preview-api';
import { SAMPLES } from '../src/samples/registry';
import { NO_STORY, storyId } from '../src/stories/names';

// The sample alone, as `?embed=1` has it.
document.documentElement.setAttribute('data-embed', '');

// The samples link to each other by address, and here each of them is a story.
document.addEventListener('click', (event) => {
  const href = (event.target as Element).closest('a[href^="/"]')?.getAttribute('href');
  if (!href) return;
  event.preventDefault();
  const sample = SAMPLES.find(({ slug }) => slug === href.split(/[/?#]/)[1]);
  if (sample && !NO_STORY.includes(sample.slug)) addons.getChannel().emit(SELECT_STORY, { storyId: storyId(sample) });
});

const preview: Preview = {
  // Named as in the package's own Storybook, so that one switch does for both.
  globalTypes: {
    level: {
      description: 'Theme level',
      toolbar: {
        title: 'Level',
        icon: 'contrast',
        dynamicTitle: true,
        items: THEME_LEVELS.map((level) => ({ value: level, title: LEVELS[level].label, right: LEVELS[level].polarity })),
      },
    },
  },
  initialGlobals: { level: DEFAULT_LEVEL },
  parameters: { layout: 'fullscreen' },
  decorators: [
    (Story, { globals }) => {
      const level = globals.level as ThemeLevel;
      // Before the provider, which starts from the attribute.
      document.documentElement.setAttribute(THEME_ATTRIBUTE, level);
      return (
        <ThemeProvider key={level} defaultLevel={level} persist={false} followSystem={false}>
          <A11yProvider>
            <ToastProvider>
              <Story />
            </ToastProvider>
          </A11yProvider>
        </ThemeProvider>
      );
    },
  ],
};

export default preview;
