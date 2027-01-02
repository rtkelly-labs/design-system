import '@umbound/design-system/styles.css';
import { A11yProvider, DEFAULT_LEVEL, DirectionProvider, LEVELS, LocaleProvider, THEME_ATTRIBUTE, THEME_LEVELS, ThemeProvider, ToastProvider, useTheme } from '@umbound/design-system';
import type { ThemeLevel } from '@umbound/design-system';
import type { Preview } from '@storybook/nextjs-vite';
import { Suspense, useEffect } from 'react';
import type { ReactNode } from 'react';
import { COMPONENTS } from '../src/languages/components';
import { LANGUAGES, isLanguage } from '../src/languages/languages';
import type { Language } from '../src/languages/languages';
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

/** A face for a script the design system's own do not draw. Fetched when it is asked for. */
const FACES: { [Name in Language]?: { family: string; load: () => Promise<unknown> } } = {
  ar: { family: 'Noto Sans Arabic Variable', load: () => import('@fontsource-variable/noto-sans-arabic/index.css') },
  ja: { family: 'Noto Sans JP Variable', load: () => import('@fontsource-variable/noto-sans-jp/index.css') },
  th: { family: 'Noto Sans Thai Variable', load: () => import('@fontsource-variable/noto-sans-thai/index.css') },
};

/** What an application says of its page, whose dialogs are outside the story: its language, its direction and its face. */
function pageIn(language: string, direction: string) {
  const root = document.documentElement;
  root.lang = language;
  root.dir = direction;
  const face = isLanguage(language) ? FACES[language] : undefined;
  void face?.load();
  for (const stack of ['body', 'display', 'mono']) {
    if (face) root.style.setProperty(`--ds-font-${stack}-more`, `"${face.family}"`);
    else root.style.removeProperty(`--ds-font-${stack}-more`);
  }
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
    direction: {
      description: 'Reading direction',
      toolbar: {
        title: 'Direction',
        icon: 'transfer',
        dynamicTitle: true,
        items: [{ value: 'ltr', title: 'Left to right' }, { value: 'rtl', title: 'Right to left' }],
      },
    },
    // A sample in `TRANSLATED` is read in all of these. Another stays English.
    language: {
      description: 'Language of a translated sample',
      toolbar: {
        title: 'Language',
        icon: 'globe',
        dynamicTitle: true,
        items: [{ value: 'en', title: 'English' }, ...Object.entries(LANGUAGES).map(([value, title]) => ({ value, title }))],
      },
    },
  },
  initialGlobals: { level: DEFAULT_LEVEL, direction: 'ltr', language: 'en' },
  parameters: { layout: 'fullscreen' },
  decorators: [
    (Story, { globals }) => {
      // A page that a sample puts in a frame has no toolbar: `?level=` says it there, as it does on the site.
      const level = (new URLSearchParams(location.search).get('level') ?? globals.level) as ThemeLevel;
      // Before the provider, which starts from the attribute.
      document.documentElement.setAttribute(THEME_ATTRIBUTE, level);
      const language = isLanguage(globals.language) ? globals.language : undefined;
      const direction = globals.direction === 'rtl' ? 'rtl' : 'ltr';
      pageIn(language ?? 'en', direction);
      return (
        <ThemeProvider defaultLevel={level} persist={false} followSystem={false}>
          <OnLevel level={level}>
            <A11yProvider>
              <DirectionProvider direction={direction}>
                <LocaleProvider locale={language} messages={language && COMPONENTS[language]}>
                  <ToastProvider>
                    <Suspense>
                      <Story />
                    </Suspense>
                  </ToastProvider>
                </LocaleProvider>
              </DirectionProvider>
            </A11yProvider>
          </OnLevel>
        </ThemeProvider>
      );
    },
  ],
};

export default preview;
