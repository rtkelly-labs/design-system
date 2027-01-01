import React, { useEffect, useState } from 'react';
import type { Preview } from '@storybook/react-vite';
import { DocsContainer, type DocsContainerProps } from '@storybook/addon-docs/blocks';
import { create } from 'storybook/theming';
import { DirectionProvider } from '../src/components/DirectionProvider';
import { LocaleProvider } from '../src/components/LocaleProvider';
import { ThemeProvider } from '../src/components/ThemeProvider';
import { THEME_ATTRIBUTE } from '../src/components/themeInitScript';
import { LANGUAGES, type Language } from '../src/conformance/languages';
import { en } from '../src/messages/en';
import { DEFAULT_LEVEL, LEVELS, THEME_LEVELS, isThemeLevel, type ThemeLevel } from '../src/theme/levels';
import '../src/styles.css';
import './docs.css';

/**
 * Storybook Emotion theme for Docs blocks matching the `slate` level.
 */
const slateDocsTheme = create({
  base: 'dark',
  colorPrimary: LEVELS.slate.accent.primary,
  colorSecondary: LEVELS.slate.accent.secondary,
  appBg: LEVELS.slate.surface.base,
  appContentBg: LEVELS.slate.surface.base,
  appPreviewBg: LEVELS.slate.surface.base,
  appBorderColor: LEVELS.slate.border.strong,
  appBorderRadius: 0,
  textColor: LEVELS.slate.text.primary,
  textInverseColor: LEVELS.slate.surface.base,
  textMutedColor: LEVELS.slate.text.muted,
  barBg: LEVELS.slate.surface.raised,
  barTextColor: LEVELS.slate.text.secondary,
  barSelectedColor: LEVELS.slate.accent.primary,
  barHoverColor: LEVELS.slate.accent.secondary,
  buttonBg: LEVELS.slate.surface.raised,
  buttonBorder: LEVELS.slate.border.strong,
  inputBg: LEVELS.slate.surface.raised,
  inputBorder: LEVELS.slate.border.strong,
  inputTextColor: LEVELS.slate.text.primary,
  inputBorderRadius: 0,
  fontBase: 'var(--ds-font-body)',
  fontCode: 'var(--ds-font-mono)',
});

/**
 * Storybook Emotion theme for Docs blocks matching the `sketch` level.
 */
const sketchDocsTheme = create({
  base: 'light',
  colorPrimary: LEVELS.sketch.accent.primary,
  colorSecondary: LEVELS.sketch.accent.secondary,
  appBg: LEVELS.sketch.surface.base,
  appContentBg: LEVELS.sketch.surface.base,
  appPreviewBg: LEVELS.sketch.surface.base,
  appBorderColor: LEVELS.sketch.border.strong,
  appBorderRadius: 0,
  textColor: LEVELS.sketch.text.primary,
  textInverseColor: LEVELS.sketch.surface.base,
  textMutedColor: LEVELS.sketch.text.muted,
  barBg: LEVELS.sketch.surface.raised,
  barTextColor: LEVELS.sketch.text.secondary,
  barSelectedColor: LEVELS.sketch.accent.primary,
  barHoverColor: LEVELS.sketch.accent.secondary,
  buttonBg: LEVELS.sketch.surface.raised,
  buttonBorder: LEVELS.sketch.border.strong,
  inputBg: LEVELS.sketch.surface.raised,
  inputBorder: LEVELS.sketch.border.strong,
  inputTextColor: LEVELS.sketch.text.primary,
  inputBorderRadius: 0,
  fontBase: 'var(--ds-font-body)',
  fontCode: 'var(--ds-font-mono)',
});

/**
 * Custom global DocsContainer ensuring every Docs view (both Autodocs and MDX guides)
 * renders with the proper theme level, background, typography, and brutalist chrome.
 */
