import { boxes, type Preview } from '../../lib/preview.ts';

export const preview: Preview = {
  reviewed: 'ad444b02d65f',
  entries: {
    CodeView: {
      summary: 'Source code to read, with lines picked out and what was found said under them.',
      drawing: {
        box: boxes([6, 6, 92, 66]),
        shade: boxes([6, 36, 92, 24]),
        line: 'M22 6V72',
        text: 'M11 15H17M11 24H17M11 33H17M11 44H17M11 66H17M28 15H60M34 24H78M34 33H66M34 44H46M28 66H52',
        danger: 'M50 44H78',
        dangerFill: boxes([6, 36, 3, 24], [28, 52, 44, 3]),
      },
    },
  },
};
