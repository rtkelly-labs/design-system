import { boxes, type Preview } from '../lib/preview.ts';

export const preview: Preview = {
  reviewed: 'f32a2891265b',
  entries: {
    AlertList: {
      summary: 'Every alert in one list, the most urgent first, with counts that filter it.',
      drawing: {
        box: boxes([8, 7, 88, 64]),
        line: 'M8 19H96M8 36H96M8 54H96',
        name: 'M14 13H30',
        dangerFill: boxes([13, 23, 17, 9]),
        warningFill: boxes([13, 41, 17, 9]),
        success: boxes([14, 59, 15, 7]),
        text: 'M37 27.5H62M37 45.5H56M37 62.5H66M78 27.5H90M78 45.5H90M78 62.5H90',
      },
    },
  },
};
