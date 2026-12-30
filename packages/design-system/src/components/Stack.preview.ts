import { boxes, type Preview } from '../lib/preview.ts';

export const preview: Preview = {
  reviewed: '8ae4be552005',
  entries: {
    Stack: {
      summary: 'A column. It sets the gap and the control size of everything in it.',
      drawing: {
        name: 'M24 11H40M24 37H46',
        box: boxes([24, 16, 56, 13], [24, 42, 56, 13]),
        text: 'M29 22.5H56',
        accentFill: boxes([54, 60, 26, 12]),
        onFill: 'M60 66H74',
      },
    },
  },
};
