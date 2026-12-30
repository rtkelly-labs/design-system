import { boxes, type Preview } from '../../lib/preview.ts';

export const preview: Preview = {
  reviewed: '089c95cdbb04',
  entries: {
    ChangeBar: {
      summary: 'How much of a change was added and how much removed.',
      drawing: {
        box: boxes([10, 31, 84, 16]),
        successFill: boxes([10, 31, 46, 16]),
        dangerFill: boxes([56, 31, 22, 16]),
      },
    },
  },
};
