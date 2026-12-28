/** The day has three strands, each with one accent. */
export const STRANDS = [
  { name: 'Draw', lede: 'How it looks, and who decides', dot: 'bg-accent-primary' },
  { name: 'Build', lede: 'How it is made, and kept', dot: 'bg-accent-secondary' },
  { name: 'Run', lede: 'What happens after it ships', dot: 'bg-accent-tertiary' },
] as const;

export interface Talk {
  /** On a twenty-four hour clock. */
  hour: number;
  strand: 0 | 1 | 2;
  title: string;
  speaker: string;
  about: string;
}

/** One talk an hour. The strands take turns, so the rings do too. */
export const TALKS: readonly Talk[] = [
  { hour: 9, strand: 0, title: 'Start with the empty page', speaker: 'Ines Okafor', about: 'What to draw first when nothing has been decided.' },
  { hour: 10, strand: 1, title: 'One button, forty teams', speaker: 'Tomasz Reyes', about: 'Changing a part that everybody already uses.' },
  { hour: 11, strand: 2, title: 'The first bad night', speaker: 'Priya Lindqvist', about: 'An outage told by the three people who were awake.' },
  { hour: 12, strand: 0, title: 'Colour that means something', speaker: 'Marcus Adeyemi', about: 'Giving each colour a job, then holding it to it.' },
  { hour: 13, strand: 1, title: 'Tests that read like a story', speaker: 'Hana Whitlock', about: 'Checks that a new starter can follow.' },
  { hour: 14, strand: 2, title: 'Quiet alerts', speaker: 'Joao Fairburn', about: 'Going from ninety messages a day to four.' },
  { hour: 15, strand: 0, title: 'Type at the size of a door', speaker: 'Leila Brandt', about: 'What changes when the letters are taller than you are.' },
  { hour: 16, strand: 1, title: 'Deleting the old one', speaker: 'Sam Oyelaran', about: 'The last mile of moving to something new.' },
  { hour: 17, strand: 2, title: 'What we stopped measuring', speaker: 'Noor Castellan', about: 'Six numbers that nobody missed.' },
];

/** The rest of the clock face, between the last talk and the first. */
export const AROUND: Record<number, string> = {
  6: 'Food and drink, until eight',
  7: 'Food and drink, until eight',
  8: 'Doors open, with coffee',
};

export const clock = (hour: number) => `${hour}:00`;
/** Which mark on a twelve hour face an hour stands at. Twelve is 0. */
export const onFace = (hour: number) => hour % 12;
