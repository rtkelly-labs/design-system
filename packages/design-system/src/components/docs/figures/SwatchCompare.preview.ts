import { boxes, type Preview } from '../../../lib/preview.ts';
import { FIGURE } from './FigureFrame.preview.ts';

export const preview: Preview = {
  reviewed: 'b013dc7ca3e4',
  entries: {
    SwatchCompare: {
      summary: 'A palette before and after a change, colour by colour.',
      drawing: {
        ...FIGURE,
        dangerFill: boxes([15, 23, 12, 15], [15, 45, 12, 15]),
        warningFill: boxes([31, 23, 12, 15], [31, 45, 12, 15]),
        successFill: boxes([46, 23, 12, 15], [46, 45, 12, 15]),
        accentFill: boxes([61, 23, 12, 15], [61, 45, 12, 15]),
        secondaryFill: boxes([77, 23, 12, 15], [77, 45, 12, 15]),
      },
    },
  },
};
