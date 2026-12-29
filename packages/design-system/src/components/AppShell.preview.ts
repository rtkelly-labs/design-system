import { boxes, type Preview } from '../lib/preview.ts';

export const preview: Preview = {
  reviewed: '8c11410fad0c',
  entries: {
    AppShell: {
      summary: "An application's frame: navigation down the side, a bar across the top, and the page.",
      drawing: {
        box: boxes([8, 8, 88, 62]),
        line: 'M8 20H96M30 20V70',
        name: 'M13 14H34',
        accentFill: boxes([78, 11, 14, 6]),
        accent: 'M13 28H25',
        text: 'M13 37H26M13 46H23M13 55H25',
        shade: boxes([35, 25, 56, 16], [35, 46, 26, 19], [65, 46, 26, 19]),
      },
    },
  },
};
