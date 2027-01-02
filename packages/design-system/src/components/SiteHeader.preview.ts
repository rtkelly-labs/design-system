import { boxes, type Preview } from '../lib/preview.ts';

export const preview: Preview = {
  reviewed: '9e14be570c80',
  entries: {
    SiteHeader: {
      summary: "A site's banner: brand, navigation and actions. It folds on a narrow screen.",
      drawing: {
        tint: boxes([16, 36, 44, 7], [16, 49, 68, 4], [16, 57, 54, 4]),
        line: boxes([8, 6, 88, 66]),
        box: boxes([8, 6, 88, 18], [72, 10, 19, 10]),
        name: 'M15 15H36',
        text: 'M77 15H86',
      },
    },
  },
};