function ThemedDocsContainer(props: React.PropsWithChildren<DocsContainerProps>) {
  const context = props.context as any;
  const initialSelected = context?.globals?.level ?? context?.store?.userGlobals?.globals?.level;
  const [level, setLevel] = useState<ThemeLevel>(isThemeLevel(initialSelected) ? initialSelected : DEFAULT_LEVEL);

  useEffect(() => {
    const channel = context?.channel;
    if (!channel) return;

    const handleGlobalsUpdate = ({ globals }: { globals?: { level?: string } }) => {
      if (globals?.level && isThemeLevel(globals.level)) {
        setLevel(globals.level);
      }
    };

    channel.on('globalsUpdated', handleGlobalsUpdate);
    channel.on('GLOBALS_UPDATED', handleGlobalsUpdate);

    return () => {
      channel.off('globalsUpdated', handleGlobalsUpdate);
      channel.off('GLOBALS_UPDATED', handleGlobalsUpdate);
    };
  }, [context?.channel]);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.setAttribute(THEME_ATTRIBUTE, level);
      document.documentElement.classList.remove(...THEME_LEVELS);
      document.documentElement.classList.add(level);
    }
  }, [level]);

  const docsTheme = level === 'slate' ? slateDocsTheme : sketchDocsTheme;

  return React.createElement(
    DocsContainer,
    { ...props, theme: docsTheme },
    React.createElement(
      ThemeProvider,
      { defaultLevel: level, persist: false, followSystem: false },
      React.createElement(
        'div',
        {
          className: 'sbdocs-themed-root min-h-screen bg-surface-base text-content-primary',
          'data-theme': level,
        },
        props.children,
      ),
    ),
  );
}

/** A face for a script the package's own do not draw, as an application brings one (ADR 0024). Fetched when it is asked for. */
const FACES: { [Name in Language]?: { family: string; load: () => Promise<unknown> } } = {
  ar: { family: 'Noto Sans Arabic Variable', load: () => import('@fontsource-variable/noto-sans-arabic/index.css') },
  ja: { family: 'Noto Sans JP Variable', load: () => import('@fontsource-variable/noto-sans-jp/index.css') },
  th: { family: 'Noto Sans Thai Variable', load: () => import('@fontsource-variable/noto-sans-thai/index.css') },
};

/** What an application in `language` says of its page: its language, which also chooses how a line breaks, and a face for its script. */
function pageIn(language: string) {
  const root = document.documentElement;
  root.lang = language;
  const face = FACES[language as Language];
  void face?.load();
  for (const stack of ['body', 'display', 'mono']) {
    if (face) root.style.setProperty(`--ds-font-${stack}-more`, `"${face.family}"`);
    else root.style.removeProperty(`--ds-font-${stack}-more`);
  }
}

type Words = Record<string, Record<string, unknown>>;
const DEFAULTS = en as unknown as Words;
const ENGLISH: Words = Object.fromEntries(Object.entries(DEFAULTS).map(([name, words]) => [name, { ...words }]));
let defaultsIn = 'en';

/**
 * A component drawn on the server reads no provider: an application gives it its words as `labels` wherever it draws it
 * (ADR 0024). A story does not, so here the English it falls back on is replaced instead. Nothing but this Storybook may.
 */
function serverWordsIn(language: Language | 'en') {
  if (language === defaultsIn) return;
  const words = language === 'en' ? ENGLISH : (LANGUAGES[language].messages as unknown as Words);
  for (const [name, section] of Object.entries(DEFAULTS)) Object.assign(section, words[name]);
  defaultsIn = language;
}

let helped = false;

/** Only takes away what it put there, or a story with an `A11yProvider` would lose its own. */
function helpReader(on: boolean) {
  for (const [name, value] of [['text', 'larger'], ['contrast', 'high'], ['targets', 'large']]) {
    if (on) document.documentElement.setAttribute(`data-a11y-${name}`, value);
    else if (helped) document.documentElement.removeAttribute(`data-a11y-${name}`);
  }
  helped = on;
}

