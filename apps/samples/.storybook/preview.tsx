import '@rtkelly-labs/design-system/styles.css';
import { A11yProvider, DEFAULT_LEVEL, LEVELS, THEME_ATTRIBUTE, THEME_LEVELS, ThemeProvider, ToastProvider } from '@rtkelly-labs/design-system';
import type { ThemeLevel } from '@rtkelly-labs/design-system';
import type { Preview } from '@storybook/nextjs-vite';
import './links';

// The sample alone, as `?embed=1` has it.
document.documentElement.setAttribute('data-embed', '');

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
      // Sandbox puts itself in a frame, which has no toolbar: `?level=` says it there, as it does on the page.
      const level = (new URLSearchParams(location.search).get('level') ?? globals.level) as ThemeLevel;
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
