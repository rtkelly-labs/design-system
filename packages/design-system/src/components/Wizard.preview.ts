import { boxes, type Preview } from '../lib/preview.ts';

export const preview: Preview = {
  reviewed: '6232dc067e39',
  entries: {
    Wizard: {
      summary: 'One question at a time, with every answer so far in a list beside it.',
      drawing: {
        accentFill: boxes([6, 8, 3, 32], [78, 56, 18, 10]),
        shade: boxes([6, 40, 3, 32]),
        name: 'M14 14H28M14 30H30M42 13H84',
        text: 'M14 46H28M14 62H26M42 25H76',
        box: boxes([42, 34, 54, 12]),
        line: 'M36 6V74',
      },
    },
  },
};
