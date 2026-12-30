/** A fixed word as a label: `critical` is `Critical`. For the system's own vocabularies, never for a name that comes from data. */
export const sentence = (word: string): string => word.charAt(0).toUpperCase() + word.slice(1);
