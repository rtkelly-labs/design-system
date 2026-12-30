import { boxes, type Preview } from '../lib/preview.ts';

export const preview: Preview = {
  reviewed: '80ce638512f5',
  entries: {
    WorkingLine: {
      summary: 'One line that says an agent is still working, and on what.',
      drawing: {
        accentFill: boxes([13, 11, 6, 6]),
        line: boxes([10, 11, 9, 9]),
        text: 'M26 15H64M74 15H86M26 47H62M72 47H86',
        warningFill: boxes([10, 27, 8, 8]),
        warning: 'M26 31H76',
        success: 'M10 47L13.5 51L19 43',
        dangerFill: boxes([10, 59, 8, 8]),
        danger: 'M26 63H82',
      },
    },
  },
};
