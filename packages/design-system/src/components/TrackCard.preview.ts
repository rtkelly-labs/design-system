import { boxes, type Preview } from '../lib/preview.ts';

export const preview: Preview = {
  reviewed: '66b5b472c61d',
  entries: {
    TrackCard: {
      summary: 'A learning track: its progress, and every unit with its state.',
      drawing: {
        box: boxes([8, 6, 88, 66], [13, 24, 78, 5]),
        accentFill: boxes([13, 10, 13, 6], [13, 50, 5, 5]),
        name: 'M31 13H68',
        line: 'M8 20H96M8 33H96M8 46H96M8 59H96',
        successFill: boxes([13, 24, 26, 5], [13, 37, 5, 5]),
        shade: boxes([8, 46, 88, 13], [13, 63, 5, 5]),
        text: 'M24 39.5H58M24 52.5H64M24 65.5H52',
      },
    },
  },
};
