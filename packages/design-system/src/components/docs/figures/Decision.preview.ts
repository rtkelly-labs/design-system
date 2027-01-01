import { boxes, type Preview } from '../../../lib/preview.ts';

export const preview: Preview = {
  reviewed: 'fc3d9f22b003',
  entries: {
    Decision: {
      summary: 'A choice laid out as options with their costs, and the one recommended.',
      drawing: {
        box: boxes([8, 8, 88, 62]),
        warning: boxes([8, 8, 88, 62]),
        name: 'M15 17H62M15 35H28M58 35H70',
        line: 'M8 26H96M52 26V58M8 58H96',
        shade: boxes([52, 26, 44, 32]),
        text: 'M15 44H44M15 51H36M58 44H88M58 51H78M15 64H62',
        success: boxes([76, 31, 15, 7]),
      },
    },
  },
};
