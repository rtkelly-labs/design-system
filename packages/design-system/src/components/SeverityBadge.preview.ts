import { boxes, type Preview } from '../lib/preview.ts';

export const preview: Preview = {
  reviewed: '3c63767a2b03',
  entries: {
    SeverityBadge: {
      summary: 'A log level, alert state or severity, always in the same colour.',
      drawing: {
        box: boxes([8, 21, 26, 15], [39, 21, 26, 15], [70, 21, 26, 15]),
        text: 'M14 28.5H28M45 28.5H59',
        accent: `${boxes([70, 21, 26, 15])}M77 28.5H89`,
        warningFill: boxes([8, 42, 26, 15]),
        dangerFill: boxes([39, 42, 26, 15], [70, 42, 26, 15]),
        onFill: 'M14 49.5H28M45 49.5H59M76 49.5H90',
      },
    },
  },
};
