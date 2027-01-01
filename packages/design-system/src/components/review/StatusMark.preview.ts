import { boxes, type Preview } from '../../lib/preview.ts';

export const preview: Preview = {
  reviewed: '58399eea2001',
  entries: {
    StatusMark: {
      summary: 'One status from a review, as a fixed glyph and a word.',
      drawing: {
        box: boxes([16, 28, 72, 22]),
        accent: `${boxes([16, 28, 72, 22])}M24 35H30V39H27V42M27 44V46M39 39H79`,
      },
    },
  },
};
