import { boxes, type Preview } from '../lib/preview.ts';

export const preview: Preview = {
  reviewed: '189a30d85bad',
  entries: {
    TelemetryGauge: {
      summary: 'A gauge with its label, state and reading in one strip.',
      drawing: {
        box: boxes([6, 28, 92, 22]),
        successFill: boxes([10, 32, 24, 14], [61, 35, 16, 8]),
        onFill: 'M15 39H29',
        name: 'M39 39H52',
        line: 'M60 33H57V45H60M90 33H93V45H90',
        shade: boxes([79, 35, 10, 8]),
      },
    },
  },
};
