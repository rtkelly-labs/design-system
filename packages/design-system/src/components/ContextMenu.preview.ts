import { boxes, type Preview } from '../lib/preview.ts';

export const preview: Preview = {
  reviewed: 'b54182a40c3d',
  entries: {
    ContextMenu: {
      summary: 'A menu for the thing under the pointer, opened with a right click or a long press.',
      drawing: {
        line: 'M8 12H96M8 26H96M8 40H96M8 54H96',
        text: 'M12 19H34M52 19H66M12 33H28M12 47H26M47 49H74',
        box: boxes([40, 31, 50, 38]),
        shade: boxes([8, 26, 88, 14]),
        accent: boxes([40, 31, 50, 38]),
        name: 'M47 39H64',
        danger: 'M47 61H68',
      },
    },
  },
};
