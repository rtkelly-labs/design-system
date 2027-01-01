import { boxes, type Preview } from '../lib/preview.ts';

export const preview: Preview = {
  reviewed: 'f70da075a84a',
  entries: {
    MetadataGrid: {
      summary: "An article's date, reading time, series and topics in one row.",
      drawing: {
        box: boxes([6, 25, 92, 28], [79, 41, 13, 7]),
        line: 'M29 25V53M52 25V53M75 25V53',
        text: 'M11 33H21M34 33H45M57 33H69M80 33H90',
        name: 'M11 45H24',
        accent: 'M34 45H46',
        secondary: 'M57 45H70',
      },
    },
  },
};
