import { boxes, type Preview } from '../lib/preview.ts';

export const preview: Preview = {
  reviewed: '889880d150b0',
  entries: {
    ServiceMap: {
      summary: 'Which services call which, laid out from left to right.',
      drawing: {
        line: 'M32 39H40V20H66M40 39V58H66M68 20H72M68 58H72',
        box: boxes([6, 29, 26, 20], [70, 10, 28, 20], [70, 48, 28, 20]),
        fill: 'M70 20l-7 -4v8zM70 58l-7 -4v8z',
        name: 'M12 39H25M76 20H90',
        danger: boxes([70, 48, 28, 20]),
        text: 'M76 58H92',
      },
    },
  },
};
