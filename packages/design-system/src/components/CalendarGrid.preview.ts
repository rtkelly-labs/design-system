import { boxes, type Preview } from '../lib/preview.ts';

export const preview: Preview = {
  reviewed: 'a7cf8d00c7ec',
  entries: {
    CalendarGrid: {
      summary: 'A number for each day, with a column for each week, to see what comes back every week.',
      drawing: {
        text: 'M4 16H12M4 32H12M4 48H12M4 64H12',
        tint: boxes([18, 10, 12, 12], [32, 10, 12, 12], [60, 10, 12, 12], [74, 10, 12, 12], [18, 58, 12, 12], [32, 58, 12, 12], [46, 58, 12, 12], [60, 58, 12, 12]),
        shade: boxes([46, 10, 12, 12], [18, 26, 12, 12], [32, 26, 12, 12], [60, 26, 12, 12], [74, 26, 12, 12], [32, 42, 12, 12], [88, 10, 12, 12]),
        accentFill: boxes([46, 26, 12, 12], [18, 42, 12, 12], [46, 42, 12, 12], [60, 42, 12, 12], [74, 42, 12, 12], [88, 26, 12, 12]),
      },
    },
  },
};
