import { boxes, type Preview } from '../lib/preview.ts';

export const preview: Preview = {
  reviewed: '6d4c602da436',
  entries: {
    StatusPage: {
      summary: 'A whole page for one system state, such as offline, maintenance or no access.',
      drawing: {
        box: boxes([10, 10, 84, 58]),
        text: 'M43 20H36V26H43V33H36M49 20H56V33H49ZM62 20H69V33H62M63 26H69M28 48H76',
        name: 'M26 41H78',
        accentFill: boxes([38, 54, 28, 9]),
      },
    },
    NotFoundPage: {
      summary: 'The 404 page, with its words already written.',
      drawing: {
        line: 'M8 17H96',
        name: 'M8 10H26M34 51H70',
        box: boxes([16, 23, 72, 47]),
        text: 'M36 30V37H43M43 30V43M49 30H56V43H49ZM62 30V37H69M69 30V43',
        accentFill: boxes([41, 57, 22, 9]),
      },
    },
    ServerErrorPage: {
      summary: 'The 500 page, with its words already written.',
      drawing: {
        box: boxes([10, 10, 84, 58]),
        text: 'M43 20H36V26H43V33H36M49 20H56V33H49ZM62 20H69V33H62Z',
        name: 'M30 43H74',
        accentFill: boxes([40, 52, 24, 10]),
      },
    },
  },
};
