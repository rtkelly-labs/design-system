import { boxes, type Preview } from '../lib/preview.ts';

export const preview: Preview = {
  reviewed: 'c313516d7437',
  entries: {
    A11ySettings: {
      summary: "The theme and the reader's settings for colour, contrast, motion, text, density and target size, as a panel for a page.",
      drawing: {
        name: 'M8 17H26M8 39H30M8 61H24',
        box: boxes([42, 10, 54, 14], [54, 32, 42, 14], [54, 54, 42, 14]),
        inkFill: boxes([42, 10, 18, 14], [54, 32, 14, 14], [54, 54, 14, 14]),
        text: 'M65 17H74M82 17H91M73 39H79M86 39H92M73 61H79M86 61H92',
      },
    },
    A11yMenu: {
      summary: "The theme and the reader's accessibility settings, opened from a button in the header.",
      drawing: {
        box: boxes([82, 6, 14, 14], [18, 24, 78, 46], [58, 42, 32, 9], [58, 56, 32, 9]),
        line: 'M89 11V16M85.5 11.5H92.5M89 14L87 18M89 14L91 18M18 37H96',
        name: 'M25 31H50',
        text: 'M25 46.5H44M25 60.5H48',
        inkFill: boxes([58, 42, 11, 9], [58, 56, 11, 9]),
      },
    },
    DisplayPanel: {
      summary: 'The same settings behind a button of your own, with yours above them. A dialog on a phone, and a change can be undone.',
      drawing: {
        box: boxes([66, 6, 30, 12], [18, 24, 78, 46], [58, 32, 32, 9], [58, 54, 32, 9]),
        line: 'M18 47.5H96',
        name: 'M72 12H90',
        text: 'M25 36.5H44M25 58.5H48',
        inkFill: boxes([58, 32, 11, 9], [58, 54, 11, 9]),
      },
    },
  },
};
