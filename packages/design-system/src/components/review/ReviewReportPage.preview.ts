import { boxes, type Preview } from '../../lib/preview.ts';

export const preview: Preview = {
  reviewed: '017b65377c00',
  entries: {
    ReviewReport: {
      summary: 'A review of a change, as one report.',
      drawing: {
        title: 'M8 12H78',
        text: 'M8 21H70M8 30H22M34 30H50M62 30H76M41 55H76M8 72H24M40 72H58M70 72H88',
        line: `M8 37H96M8 65H96${boxes([14, 47, 20, 9])}`,
        box: boxes([8, 42, 88, 18]),
        name: 'M41 48H90M18 51.5H30',
      },
    },
  },
};
