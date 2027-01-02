import { boxes, type Preview } from '../../lib/preview.ts';

export const preview: Preview = {
  reviewed: '0b9952835e8c',
  entries: {
    DependencyNeighbours: {
      summary: 'One thing, what uses it on the left, and what it uses on the right.',
      drawing: {
        box: boxes([4, 8, 24, 12], [4, 33, 24, 12], [4, 58, 24, 12], [76, 20, 24, 12], [76, 46, 24, 12]),
        text: 'M8 14H22M8 39H24M8 64H19M80 26H94M80 52H91',
        line: 'M28 14C34 14 34 36 39 38M28 64C34 64 34 42 39 40M65 38C70 38 70 26 75 26',
        danger: 'M28 39H39M65 40C70 40 70 52 75 52',
        accent: boxes([40, 29, 24, 20]),
        name: 'M45 39H59',
      },
    },
  },
};
