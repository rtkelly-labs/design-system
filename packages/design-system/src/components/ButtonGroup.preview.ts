import { boxes, type Preview } from '../lib/preview.ts';

export const preview: Preview = {
  reviewed: 'f8393572064b',
  entries: {
    'Button Group': {
      summary: 'Related actions held together on one line.',
      drawing: {
        box: boxes([6, 30, 28, 18], [38, 30, 28, 18]),
        name: 'M12 39H28M44 39H60',
        accentFill: boxes([70, 30, 28, 18]),
        onFill: 'M76 39H92',
      },
    },
  },
};
