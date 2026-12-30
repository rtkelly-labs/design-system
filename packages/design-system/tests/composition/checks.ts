/** What each check asks. */
export const CHECKS = {
  collapse: 'a part with something to say is given no width',
  overflow: 'content runs past the box that holds it',
  truncation: 'text is cut with an ellipsis or a line clamp',
  overlap: 'two things are drawn over each other',
  alone: 'a field on a line takes the whole of it, so there is no line',
  row: 'controls on one line differ in height, centre or type size',
  baseline: 'words on one line do not share a baseline',
  nesting: 'a panel is drawn inside a panel',
  rhythm: 'things in a group are as far apart as the groups are, or further',
  squeeze: 'text wraps to three lines or more of under ten characters',
  'shift-beside': 'a change in one part moves something on its line',
  'shift-self': 'a part moves when it changes, away from the pointer that changed it',
  'shift-inside': 'a change in a container moves what it holds',
  'shift-below': 'a part that says as much as before pushes down what follows it',
  'shift-level': 'changing the theme moves something up or down',
  throws: 'the scene does not render',
} as const;
export type Check = keyof typeof CHECKS;
