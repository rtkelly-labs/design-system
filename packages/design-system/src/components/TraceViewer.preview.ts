import { boxes, type Preview } from '../lib/preview.ts';

export const preview: Preview = {
  reviewed: '1fd778ffc912',
  entries: {
    TraceViewer: {
      summary: 'One trace: a summary, its spans over time, and the detail of the selected span.',
      drawing: {
        box: boxes([8, 7, 88, 64], [13, 50, 78, 16]),
        line: 'M8 18H96',
        name: 'M14 12.5H38M18 55H36',
        text: 'M72 12.5H90M14 25H28M18 34H32M18 43H30M18 61H60',
        dangerFill: boxes([40, 22, 50, 6], [66, 40, 24, 6]),
        accentFill: boxes([44, 31, 22, 6]),
      },
    },
  },
};
