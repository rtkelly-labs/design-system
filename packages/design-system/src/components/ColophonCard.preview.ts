import { boxes, type Preview } from '../lib/preview.ts';

export const preview: Preview = {
  reviewed: '47add589a417',
  entries: {
    ColophonCard: {
      summary: 'Who wrote this, in a card with their links.',
      drawing: {
        box: boxes([8, 9, 88, 60]),
        accent: `${boxes([15, 16, 14, 14])}M22 20V26`,
        name: 'M15 38H42',
        secondary: 'M15 45H56',
        line: boxes([15, 53, 16, 9], [35, 53, 16, 9], [55, 53, 16, 9]),
      },
    },
  },
};
