import { boxes, type Preview } from '../lib/preview.ts';

export const preview: Preview = {
  reviewed: 'a0615f5cd3b8',
  entries: {
    TreeView: {
      summary: 'Things inside things, such as files in folders, opened a branch at a time.',
      drawing: {
        line: 'M8 11L11.5 14.5L15 11M14 20V62M20 24L23.5 27.5L27 24M26 33V49M20 51L24 54.5L20 58M8 65L12 68.5L8 72',
        text: 'M20 13H40M32 26H60M38 39H64M32 54.5H52M20 68.5H44',
        accentFill: boxes([4, 42, 3, 9]),
        shade: boxes([7, 42, 89, 9]),
        name: 'M38 46.5H70',
      },
    },
  },
};
