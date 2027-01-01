import { boxes, type Preview } from '../lib/preview.ts';

export const preview: Preview = {
  reviewed: '4c5562ba1f5a',
  entries: {
    'Theme Ladder': {
      summary: 'Every theme side by side, with the contrast each one measures.',
      drawing: {
        inkFill: boxes([8, 8, 42, 62]),
        box: boxes([54, 8, 42, 62]),
        onFill: 'M14 19H34M14 29H42M14 36H36',
        name: 'M60 19H80',
        text: 'M60 29H88M60 36H82',
        accentFill: boxes([14, 48, 18, 12], [60, 48, 18, 12]),
      },
    },
  },
};
