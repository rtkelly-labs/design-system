/** The page the runner drives. It draws one scene at a time and hands back what was found on it. */

import { Component, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { PARTS, valueOf, type PartName, type Scene } from '../vocabulary';
import { levelShift, rects, shifted, still, type Change, type Found } from '../detect';
import { copy, describe, find, pick, placed, seeded, shrink, walk } from '../walk';
import { RULES, settle, type Rule, type RuleId } from '../rules';
import { Drawn, mark } from './registry';

let threw: string | null = null;
class Catch extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  override componentDidCatch(error: Error) { threw = error.message; }
  override render() { return this.state.failed ? null : this.props.children; }
}

const host = document.getElementById('root')!;
const root = createRoot(host);
let drawn = 0;

const frame = () => new Promise<void>((done) => { requestAnimationFrame(() => { done(); }); });

/** `again` keeps the mounted tree, so a change is an update and not a new page. */
async function draw(scene: Scene, again = false): Promise<Element> {
  if (!again) { drawn += 1; threw = null; }
  flushSync(() => {
    root.render(
      <Catch key={drawn}>
        <div id="scene" className="bg-surface-base p-4 text-content-primary" data-component="scene" data-state="walk" data-rung="any">
          <div style={{ width: scene.pane === 'full' ? undefined : `${scene.pane}px` }}><Drawn node={scene.root} /></div>
        </div>
      </Catch>,
    );
  });
  // Two frames: one for effects that measure, and one for what they then set.
  await frame();
  await frame();
  mark(host);
  return host;
}

const level = (name: 'slate' | 'sketch') => { document.documentElement.setAttribute('data-theme', name); };

const changesOf = (scene: Scene): Change[] => placed(scene.root).flatMap(({ node }) => Object.keys(PARTS[node.part].live ?? {}).flatMap((prop) =>
  PARTS[node.part].props[prop]!.filter((to) => to !== valueOf(node, prop)).map((to) => ({ id: node.id, prop, to }))));

async function look(scene: Scene, changes: readonly Change[], levels: boolean): Promise<Found[]> {
  const at = await draw(scene);
  if (threw !== null) return [{ check: 'throws', key: `throws ${threw}`, detail: threw }];
  const out = await still(at, scene);
  const before = rects(at);
  if (levels) {
    level('sketch');
    await frame();
    out.push(...levelShift(before, rects(at), scene));
    level('slate');
  }
  for (const change of changes) {
    const next = copy(scene);
    find(next, change.id)!.node.props[change.prop] = change.to;
    await draw(next, true);
    out.push(...shifted(before, rects(at), scene, change));
    await draw(scene, true);
  }
  return out;
}

const compose = {
  /** Walk a seed, looking at every step. Two changes are tried on each, drawn from the seed too. */
  async walk(seed: number, steps: number) {
    const random = seeded(seed ^ 0x5bd1e995);
    const out = [];
    for (const { edit, scene } of walk(seed, steps)) {
      const all = changesOf(scene);
      const changes = [0, 1].flatMap(() => (all.length ? all.splice(Math.floor(random() * all.length), 1) : []));
      out.push({ edit, scene, nodes: placed(scene.root).length, changes, found: await look(scene, changes, true) });
    }
    return out;
  },

  /** The smallest scene with this finding. */
  async shrink(scene: Scene, found: Found) {
    const change = found.change;
    const small = await shrink(scene, async (candidate) => {
      if (change) {
        // The part that changes has to be there, and still have something to change from.
        const at = find(candidate, change.id)?.node;
        if (!at || !(change.prop in PARTS[at.part].props) || valueOf(at, change.prop) === change.to) return false;
      }
      return (await look(candidate, change ? [change] : [], found.check === 'shift-level')).some((one) => one.key === found.key);
    });
    const detail = (await look(small, change ? [change] : [], found.check === 'shift-level')).find((one) => one.key === found.key)?.detail;
    return { scene: small, line: `${small.pane === 'full' ? '' : `${small.pane}px pane: `}${describe(small.root)}`, detail };
  },

  /**
   * The least width a part can be given before something on it goes wrong, to the nearest 8px, or
   * null when even 1200px is not enough.
   */
  async room(part: PartName, props: Record<string, string> = {}) {
    const fits = async (width: number) => {
      const slots = Object.fromEntries(Object.keys(PARTS[part].slots ?? {}).map((slot) => [slot, []]));
      const scene: Scene = { pane: `${width}`, root: { id: 'a', part: 'stack', props: {}, slots: { children: [{ id: 'b', part, props, slots }] } } };
      return (await look(scene, [], false)).length === 0;
    };
    let [low, high] = [40, 1200];
    if (!(await fits(high))) return null;
    if (await fits(low)) return low;
    while (high - low > 8) {
      const middle = Math.round((low + high) / 16) * 8;
      if (await fits(middle)) high = middle; else low = middle;
    }
    return high;
  },

  /**
   * Try a rule on a scene that breaks it: what it claims to prevent, at each place it is broken, before
   * and after that place is repaired. The scene keeps every other rule before and after, so what is
   * left to see is this one's. `fresh` is what the repair brought that was not there.
   */
  async trial(scene: Scene, id: RuleId) {
    const rule: Rule = RULES[id];
    const sites = rule.breaks(scene);
    const watched = (next: Scene) => changesOf(next).filter((change) => rule.watches?.includes(`${find(next, change.id)!.node.part}.${change.prop}`));
    const mended = copy(scene);
    for (const site of sites) if (find(mended, site)) rule.repair(mended, site);
    const repaired = settle(mended, id);
    const before = await look(scene, watched(scene), false);
    const after = await look(repaired, watched(repaired), false);
    const within = (next: Scene, site: string, found: readonly Found[]) => {
      const at = find(next, site);
      const ids = new Set(at ? placed(at.node).map((one) => one.node.id) : []);
      // A finding with no node, such as the depth of frames, is about the whole scene.
      return found.filter((one) => rule.prevents.test(one.key) && (one.id === undefined || ids.has(one.change?.id ?? one.id)));
    };
    const known = new Set(before.map((one) => one.key));
    return {
      sites: sites.map((site) => {
        const had = within(scene, site, before).length;
        const left = within(repaired, site, after);
        return { had, left: left.length, still: had ? [...new Set(left.map((one) => one.detail.replace(/\d+(\.\d+)?/g, 'N')))] : [] };
      }),
      fresh: [...new Set(after.map((one) => one.key))].filter((key) => !known.has(key)),
    };
  },

  /** The scene as it was drawn and with every rule kept, both looked at the same way. */
  async kept(scene: Scene) {
    const next = settle(scene);
    const keys = async (one: Scene) => [...new Set((await look(one, changesOf(one), false)).map((found) => found.key))];
    return { before: await keys(scene), after: await keys(next) };
  },

  /** Is this finding on this scene? */
  async has(scene: Scene, key: string, change?: Change) {
    return (await look(scene, change ? [change] : [], key.startsWith('shift-level'))).some((found) => found.key === key);
  },

  /** For a picture. */
  async show(scene: Scene, change?: Change) {
    await draw(scene);
    if (change) {
      const next = copy(scene);
      find(next, change.id)!.node.props[change.prop] = change.to;
      await draw(next, true);
    }
  },
};

export type Compose = typeof compose;
declare global { interface Window { compose: Compose } }
// Every face now. One fetched when a scene first needs it moves that scene's text while it is measured,
// and then what is found depends on which page drew what before.
await Promise.all([...document.fonts].map((face) => face.load()));
window.compose = compose;
