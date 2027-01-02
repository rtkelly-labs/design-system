import type { Preview } from '../lib/preview.ts';

/** The rim of the circle, with a gap between one group and the next. */
const RIM = 'M52 8A31 31 0 0 1 81 28M83 36A31 31 0 0 1 58 69.5M50 70A31 31 0 0 1 21 42M21.5 34A31 31 0 0 1 45 8.8';

export const preview: Preview = {
  reviewed: '6849060d12db',
  entries: {
    DependencyCircle: {
      summary: 'What uses what, on a circle, with each group beside its neighbours.',
      drawing: {
        line: 'M58 11Q52 39 79 30M80 44Q52 39 62 66M30 60Q52 39 23 34M34 17Q52 39 44 67M26 28Q52 39 76 53',
        accent: 'M24 46Q52 39 77 25',
        name: RIM,
      },
    },
  },
};
