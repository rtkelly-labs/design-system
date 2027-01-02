import { boxes, type Preview } from '../lib/preview.ts';

export const preview: Preview = {
  reviewed: 'dbccfdc94486',
  entries: {
    LatencyHistogram: {
      summary: 'How many requests took how long, with percentiles and a target.',
      drawing: {
        accentFill: boxes([10, 52, 9, 16], [21, 30, 9, 38], [32, 14, 9, 54], [43, 24, 9, 44], [54, 42, 9, 26]),
        dangerFill: boxes([67, 54, 9, 14], [78, 60, 9, 8], [89, 64, 9, 4]),
        line: 'M8 68H98M42 8V68',
        danger: 'M65 10V68',
      },
    },
  },
};
