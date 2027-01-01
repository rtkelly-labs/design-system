import { boxes, type Preview } from '../lib/preview.ts';

export const preview: Preview = {
  reviewed: '924168885511',
  entries: {
    Gauge: {
      summary: 'A meter drawn in monospace characters, for a level inside a line of text.',
      drawing: {
        accentFill: boxes([17, 34, 9, 10], [28, 34, 9, 10], [39, 34, 9, 10]),
        tint: boxes([50, 34, 9, 10], [61, 34, 9, 10]),
        name: 'M78 39H90',
      },
    },
  },
};
