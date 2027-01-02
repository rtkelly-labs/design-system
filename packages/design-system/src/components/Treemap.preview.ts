import { boxes, type Preview } from '../lib/preview.ts';

export const preview: Preview = {
  reviewed: 'df5d5ec3958c',
  entries: {
    Treemap: {
      summary: 'The parts of a whole as boxes, each as large as its share, when there are too many for bars.',
      drawing: {
        accentFill: boxes([6, 8, 42, 38]),
        shade: boxes([6, 48, 42, 22], [50, 8, 26, 34]),
        tint: boxes([78, 8, 20, 20], [78, 30, 20, 12], [50, 44, 22, 26], [74, 44, 24, 12], [74, 58, 24, 12]),
        onFill: 'M12 16H32',
        text: 'M12 56H30M56 16H70M54 52H66',
      },
    },
  },
};
