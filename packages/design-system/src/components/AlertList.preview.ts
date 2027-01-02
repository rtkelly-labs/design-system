import { boxes, type Preview } from '../lib/preview.ts';

export const preview: Preview = {
  reviewed: 'ba7ed5e0e3ba',
  entries: {
    AlertList: {
      summary: 'Every alert in one list, the most urgent first, with counts that filter it.',
      drawing: {
        box: boxes([8, 7, 88, 64], [13, 57, 24, 6]),
        line: 'M8 19H96M8 36H96M8 54H96',
        name: 'M14 13H30',
        dangerFill: boxes([13, 22, 24, 6]),
        warningFill: boxes([13, 39, 24, 6]),
        text: 'M14 32H46M14 49.5H40M14 67H50M78 27.5H90M78 45.5H90M78 62.5H90',
      },
    },
  },
};
