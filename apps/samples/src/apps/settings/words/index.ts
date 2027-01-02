import type { Words } from '../../../languages/useWords';
import en, { type SettingsWords } from './en';

/** What the settings sample says. The translations are a machine's, to see the page with them, and no reader has checked them. */
export const settingsWords: Words<SettingsWords> = {
  en,
  load: {
    de: () => import('./de'),
    ar: () => import('./ar'),
    pl: () => import('./pl'),
    ja: () => import('./ja'),
    th: () => import('./th'),
  },
};
