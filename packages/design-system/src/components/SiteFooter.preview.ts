import { boxes, type Preview } from '../lib/preview.ts';

export const preview: Preview = {
  reviewed: '9a00b7044dc5',
  entries: {
    SiteFooter: {
      summary: 'The foot of a site: who it is, columns of links and a closing strip.',
      drawing: {
        tint: boxes([16, 14, 44, 7], [16, 27, 68, 4], [16, 35, 54, 4]),
        line: boxes([8, 6, 88, 66]),
        box: boxes([8, 54, 88, 18]),
        text: 'M15 63H44M72 63H89',
      },
    },
  },
};
