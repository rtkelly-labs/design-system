import { boxes, type Preview } from '../lib/preview.ts';

export const preview: Preview = {
  reviewed: '3704d0323e30',
  entries: {
    Divider: {
      summary: 'A line between two parts of a page.',
      drawing: {
        tint: boxes([8, 12, 88, 5], [8, 22, 60, 5], [8, 51, 88, 5], [8, 61, 70, 5]),
        icon: 'M8 39H96',
      },
    },
  },
};
