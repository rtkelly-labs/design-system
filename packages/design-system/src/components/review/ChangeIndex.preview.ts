import { boxes, type Preview } from '../../lib/preview.ts';

export const preview: Preview = {
  reviewed: 'f06751fba885',
  entries: {
    ChangeIndex: {
      summary: 'Every file a change touched, in groups, each with its size.',
      drawing: {
        name: 'M8 12H42M8 44H36',
        text: 'M13 23H54M13 33H46M13 55H58M13 65H42',
        line: boxes([70, 20, 26, 6], [70, 30, 26, 6], [70, 52, 26, 6], [70, 62, 26, 6]),
        successFill: boxes([70, 20, 12, 6], [70, 30, 5, 6], [70, 52, 16, 6], [70, 62, 6, 6]),
        dangerFill: boxes([82, 20, 8, 6], [75, 30, 4, 6], [86, 52, 10, 6]),
      },
    },
  },
};
