import { boxes, type Preview } from '../lib/preview.ts';

export const preview: Preview = {
  reviewed: '26c61af18279',
  entries: {
    WaterfallChart: {
      summary: 'Why a total changed: each step starts where the one before it ended.',
      drawing: {
        text: 'M4 12H22M4 26H18M4 40H24M4 54H20M4 68H22',
        inkFill: boxes([30, 7, 42, 10], [30, 63, 46, 10]),
        line: 'M72 17V21M88 31V35M76 59V63',
        accentFill: boxes([72, 21, 16, 10]),
        accent: 'M82 35H88V45H82ZM76 49H82V59H76Z',
      },
    },
  },
};
