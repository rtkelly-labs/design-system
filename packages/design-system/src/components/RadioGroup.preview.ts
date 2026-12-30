import { boxes, type Preview } from '../lib/preview.ts';

export const preview: Preview = {
  reviewed: '145918bde5cb',
  entries: {
    RadioGroup: {
      summary: 'Exactly one choice from a few, all of them visible.',
      drawing: {
        name: 'M10 12H46',
        box: boxes([10, 22, 12, 12], [10, 40, 12, 12], [10, 58, 12, 12]),
        accentFill: boxes([13, 43, 6, 6]),
        text: 'M30 28H56M30 46H70M30 64H60',
      },
    },
  },
};
