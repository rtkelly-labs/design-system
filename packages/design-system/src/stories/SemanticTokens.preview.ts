import { boxes, type Preview } from '../lib/preview.ts';

export const preview: Preview = {
  reviewed: '320a9537863a',
  entries: {
    'Semantic Tokens': {
      summary: 'Every colour role, as it looks on the current theme.',
      drawing: {
        accentFill: boxes([10, 10, 16, 16]),
        successFill: boxes([10, 31, 16, 16]),
        warningFill: boxes([10, 52, 16, 16]),
        secondaryFill: boxes([56, 10, 16, 16]),
        dangerFill: boxes([56, 31, 16, 16]),
        fill: boxes([56, 52, 16, 16]),
        text: 'M31 18H48M31 39H46M31 60H50M77 18H94M77 39H92M77 60H90',
      },
    },
  },
};
