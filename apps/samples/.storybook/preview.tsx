import '@rtkelly-labs/design-system/styles.css';
import { A11yProvider, DEFAULT_LEVEL, LEVELS, THEME_ATTRIBUTE, THEME_LEVELS, ThemeProvider, ToastProvider, useTheme } from '@rtkelly-labs/design-system';
import type { ThemeLevel } from '@rtkelly-labs/design-system';
import type { Preview } from '@storybook/nextjs-vite';
import { useEffect } from 'react';
import type { ReactNode } from 'react';
import './keys';
import './links';

// The sample alone, as `?embed=1` has it, or in a window of the desktop.
document.documentElement.setAttribute('data-embed', new URLSearchParams(location.search).get('embed') === 'window' ? 'window' : '');

/** Keeps the page on the toolbar's level without starting it again, which would load every window of the desktop again. */
function OnLevel({ level, children }: { level: ThemeLevel; children: ReactNode }) {
  const { setLevel } = useTheme();
  useEffect(() => setLevel(level), [level, setLevel]);
  return children;
}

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
      // A page that a sample puts in a frame has no toolbar: `?level=` says it there, as it does on the site.
      const level = (new URLSearchParams(location.search).get('level') ?? globals.level) as ThemeLevel;
      // Before the provider, which starts from the attribute.
      document.documentElement.setAttribute(THEME_ATTRIBUTE, level);
      return (
        <ThemeProvider defaultLevel={level} persist={false} followSystem={false}>
          <OnLevel level={level}>
            <A11yProvider>
              <ToastProvider>
                <Story />
              </ToastProvider>
            </A11yProvider>
          </OnLevel>
        </ThemeProvider>
      );
    },
  ],
};

export default preview;
