import { boxes, type Preview } from '../../../lib/preview.ts';
import { FIGURE } from './FigureFrame.preview.ts';

export const preview: Preview = {
  reviewed: 'ddd7fc435774',
  entries: {
    UptimeStrip: {
      summary: "A service's health by day, in one strip.",
      drawing: {
        ...FIGURE,
        accentFill: boxes([14, 22, 5, 15], [21, 22, 5, 15], [28, 22, 5, 15], [35, 22, 5, 15], [49, 22, 5, 15], [56, 22, 5, 15], [70, 22, 5, 15], [77, 22, 5, 15], [84, 22, 5, 15], [14, 56, 5, 6]),
        tint: boxes([42, 22, 5, 15], [40, 56, 5, 6]),
        dangerFill: boxes([63, 22, 5, 15], [66, 56, 5, 6]),
        accent: 'M14 46H30',
        text: 'M38 46H54M62 46H78M23 59H34M49 59H60M75 59H86',
      },
    },
  },
};
