export interface Talk {
  /** On a twenty-four hour clock. */
  hour: number;
  title: string;
  speaker: string;
}

/** One talk an hour, from the innermost ring out. */
export const TALKS: readonly Talk[] = [
  { hour: 9, title: 'Start with the empty page', speaker: 'Ines Okafor' },
  { hour: 10, title: 'One button, forty teams', speaker: 'Tomasz Reyes' },
  { hour: 11, title: 'The first bad night', speaker: 'Priya Lindqvist' },
  { hour: 12, title: 'Colour that means something', speaker: 'Marcus Adeyemi' },
  { hour: 13, title: 'Tests that read like a story', speaker: 'Hana Whitlock' },
  { hour: 14, title: 'Quiet alerts', speaker: 'Joao Fairburn' },
  { hour: 15, title: 'Type at the size of a door', speaker: 'Leila Brandt' },
  { hour: 16, title: 'Deleting the old one', speaker: 'Sam Oyelaran' },
  { hour: 17, title: 'What we stopped measuring', speaker: 'Noor Castellan' },
];

export const talkId = (hour: number) => `talk-${hour}`;
/** The hour as the clock face has it: 9am, 12pm, 5pm. */
export const spoken = (hour: number) => `${hour % 12 || 12}${hour < 12 ? 'am' : 'pm'}`;
