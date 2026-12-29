import { boxes, type Preview } from '../../../lib/preview.ts';

export const preview: Preview = {
  reviewed: '233af7fbef92',
  entries: {
    DrawingSheet: {
      summary: 'A sheet with numbered columns and lettered rows, so a review can point at a place.',
      drawing: {
        line: `${boxes([6, 5, 92, 68], [13, 12, 78, 54])}M32 5V12M52 5V12M72 5V12M6 30H13M6 48H13M20 28H84`,
        box: boxes([20, 18, 64, 42]),
        inkFill: boxes([20, 18, 11, 11]),
        name: 'M36 23.5H62',
        text: 'M27 37H76M27 44H66M27 51H72',
      },
    },
  },
};
