import { boxes, type Preview } from '../../../lib/preview.ts';
import { FIGURE } from './FigureFrame.preview.ts';

export const preview: Preview = {
  reviewed: '7c57b5dbe934',
  entries: {
    CommitGraph: {
      summary: 'Commits as a list, with their branches and merges drawn beside it.',
      drawing: {
        ...FIGURE,
        line: 'M18 24V64M18 24L26 32V48L18 56M18 40L34 48V52L18 64',
        inkFill: boxes([15.5, 21.5, 5, 5], [23.5, 29.5, 5, 5], [15.5, 37.5, 5, 5], [31.5, 45.5, 5, 5], [15.5, 61, 5, 5]),
        text: 'M44 24H76M44 32H84M44 40H70M44 48H66M44 63.5H78',
        accent: boxes([72, 44.5, 14, 7]),
      },
    },
  },
};
