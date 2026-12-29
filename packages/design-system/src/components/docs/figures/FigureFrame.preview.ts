import type { Drawing, Preview } from '../../../lib/preview.ts';

/** The frame every docs figure has, with its title in the top edge. Their previews are drawn in it. */
export const FIGURE = { dashed: 'M38 12H8V68H96V12H66', accent: 'M43 12H61' } satisfies Drawing;

export const preview: Preview = {
  reviewed: '5e025958fbac',
  entries: {
    FigureFrame: {
      summary: 'The border and title around a figure in a document.',
      drawing: {
        ...FIGURE,
        text: 'M17 27H76M17 35H62M17 53H80',
        line: 'M17 44H87',
      },
    },
  },
};
