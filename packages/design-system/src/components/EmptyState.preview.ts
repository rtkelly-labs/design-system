import { boxes, type Preview } from '../lib/preview.ts';

export const preview: Preview = {
  reviewed: '0bfae74bc85c',
  entries: {
    EmptyState: {
      summary: 'Says there is nothing to show, and what to do about it.',
      drawing: {
        box: boxes([10, 8, 84, 62]),
        line: 'M46 21A5 5 0 1 0 56 21A5 5 0 1 0 46 21M55 25L59 29',
        name: 'M36 38H68',
        text: 'M26 46H78',
        accentFill: boxes([28, 54, 22, 10], [54, 54, 22, 10]),
      },
    },
  },
};
