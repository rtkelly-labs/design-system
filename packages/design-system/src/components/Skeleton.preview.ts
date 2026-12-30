import { boxes, type Preview } from '../lib/preview.ts';

export const preview: Preview = {
  reviewed: 'fe10b839ebf1',
  entries: {
    Skeleton: {
      summary: 'The shape of content that has not arrived yet.',
      drawing: {
        tint: boxes([10, 10, 50, 9], [10, 25, 84, 6], [10, 35, 62, 6], [10, 48, 84, 20]),
      },
    },
  },
};
