import { boxes, type Preview } from '../lib/preview.ts';

export const preview: Preview = {
  reviewed: '0e9ea29d8d8d',
  entries: {
    BarChart: {
      summary: 'Compares amounts across a few categories, above and below zero.',
      drawing: {
        line: 'M8 50H96',
        fill: boxes([14, 28, 12, 22], [30, 36, 12, 14], [62, 24, 12, 26], [78, 50, 12, 17]),
        accentFill: boxes([46, 10, 12, 40]),
      },
    },
  },
};
