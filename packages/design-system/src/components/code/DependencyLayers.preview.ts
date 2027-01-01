import { boxes, type Preview } from '../../lib/preview.ts';

export const preview: Preview = {
  reviewed: '938b1fc7c733',
  entries: {
    DependencyLayers: {
      summary: 'Layers in order, and only the links that break their rule.',
      drawing: {
        box: boxes([8, 6, 54, 16], [8, 31, 54, 16], [8, 56, 54, 16]),
        name: 'M14 14H32M14 39H36M14 64H30',
        text: 'M48 14H56M48 39H56M48 64H56',
        line: 'M18 22V30M15 27L18 30L21 27M18 47V55M15 52L18 55L21 52',
        danger: 'M62 39H74V14H64M68 10L64 14L68 18M80 22H96M80 30H92',
      },
    },
  },
};
