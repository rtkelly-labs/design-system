import { boxes, type Preview } from '../../lib/preview.ts';

export const preview: Preview = {
  reviewed: 'aac723fd05f5',
  entries: {
    SlideDeck: {
      summary: 'Slides shown one at a time, moved with the arrow keys.',
      drawing: {
        tint: boxes([11, 11, 88, 62]),
        box: boxes([6, 6, 88, 62], [55, 57, 14, 7], [74, 57, 14, 7]),
        title: 'M14 18H68',
        accent: 'M14 26H46',
        line: 'M14 32H86M6 53H94',
        text: 'M26 43H74',
        secondary: 'M12 60.5H28',
        name: 'M59 60.5H65M78 60.5H84',
      },
    },
  },
};
