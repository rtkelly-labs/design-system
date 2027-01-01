import { boxes, type Preview } from '../../lib/preview.ts';

export const preview: Preview = {
  reviewed: 'e897db611424',
  entries: {
    PricingGrid: {
      summary: 'Plans side by side, with their actions level.',
      drawing: {
        box: boxes([8, 8, 26, 62], [39, 8, 26, 62], [70, 8, 26, 62]),
        accent: boxes([39, 8, 26, 62]),
        text: 'M13 16H25M44 16H58M75 16H86M13 39H29M13 46H26M44 39H60M44 46H57M75 39H91M75 46H88',
        title: 'M13 28H23M44 28H58M75 28H90',
        shade: boxes([13, 56, 16, 9], [75, 56, 16, 9]),
        accentFill: boxes([44, 56, 16, 9]),
      },
    },
  },
};
