import type { ChapterId } from '../../design-system/src/stories/tour';

/**
 * The tour's sheets, which follow the compendium's contents. The chapters and their order are the design system's
 * (`src/stories/tour/chapters.tsx`); only where a sheet ends is decided here. A test holds the two
 * together, and the strict overflow check fails a sheet that holds too much.
 */
export const TOUR_SHEETS: readonly (readonly ChapterId[])[] = [
  ['Levels', 'Surfaces'],
  ['Roles', 'Hues', 'Contrast', 'Form'],
  ['Emphasis', 'Type', 'Steps', 'State'],
  ['Media', 'Ansi', 'Graphic'],
];
