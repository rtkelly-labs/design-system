import { boxes, type Preview } from '../../lib/preview.ts';

export const preview: Preview = {
  reviewed: 'c89029e7434b',
  entries: {
    PullRequest: {
      summary: 'A pull request page: its state, its checks and its changes.',
      drawing: {
        title: 'M8 10H78',
        box: boxes([8, 18, 16, 8], [8, 32, 88, 22]),
        accent: `${boxes([8, 18, 16, 8])}M12 22H20`,
        name: 'M30 22H42',
        text: 'M46 22H76M17 45H60M8 62H24M31 62H44M51 62H70',
        dangerFill: boxes([8, 32, 3, 22]),
        danger: 'M17 39H48',
        success: 'M67 45H88',
        line: 'M8 69H96',
      },
    },
  },
};
