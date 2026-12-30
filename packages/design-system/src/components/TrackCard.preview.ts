import { boxes, type Preview } from '../lib/preview.ts';

export const preview: Preview = {
  reviewed: 'ed56faada549',
  entries: {
    TrackCard: {
      summary: 'A learning track: its progress, and every unit with its state.',
      drawing: {
        box: boxes([8, 6, 88, 66], [13, 24, 78, 5], [13, 34, 78, 9], [13, 46, 78, 9], [13, 58, 78, 9]),
        accentFill: boxes([13, 10, 13, 6], [16, 48, 5, 5]),
        name: 'M31 13H68',
        line: 'M8 20H96',
        successFill: boxes([13, 24, 26, 5], [16, 36, 5, 5]),
        accent: boxes([13, 46, 78, 9]),
        shade: boxes([16, 60, 5, 5]),
        text: 'M26 38.5H58M26 50.5H64M26 62.5H52',
      },
    },
  },
};
