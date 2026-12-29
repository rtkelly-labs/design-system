import { boxes, type Preview } from '../../../lib/preview.ts';
import { FIGURE } from './FigureFrame.preview.ts';

export const preview: Preview = {
  reviewed: 'de27dd51cd6c',
  entries: {
    UptimeStrip: {
      summary: "A service's health by day, in one strip.",
      drawing: {
        ...FIGURE,
        accentFill: boxes([14, 22, 5, 15], [21, 22, 5, 15], [28, 22, 5, 15], [35, 22, 5, 15], [49, 22, 5, 15], [56, 22, 5, 15], [70, 22, 5, 15], [77, 22, 5, 15], [84, 22, 5, 15], [14, 56, 5, 6]),
        tint: boxes([42, 22, 5, 15], [63, 34, 5, 3], [44, 56, 5, 6]),
        accent: `${FIGURE.accent}M14 46H30`,
        text: 'M38 46H54M62 46H78M23 59H36M53 59H68',
      },
    },
  },
};
