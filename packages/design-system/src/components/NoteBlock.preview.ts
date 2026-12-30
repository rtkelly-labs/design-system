import { boxes, type Preview } from '../lib/preview.ts';

export const preview: Preview = {
  reviewed: '0692eebdc747',
  entries: {
    NoteBlock: {
      summary: 'An aside set apart from the running text.',
      drawing: {
        box: boxes([8, 18, 88, 42]),
        accent: `${boxes([8, 18, 88, 42])}M15 30A4 4 0 1 0 23 30A4 4 0 1 0 15 30M29 30H50`,
        text: 'M16 42H86M16 51H68',
      },
    },
  },
};
