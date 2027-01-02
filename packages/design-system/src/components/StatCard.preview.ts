import { boxes, type Preview } from '../lib/preview.ts';

export const preview: Preview = {
  reviewed: '18e4af6fc993',
  entries: {
    StatCard: {
      summary: 'One figure with its label, and how it has changed.',
      drawing: {
        box: boxes([14, 14, 76, 50]),
        text: 'M22 24H46M22 56H50',
        title: 'M22 40H52',
        success: 'M58 40H72',
        accent: 'M74 25H77L79 21L81 28L83 25H85',
      },
    },
  },
};
