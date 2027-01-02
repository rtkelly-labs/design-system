import { boxes, type Preview } from '../lib/preview.ts';

export const preview: Preview = {
  reviewed: 'af2a87b5ed25',
  entries: {
    RankChart: {
      summary: 'The place of each name at each moment, to see who overtook whom.',
      drawing: {
        line: 'M8 14H30L54 32L76 50M8 32H30L54 14L76 32M8 50H30L54 64H76',
        inkFill: boxes([6, 12, 4, 4], [28, 12, 4, 4], [52, 30, 4, 4], [74, 48, 4, 4], [6, 30, 4, 4], [28, 30, 4, 4], [52, 12, 4, 4], [74, 30, 4, 4]),
        accent: 'M8 64H30L54 50L76 14',
        accentFill: boxes([3, 59, 10, 10], [25, 59, 10, 10], [49, 45, 10, 10], [71, 9, 10, 10]),
        name: 'M86 14H100',
        text: 'M84 32H98M84 50H96M84 64H100',
      },
    },
  },
};