/**
 * The toolbar is built from `THEME_LEVELS`, so a new rung of the ladder appears
 * here without this file being edited. The old setup pinned `defaultTheme` to
 * one level and offered a `backgrounds` picker instead — which painted a colour
 * *behind* an unchanged component, so it looked like a theme switch while
 * changing nothing about the component under it.
 */
const preview: Preview = {
  globalTypes: {
    level: {
      description: 'Theme level',
      toolbar: {
        title: 'Level',
        icon: 'contrast',
        dynamicTitle: true,
        items: THEME_LEVELS.map((level) => ({
          value: level,
          title: LEVELS[level].label,
          right: LEVELS[level].polarity,
        })),
      },
    },
    // The page's reading direction (ADR 0025): `dir` on the preview's <html>,
    // and the provider that tells the widgets.
    direction: {
      description: 'Reading direction',
      toolbar: {
        title: 'Direction',
        icon: 'transfer',
        dynamicTitle: true,
        items: [
          { value: 'ltr', title: 'Left to right' },
          { value: 'rtl', title: 'Right to left' },
        ],
      },
    },
    // The components' own words (ADR 0024), in English or in one of the test
    // languages. A word that stays English is the story's, or one a server
    // component says. It leaves the direction alone: a real Arabic page is
    // this and `Right to left` together.
    language: {
      description: "Language of the components' own words",
      toolbar: {
        title: 'Language',
        icon: 'globe',
        dynamicTitle: true,
        items: [
          { value: 'en', title: 'English' },
          ...Object.entries(LANGUAGES).map(([value, { name, shows }]) => ({ value, title: name, right: shows })),
        ],
      },
    },
    // What a reader can ask for in `A11ySettings`, without the panel.
    reader: {
      description: 'Reader settings',
      toolbar: {
        title: 'Reader',
        icon: 'accessibility',
        dynamicTitle: true,
        items: [
          { value: 'standard', title: 'Standard' },
          { value: 'helped', title: 'Larger text, high contrast, large targets' },
        ],
      },
    },
  },

  initialGlobals: {
    level: DEFAULT_LEVEL,
    direction: 'ltr',
    language: 'en',
    reader: 'standard',
  },

  decorators: [
    (Story, context) => {
      const selected = context.globals.level;
      const level = isThemeLevel(selected) ? selected : DEFAULT_LEVEL;
      const language = context.globals.language in LANGUAGES ? (context.globals.language as Language) : 'en';
      const messages = language === 'en' ? undefined : LANGUAGES[language].messages;
      serverWordsIn(language);
      const direction = context.globals.direction === 'rtl' ? 'rtl' : 'ltr';

      // The preview iframe's own <html> carries the attribute so that the page
      // chrome — body background, scrollbars via color-scheme — follows the
      // level too, not just the story subtree.
      if (typeof document !== 'undefined') {
        document.documentElement.setAttribute(THEME_ATTRIBUTE, level);
        document.documentElement.classList.remove(...THEME_LEVELS);
        document.documentElement.classList.add(level);
        document.documentElement.dir = direction;
        pageIn(language);
        helpReader(context.globals.reader === 'helped');
      }

      return React.createElement(
        ThemeProvider,
        // `persist` off: a preview surface should not write the host page's
        // stored preference. The toolbar global is the source of truth here.
        { defaultLevel: level, persist: false, followSystem: false },
        React.createElement(DirectionProvider, {
          direction,
          children: React.createElement(LocaleProvider, {
            locale: messages && language,
            messages,
            children: React.createElement(Story),
          }),
        }),
      );
    },
  ],

  parameters: {
    docs: {
      container: ThemedDocsContainer,
    },

    controls: {
      matchers: {
        color: /(background|color)$/i,
        date: /Date$/i,
      },
    },
  },
};

export default preview;
