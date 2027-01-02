import { boxes, type Preview } from '../lib/preview.ts';

export const preview: Preview = {
  reviewed: '0afe9a1a7557',
  entries: {
    CommandPalette: {
      summary: 'Everything the reader can do or go to, in one list found by typing.',
      drawing: {
        tint: boxes([4, 4, 96, 70]),
        box: boxes([14, 9, 76, 60], [19, 14, 66, 12]),
        accent: boxes([19, 14, 66, 12]),
        text: 'M25 20H46M25 48H56M25 57H50M25 65H60',
        accentFill: boxes([19, 31, 66, 11]),
        onFill: 'M25 36.5H52M75 36.5H80',
        line: boxes([74, 45, 6, 6], [74, 54, 6, 6]),
      },
    },
  },
};
