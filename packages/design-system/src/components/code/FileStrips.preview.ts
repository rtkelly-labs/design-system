import { boxes, type Preview } from '../../lib/preview.ts';

export const preview: Preview = {
  reviewed: '8c5ebf1a5220',
  entries: {
    FileStrips: {
      summary: 'Files as bars, each as long as its code, marked where something is.',
      drawing: {
        text: 'M12 13H32M6 30H32M16 47H32M10 64H32',
        box: boxes([38, 8, 36, 10], [38, 25, 60, 10], [38, 42, 14, 10], [38, 59, 26, 10]),
        accentFill: boxes([42, 8, 2.5, 10], [47, 8, 2.5, 10], [58, 8, 6, 10], [56, 25, 2.5, 10], [68, 25, 2.5, 10], [88, 25, 2.5, 10], [43, 42, 2.5, 10], [46, 59, 5, 10], [57, 59, 2.5, 10]),
      },
    },
  },
};
