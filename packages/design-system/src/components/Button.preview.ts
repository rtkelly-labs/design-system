import { boxes, type Preview } from '../lib/preview.ts';

export const preview: Preview = {
  reviewed: '50ed7db8bd1b',
  entries: {
    Button: {
      summary: 'Starts an action. One filled button to a view; the rest are quieter.',
      drawing: {
        accentFill: boxes([22, 27, 60, 24]),
        onFill: 'M36 39H68',
      },
    },
  },
};
