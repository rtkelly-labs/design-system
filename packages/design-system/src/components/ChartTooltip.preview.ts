import { boxes, type Preview } from '../lib/preview.ts';

export const preview: Preview = {
  reviewed: '79c3d068a972',
  entries: {
    ChartTooltip: {
      summary: 'The box a chart shows beside the point under the pointer.',
      drawing: {
        line: 'M8 62L26 46L44 54L62 30L96 40M62 30V72',
        accentFill: boxes([20, 6, 3, 30], [59, 27, 6, 6]),
        box: boxes([20, 6, 34, 30]),
        name: 'M28 14H42',
        text: 'M28 22H48M28 29H44',
      },
    },
  },
};
