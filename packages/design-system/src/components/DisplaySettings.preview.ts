import { boxes, type Preview } from '../lib/preview.ts';

export const preview: Preview = {
  reviewed: '8ebe7d01690f',
  entries: {
    DisplaySettings: {
      summary: "A page of every reader's setting: the look, accessibility beside a live sample, and pages with their own settings.",
      drawing: {
        line: 'M8 9H96M8 37H96M8 65H96',
        name: 'M8 5H34M8 33H38M8 61H48',
        box: boxes([70, 14, 26, 8], [70, 25, 26, 8], [30, 42, 22, 8], [58, 42, 38, 18]),
        text: 'M8 18H28M8 29H24M8 46H22M63 48H86M63 54H80M8 72H40',
        inkFill: boxes([70, 14, 9, 8], [79, 25, 8, 8], [30, 42, 8, 8]),
      },
    },
  },
};
