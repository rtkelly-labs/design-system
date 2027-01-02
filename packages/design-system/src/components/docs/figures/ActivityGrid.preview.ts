import { boxes, type Preview } from '../../../lib/preview.ts';
import { FIGURE } from './FigureFrame.preview.ts';

export const preview: Preview = {
  reviewed: '11d68c875851',
  entries: {
    ActivityGrid: {
      summary: 'Activity by day, as a grid of cells.',
      drawing: {
        ...FIGURE,
        tint: boxes([14, 22, 6, 9], [30, 22, 6, 9], [46, 22, 6, 9], [78, 22, 6, 9], [22, 35, 6, 9], [38, 35, 6, 9], [62, 35, 6, 9], [86, 35, 6, 9], [14, 48, 6, 9], [54, 48, 6, 9], [70, 48, 6, 9]),
        accentFill: boxes([22, 22, 6, 9], [54, 22, 6, 9], [62, 22, 6, 9], [14, 35, 6, 9], [46, 35, 6, 9], [70, 35, 6, 9], [30, 48, 6, 9], [38, 48, 6, 9], [62, 48, 6, 9], [86, 48, 6, 9]),
        fill: boxes([38, 22, 6, 9], [70, 22, 6, 9], [86, 22, 6, 9], [30, 35, 6, 9], [54, 35, 6, 9], [78, 35, 6, 9], [22, 48, 6, 9], [46, 48, 6, 9], [78, 48, 6, 9]),
      },
    },
  },
};
