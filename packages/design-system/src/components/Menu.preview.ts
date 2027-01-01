import { boxes, type Preview } from '../lib/preview.ts';

export const preview: Preview = {
  reviewed: 'd5d88baefba0',
  entries: {
    Menu: {
      summary: 'A list of actions or choices, opened from a button.',
      drawing: {
        box: boxes([20, 8, 32, 13], [20, 25, 58, 45]),
        name: 'M27 14.5H45',
        accent: boxes([20, 25, 58, 45]),
        text: 'M27 33H54M27 41H60M27 49H50',
        line: 'M20 55H78',
        danger: 'M27 62.5H50',
      },
    },
  },
};
