import type { ChapterId } from '../../design-system/src/stories/tour';

/**
 * The tour's sheets, which open the compendium. The chapters and their order are the design system's
 * (`src/stories/tour/chapters.tsx`); only where a sheet ends is decided here. A test holds the two
 * together, and the strict overflow check fails a sheet that holds too much.
 */
export const TOUR_SHEETS: readonly (readonly ChapterId[])[] = [
  ['Levels', 'Surfaces'],
  ['Roles', 'Hues', 'Contrast', 'Form'],
  ['Emphasis', 'Type', 'Steps', 'State'],
  ['Media', 'Ansi', 'Graphic'],
];

/** Every sheet that is neither an index nor a plate: the tour, and the typefaces (compendium.faces.tsx). */
export const FRONT_SHEETS = TOUR_SHEETS.length + 1;
