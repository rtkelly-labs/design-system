import { boxes, type Preview } from '../lib/preview.ts';

export const preview: Preview = {
  reviewed: '49b3e61a86a6',
  entries: {
    FreshnessIndicator: {
      summary: 'How old the data on screen is, with a warning when it is too old.',
      drawing: {
        successFill: boxes([14, 26, 8, 8]),
        text: 'M28 30H54M60 30H80',
        warningFill: boxes([14, 45, 8, 8]),
        warning: 'M28 49H46M52 49H72',
      },
    },
  },
};
