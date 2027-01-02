import { boxes, type Preview } from '../../lib/preview.ts';

export const preview: Preview = {
  reviewed: '749a606be837',
  entries: {
    ObservabilityConsole: {
      summary: 'An operations console: latency, alerts, logs and traces on one time range.',
      drawing: {
        box: boxes([8, 7, 9, 7], [21, 7, 32, 7], [8, 32, 42, 14], [54, 32, 42, 14], [8, 50, 88, 22]),
        accentFill: boxes([29, 7, 8, 7]),
        line: 'M8 18H96',
        title: 'M8 25.5H40',
        name: 'M14 39H26M60 39H72',
        danger: 'M32 39H44',
        success: 'M78 39H90',
        accent: 'M14 66L30 64L44 65L54 55L66 62L90 64',
      },
    },
  },
};
