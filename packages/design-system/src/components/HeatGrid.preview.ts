import { boxes, type Preview } from '../lib/preview.ts';

export const preview: Preview = {
  reviewed: 'ce16eb2424ed',
  entries: {
    HeatGrid: {
      summary: 'Two sets of names and a number for each pair, the larger the stronger.',
      drawing: {
        text: 'M6 26H22M6 42H18M6 58H24',
        name: 'M36 10H46M54 10H64M72 10H82M90 10H98',
        tint: boxes([32, 18, 17, 15], [32, 50, 17, 15], [50, 50, 17, 15], [86, 34, 15, 15], [86, 50, 15, 15], [68, 50, 17, 15]),
        shade: boxes([50, 18, 17, 15], [32, 34, 17, 15], [86, 18, 15, 15], [50, 34, 17, 15]),
        accentFill: boxes([68, 18, 17, 15]),
        secondaryFill: boxes([68, 34, 17, 15]),
      },
    },
  },
};
