import { boxes, type Preview } from '../lib/preview.ts';

export const preview: Preview = {
  reviewed: '3dd429aed0d5',
  entries: {
    TLDR: {
      summary: 'The short version, at the head of an article.',
      drawing: {
        box: boxes([8, 18, 88, 42]),
        secondary: `${boxes([8, 18, 88, 42])}M21 24L16 31H22L18 37M29 30H48`,
        text: 'M16 45H86M16 53H60',
      },
    },
  },
};
