import { boxes, type Preview } from '../lib/preview.ts';

export const preview: Preview = {
  reviewed: '34f2f6087817',
  entries: {
    IncidentTimeline: {
      summary: 'What happened in an incident, in order, with the time between events.',
      drawing: {
        line: 'M20 8V70',
        dangerFill: boxes([15, 11, 10, 10]),
        fill: boxes([15, 34, 10, 10], [15, 57, 10, 10]),
        name: 'M34 13H62M34 36H56M34 59H66',
        text: 'M34 21H88M34 44H80M34 67H84',
      },
    },
  },
};
