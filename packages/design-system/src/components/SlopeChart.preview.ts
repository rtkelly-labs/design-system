import { boxes, type Preview } from '../lib/preview.ts';

export const preview: Preview = {
  reviewed: 'bbbc6dec3f78',
  entries: {
    SlopeChart: {
      summary: 'Two numbers for each name as a line, to see which went up, which went down and which crossed.',
      drawing: {
        line: 'M28 8V70M76 8V70M28 16L76 24M28 30L76 54',
        accent: 'M28 60L76 14',
        inkFill: boxes([26, 14, 4, 4], [74, 22, 4, 4], [26, 28, 4, 4], [74, 52, 4, 4]),
        accentFill: boxes([25, 57, 6, 6], [73, 11, 6, 6]),
        text: 'M8 16H20M8 30H20M84 24H98M84 54H96',
        name: 'M8 60H20M84 14H98',
      },
    },
  },
};
