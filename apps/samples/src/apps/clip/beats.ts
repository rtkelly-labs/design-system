import { AT } from '@/posts/countdown/timing';

/** The moments of the countdown worth stopping on: where each is, what happens, and the rule it follows. */
export const BEATS = [
  {
    at: 50,
    title: 'The count runs',
    rule: 'Show the thing you are counting. Each step of the number is a real background, cut hard to the next, and the clip starts already moving.',
  },
  {
    at: AT.counted + 14,
    title: 'Forty holds',
    rule: 'Hold before the change. After fourteen quick cuts nothing happens for two thirds of a second, and that is when the number is read.',
  },
  {
    at: AT.squares + 6,
    title: 'Squares cover the frame',
    rule: 'A change of scene is a drawing and not a fade. The squares swell out from the board, meet, and shrink the same way to uncover what is next.',
  },
  {
    at: AT.accents + 1,
    title: 'The board is pressed',
    rule: 'An offset shadow is a distance, so it can be used up. The board moves into its shadow as the number turns, and comes back.',
  },
  {
    at: AT.accents + 22,
    title: 'The spiral slows down',
    rule: 'Arrive on a long tail. It comes in fast and takes longer and longer to stop, in held poses, and then it stays still.',
  },
  {
    at: AT.surfaces - 1,
    title: 'Through one arm',
    rule: 'Join two scenes by something they share. The arm the camera goes into and the top of the cube it comes out of are the same colour.',
  },
  {
    at: AT.line + 24,
    title: 'The line crosses',
    rule: 'Let the picture make the argument. The words say two surfaces, and the line draws one scene on both of them at once.',
  },
  {
    at: AT.end - 1,
    title: 'One system',
    rule: 'End on something still for two seconds. The last frame is also the image, so everything has to be in it.',
  },
] as const;
