/**
 * The posts of the blog samples. The copy is sample copy about decisions this
 * design system has made, so nothing here is written in anyone's name.
 */
export interface Post {
  title: string;
  date: string;
  minutes: number;
  summary: string;
  topics: readonly string[];
  /** The posts that have been written. The rest are only listed. */
  href?: string;
}

export const LATEST: Post = {
  title: 'Capitals are a statement or a stamp',
  date: '14 December 2026',
  minutes: 4,
  summary: 'Ninety headings, buttons and labels were in capitals, and none of them was louder than the rest. What was left when each had to say why.',
  topics: ['Typography', 'Design systems'],
  href: '/blog-post/',
};

export const EARLIER: readonly Post[] = [
  {
    title: 'Hide the index, keep the corner',
    date: '2 December 2026',
    minutes: 2,
    summary: 'A header is charged to every screen. One control in a fixed corner is not, as long as each page leaves it somewhere to sit.',
    topics: ['Navigation'],
    href: '/blog-note/',
  },
  {
    title: 'Paper is not a light mode',
    date: '9 November 2026',
    minutes: 5,
    summary: 'The second theme is the same drawing in another material: a glow becomes an ink offset, a scanline becomes a pencil hatch.',
    topics: ['Themes'],
  },
  {
    title: 'Contrast is a gate, not a guideline',
    date: '18 October 2026',
    minutes: 7,
    summary: 'Every text and ground pair is measured on every build, in both themes, and a pair that falls short does not ship.',
    topics: ['Accessibility', 'Tooling'],
  },
];
