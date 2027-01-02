import { boxes, type Preview } from '../../../lib/preview.ts';
import { FIGURE } from './FigureFrame.preview.ts';

export const preview: Preview = {
  reviewed: '27c156406cd2',
  entries: {
    GanttChart: {
      summary: 'Work against a calendar, one bar to a task.',
      drawing: {
        ...FIGURE,
        text: 'M14 24H25M14 35H28M14 46H24M14 57H26',
        accentFill: boxes([33, 21, 18, 7], [42, 32, 24, 7], [52, 43, 20, 7], [72, 54, 8, 7]),
        tint: boxes([72, 43, 12, 7], [80, 54, 10, 7]),
      },
    },
  },
};
