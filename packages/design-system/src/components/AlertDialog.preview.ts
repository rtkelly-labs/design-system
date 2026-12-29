import { boxes, type Preview } from '../lib/preview.ts';

export const preview: Preview = {
  reviewed: 'c142cda5aee8',
  entries: {
    AlertDialog: {
      summary: 'Asks before doing something that cannot be undone.',
      drawing: {
        tint: boxes([6, 6, 92, 66]),
        box: boxes([18, 16, 68, 46], [40, 51, 18, 8]),
        name: 'M25 24H54',
        line: 'M18 31H86M18 47H86',
        text: 'M25 39H72',
        danger: boxes([62, 51, 18, 8]),
      },
    },
  },
};
