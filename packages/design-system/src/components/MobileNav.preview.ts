import { boxes, type Preview } from '../lib/preview.ts';

export const preview: Preview = {
  reviewed: '76ddb693fa90',
  entries: {
    MobileNav: {
      summary: "A site's navigation on a narrow screen: a button that opens it in a drawer.",
      drawing: {
        tint: boxes([56, 8, 40, 62]),
        box: boxes([8, 8, 48, 62]),
        name: 'M14 16H32',
        line: 'M8 24H56M46 13L51 18M51 13L46 18',
        shade: boxes([8, 29, 48, 11]),
        accentFill: boxes([8, 29, 3, 11]),
        accent: 'M16 34.5H34',
        text: 'M16 47H40M16 58H36',
      },
    },
  },
};
