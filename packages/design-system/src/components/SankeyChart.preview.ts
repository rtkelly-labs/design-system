import { boxes, type Preview } from '../lib/preview.ts';

export const preview: Preview = {
  reviewed: '256a5dc72c84',
  entries: {
    SankeyChart: {
      summary: 'Where something goes, in bands as wide as how much of it there is.',
      drawing: {
        tint: 'M12 8C50 8 50 8 88 8V30C50 30 50 30 12 30ZM12 50C50 50 50 30 88 30V38C50 38 50 58 12 58Z',
        shade: 'M12 30C50 30 50 50 88 50V60C50 60 50 40 12 40ZM12 58C50 58 50 60 88 60V70C50 70 50 68 12 68Z',
        inkFill: boxes([8, 8, 4, 32], [8, 50, 4, 18], [88, 8, 4, 30], [88, 50, 4, 20]),
      },
    },
  },
};
