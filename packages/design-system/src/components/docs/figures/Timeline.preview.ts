import { boxes, type Preview } from '../../../lib/preview.ts';
import { FIGURE } from './FigureFrame.preview.ts';

export const preview: Preview = {
  reviewed: '8af9432e7c4f',
  entries: {
    Timeline: {
      summary: 'Dated events: done, happening now, and still to come.',
      drawing: {
        ...FIGURE,
        inkFill: boxes([16, 22, 6, 6]),
        accentFill: boxes([16, 38, 6, 6]),
        tint: boxes([16, 54, 6, 6]),
        line: 'M19 29V37M19 45V53',
        text: 'M30 25H42M30 41H42M30 57H42M50 57H76',
        name: 'M50 25H84',
        accent: `${FIGURE.accent}M50 41H88`,
      },
    },
  },
};
