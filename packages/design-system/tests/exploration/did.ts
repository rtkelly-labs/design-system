import { extract } from '@antithesishq/bombadil/browser';

/**
 * The last action: `key 27`, `Click`, `TypeText`. In a file of its own because everything a
 * specification exports has to be a property or an action.
 */
export const did = extract(({ lastAction }) => {
  if (lastAction === null) return 'nothing';
  if (typeof lastAction === 'string') return lastAction;
  if ('PressKey' in lastAction) return `key ${lastAction.PressKey.code}`;
  return Object.keys(lastAction)[0] ?? 'nothing';
});
