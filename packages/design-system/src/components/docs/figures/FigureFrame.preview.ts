import { boxes, type Drawing, type Preview } from '../../../lib/preview.ts';

/** The frame every docs figure has, with its title inside at the top. Their previews are drawn in it. */
export const FIGURE = { frame: boxes([8, 7, 88, 64]), name: 'M14 14H38' } satisfies Drawing;

export const preview: Preview = {
  reviewed: 'd19036852bc9',
  entries: {
    FigureFrame: {
      summary: 'The border and title around a figure in a document.',
      drawing: {
        ...FIGURE,
        text: 'M14 26H76M14 34H62M14 55H80',
        line: 'M14 45H90',
      },
    },
  },
};
