import { boxes, type Preview } from '../lib/preview.ts';

export const preview: Preview = {
  reviewed: '60aba01aeec4',
  entries: {
    Divider: {
      summary: 'A line between two parts of a page.',
      drawing: {
        tint: boxes([8, 12, 88, 5], [8, 22, 60, 5], [8, 51, 88, 5], [8, 61, 70, 5]),
        line: 'M8 39H96',
      },
    },
  },
};
