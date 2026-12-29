import { boxes, type Preview } from '../lib/preview.ts';

export const preview: Preview = {
  reviewed: '46c347da2b02',
  entries: {
    LatencyHistogram: {
      summary: 'How many requests took how long, with percentiles and a target.',
      drawing: {
        fill: boxes([10, 52, 9, 16], [21, 30, 9, 38], [32, 14, 9, 54], [43, 24, 9, 44], [54, 42, 9, 26], [65, 54, 9, 14], [76, 60, 9, 8], [87, 64, 9, 4]),
        line: 'M8 68H98',
        accent: 'M70 10V68',
      },
    },
  },
};
