import { boxes, type Preview } from '../lib/preview.ts';

export const preview: Preview = {
  reviewed: '17b028b40b90',
  entries: {
    Terminal: {
      summary: "A tool's terminal: each command, what it printed and how it ended.",
      drawing: {
        box: boxes([8, 10, 88, 58]),
        accent: 'M15 19L20 23L15 27M15 43L20 47L15 51',
        name: 'M26 23H56M26 47H50',
        text: 'M15 34H60',
        danger: 'M56 47H68M15 58H74',
      },
    },
  },
};
