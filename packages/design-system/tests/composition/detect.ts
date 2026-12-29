/**
 * What is measured on a generated scene. Runs in the page.
 *
 * Two of the detectors are the ones the repository already trusts, called as they are: the layout
 * invariants from the report package and the control-row check (ADR 0011, 0012). The rest exist because a generated scene can show what a written story cannot: what moves when
 * something changes.
 */

import { inspectLayout } from '../../../design-system-report/reports/layout-invariants';
import { measureControlRows } from '../control-rows';
import type { Check } from './checks';
import { PARTS, valueOf, type Scene } from './vocabulary';
import { find, placed } from './walk';

/** One change to a live prop. */
export interface Change {
  id: string;
  prop: string;
  to: string;
}

export interface Found {
  check: Check;
  /** The scene node it is about, when one can be named. */
  id?: string;
  /** The finding without its scene: the same defect in two scenes has the same key. */
  key: string;
  detail: string;
  /** How far, in CSS pixels, for a check that measures a distance. */
  px?: number;
  change?: Change;
}

/** Drawn that way on purpose. Each is a decision, with the reason. */
const ALLOWED: readonly { check: Check; where: string; reason: string }[] = [
  { check: 'overflow', where: 'filter-bar-label:', reason: 'a hidden label: `pr-1` on top of `sr-only` leaves it 4px wide, over the detector\'s 1px' },
];

const TOLERANCE = 0.5;

export type Rects = Map<string, { left: number; top: number; right: number; bottom: number }>;

export function rects(root: Element): Rects {
  const out: Rects = new Map();
  for (const at of root.querySelectorAll('[data-node]')) {
    const box = at.getBoundingClientRect();
    if (box.width === 0 && box.height === 0) continue;
    out.set(at.getAttribute('data-node')!, { left: box.left, top: box.top + scrollY, right: box.right, bottom: box.bottom + scrollY });
  }
  return out;
}

const partOf = (scene: Scene, id: string | undefined) => (id ? find(scene, id)?.node.part : undefined) ?? 'scene';

/** Mark the rows whose items are all leaves. One holding a card or a column is not a line of controls. */
function markRows(root: Element, scene: Scene): void {
  for (const at of root.querySelectorAll('[data-control-row]')) for (const name of ['data-control-row', 'data-row-name', 'data-row-wraps', 'data-row-mode']) at.removeAttribute(name);
  for (const { node } of placed(scene.root)) {
    if (node.part !== 'inline' && node.part !== 'toolbar') continue;
    const items = Object.values(node.slots).flat();
    if (items.length < 2 || !items.every((item) => PARTS[item.part].kind !== 'block' && (PARTS[item.part].kind !== 'container' || item.part === 'field-action' || item.part === 'cell'))) continue;
    const row = root.querySelector(`[data-node="${node.id}"]`);
    if (!row) continue;
    const align = valueOf(node, 'align');
    if (align === 'start') continue;
    if (align === 'baseline') {
      // Only a line that did not wrap has one baseline to share.
      const boxes = items.map((item) => root.querySelector(`[data-node="${item.id}"]`)!.getBoundingClientRect());
      if (Math.max(...boxes.map((box) => box.top)) >= Math.min(...boxes.map((box) => box.bottom))) continue;
      row.setAttribute('data-row-mode', 'baseline');
    }
    row.setAttribute('data-control-row', 'aligned');
    row.setAttribute('data-row-name', node.id);
    row.setAttribute('data-row-wraps', '');
  }
}

/**
 * `SegmentedControl` beside controls. `CONTROL_SLOTS` does not name it, so `measureControlRows` passes
 * over it, and it is not on the control scale: it is measured here against what is on its line.
 */
function strips(root: Element, scene: Scene): Found[] {
  const height = (id: string) => root.querySelector(`[data-node="${id}"]`)!.getBoundingClientRect().height;
  return placed(scene.root).flatMap(({ node }): Found[] => {
    if (node.part !== 'inline' && node.part !== 'toolbar') return [];
    const items = Object.values(node.slots).flat();
    const strip = items.find((item) => item.part === 'segmented-control');
    const button = items.find((item) => (item.part === 'button' || item.part === 'icon-button') && !item.props.size);
    if (!strip || !button || Math.abs(height(strip.id) - height(button.id)) <= TOLERANCE) return [];
    return [{ check: 'row', id: node.id, key: 'row segmented-control height', detail: `segmented-control ${height(strip.id)}px, button ${height(button.id)}px` }];
  });
}

/**
 * Panels in panels. The edge census counts a button as a frame, which is right for how much is drawn
 * and wrong here: a Card with a button in it is what a Card is for. So controls are left out, and a
 * panel is three visible sides round at least 15,000px², the census's own size for one.
 */
function nested(root: Element, scene: Scene): Found[] {
  const controls = placed(scene.root).filter(({ node }) => PARTS[node.part].kind === 'control').map(({ node }) => `[data-node="${node.id}"]`).join(',');
  const panels = [...root.querySelectorAll<HTMLElement>('#scene *')].filter((at) => {
    if (/^(TD|TH|TR)$/.test(at.tagName) || (controls && at.closest(controls))) return false;
    const box = at.getBoundingClientRect();
    if (box.width * box.height < 15_000) return false;
    const style = getComputedStyle(at);
    return [style.borderTopWidth, style.borderRightWidth, style.borderBottomWidth, style.borderLeftWidth].filter((width) => parseFloat(width) >= 0.5).length >= 3;
  });
  const out = new Map<string, Found>();
  const idOf = (at: Element) => at.closest('[data-node]')?.getAttribute('data-node') ?? undefined;
  for (const at of panels) {
    const outer = panels.filter((panel) => panel !== at && panel.contains(at)).at(-1);
    const id = idOf(at);
    if (!outer || !id || idOf(outer) === id) continue;
    out.set(id, { check: 'nesting', id, key: `nesting ${partOf(scene, id)}`, detail: `${partOf(scene, id)} is a panel in a ${partOf(scene, idOf(outer))}` });
  }
  return [...out.values()];
}

/** A field is as wide as what it is in. Down a column that is right. On a line with room for two, it is the line. */
function alone(root: Element, boxes: Rects, scene: Scene): Found[] {
  return placed(scene.root).flatMap(({ node }): Found[] => {
    const line = boxes.get(node.id);
    // A toolbar's fields are in its leading cluster, and fill that.
    const cluster = (id: string) => root.querySelector(`[data-node="${id}"]`)!.parentElement!.getBoundingClientRect().width;
    const items = node.slots.children ?? [];
    if ((node.part !== 'inline' && node.part !== 'toolbar') || !line || items.length < 2 || line.right - line.left < 480) return [];
    return items.filter((item) => PARTS[item.part].kind === 'control' && boxes.has(item.id)
      && boxes.get(item.id)!.right - boxes.get(item.id)!.left >= cluster(item.id) - 1)
      .map((item) => ({ check: 'alone', id: item.id, key: `alone ${item.part}`, detail: `${item.part} is ${Math.round(cluster(item.id))}px wide, all there is on its ${node.part}` }));
  });
}

async function rows(root: Element, scene: Scene): Promise<Found[]> {
  markRows(root, scene);
  // `measureControlRows` asks a Playwright page to run a function in the browser. This is the browser.
  const here = { evaluate: (run: (arg: unknown) => unknown, arg: unknown) => Promise.resolve(run(arg)) };
  const reports = await measureControlRows(here as unknown as Parameters<typeof measureControlRows>[0]);
  return reports.flatMap((report) => report.findings
    // A mark alone on a wrapped line, and a row with no control in it, are not misalignments.
    .filter((text) => !/sits on no line|no controls measured|fewer than two/.test(text))
    .map((text): Found => {
      const check: Check = report.mode === 'baseline' ? 'baseline' : 'row';
      const kind = check === 'baseline' ? 'baselines' : /heights differ/.test(text) ? 'height' : /type sizes/.test(text) ? 'type' : /own centre/.test(text) ? 'label' : 'centre';
      return { check, id: report.name, key: `${check} ${partOf(scene, report.name)} ${kind}`, detail: text };
    }));
}

/** The space between neighbours down a column, or null when it holds fewer than two. */
function columnGap(boxes: Rects, ids: readonly string[]): number | null {
  const gaps: number[] = [];
  const held = ids.map((id) => boxes.get(id)).filter((box) => box !== undefined).sort((a, b) => a.top - b.top);
  for (let at = 1; at < held.length; at++) {
    const gap = held[at]!.top - held[at - 1]!.bottom;
    if (gap >= -TOLERANCE) gaps.push(gap);
  }
  return gaps.length ? Math.max(...gaps) : null;
}

/** DESIGN.md §10: "There is less space inside a group than between groups". A frame says it another way. */
function rhythm(boxes: Rects, scene: Scene): Found[] {
  const out: Found[] = [];
  for (const { node, parent, slot } of placed(scene.root)) {
    if (node.part !== 'stack' || parent?.part !== 'stack') continue;
    const inner = columnGap(boxes, node.slots.children!.map((child) => child.id));
    const outer = columnGap(boxes, parent.slots[slot]!.map((child) => child.id));
    if (inner === null || outer === null || inner < outer - TOLERANCE) continue;
    const kind = inner > outer + TOLERANCE ? 'inverted' : 'flat';
    out.push({ check: 'rhythm', id: node.id, key: `rhythm ${kind}`, detail: `${Math.round(inner)}px inside the group, ${Math.round(outer)}px between it and its neighbours`, px: inner - outer });
  }
  return out;
}

/** No width at all: what a size container (`@container`) comes to where the layout asks it how wide it is. */
function collapsed(root: Element, scene: Scene): Found[] {
  const out: Found[] = [];
  for (const { node } of placed(scene.root)) {
    const at = root.querySelector<HTMLElement>(`[data-node="${node.id}"]`);
    if (!at?.textContent?.trim() || !at.checkVisibility() || getComputedStyle(at).display.startsWith('inline')) continue;
    const style = getComputedStyle(at);
    const room = at.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
    if (room < 1) out.push({ check: 'collapse', id: node.id, key: `collapse ${node.part}`, detail: `${node.part} has ${Math.round(room)}px for its content` });
  }
  return out;
}

function squeeze(root: Element, scene: Scene): Found[] {
  const out: Found[] = [];
  const range = document.createRange();
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let at = walker.nextNode(); at; at = walker.nextNode()) {
    const text = (at.nodeValue ?? '').trim();
    // Under three words it wraps because of the words, not because of the width.
    if (text.split(/\s+/).length < 3 || !at.parentElement?.checkVisibility()) continue;
    range.selectNodeContents(at);
    const boxes = [...range.getClientRects()].filter((box) => box.width > 1);
    const lines = new Set(boxes.map((box) => Math.round(box.top))).size;
    if (lines < 3 || text.length / lines >= 10) continue;
    const id = at.parentElement.closest('[data-node]')?.getAttribute('data-node') ?? undefined;
    out.push({ check: 'squeeze', id, key: `squeeze ${partOf(scene, id)}`, detail: `"${text.slice(0, 32)}" on ${lines} lines, ${Math.round(text.length / lines)} characters each` });
  }
  return out;
}

/** Everything that can be seen without changing anything. `root` holds one cell, the scene. */
export async function still(root: Element, scene: Scene): Promise<Found[]> {
  const boxes = rects(root);
  const seen = inspectLayout({ nodeAttribute: 'data-node' })
    // Content that has outgrown its box and text that runs past it are one defect, seen from two sides.
    .map((violation) => ({ ...violation, check: (/escape|spill/.test(violation.inv) ? 'overflow' : violation.inv) as Check }))
    .filter((violation) => !ALLOWED.some((allow) => allow.check === violation.check && `${violation.where}:`.startsWith(allow.where)));
  const none = collapsed(root, scene);
  const without = new Set(none.map((found) => found.id));
  // Every box round one that overflows overflows too. The innermost is the one to report.
  const over = new Set(seen.filter((violation) => violation.check === 'overflow').map((violation) => violation.node));
  const innermost = (id: string | undefined) => !placed(id ? find(scene, id)!.node : scene.root).some(({ node }) => node.id !== id && (over.has(node.id) || without.has(node.id)));
  const out: Found[] = [...none];
  for (const violation of seen) {
    if (without.has(violation.node) || (violation.check === 'overflow' && !innermost(violation.node))) continue;
    out.push({ check: violation.check, id: violation.node, key: `${violation.check} ${partOf(scene, violation.node)}`, detail: `${violation.where}: ${violation.detail}` });
  }
  out.push(...(await rows(root, scene)), ...strips(root, scene), ...alone(root, boxes, scene), ...nested(root, scene), ...rhythm(boxes, scene), ...squeeze(root, scene).filter((found) => !without.has(found.id)));
  // The same defect twice in a scene is one finding.
  return [...new Map(out.map((found) => [`${found.key} ${found.id}`, found])).values()];
}

/** What a change to one part moved that is not that part. */
export function shifted(before: Rects, after: Rects, scene: Scene, change: Change): Found[] {
  const changed = find(scene, change.id)!.node;
  const inside = new Set(placed(changed).slice(1).map((at) => at.node.id));
  const above = new Set(placed(scene.root).filter((at) => at.node.id !== change.id && placed(at.node).some((held) => held.node.id === change.id)).map((at) => at.node.id));
  const own = before.get(change.id);
  const worst = new Map<Check, Found>();
  for (const [id, was] of before) {
    const is = after.get(id);
    if (!is || !own || above.has(id)) continue;
    const across = Math.abs(is.left - was.left);
    const down = Math.abs(is.top - was.top);
    const px = Math.max(across, down);
    if (px <= TOLERANCE) continue;
    const onItsLine = was.top < own.bottom - 1 && own.top < was.bottom - 1;
    const check: Check = id === change.id ? 'shift-self' : inside.has(id) ? 'shift-inside' : onItsLine ? 'shift-beside' : 'shift-below';
    if ((worst.get(check)?.px ?? 0) >= px) continue;
    if (check === 'shift-below' && PARTS[changed.part].live![change.prop] === 'grows') continue;
    const { part } = changed;
    worst.set(check, {
      check, id, change, px: Math.round(px * 10) / 10, key: `${check} ${part}.${change.prop}`,
      detail: `${part} ${change.prop} ${valueOf(changed, change.prop)} to ${change.to}: ${partOf(scene, id)} moves ${Math.round(across * 10) / 10}px across and ${Math.round(down * 10) / 10}px down`,
    });
  }
  return [...worst.values()];
}

/**
 * What the other theme moves up or down. Across is not asked: a light ground is set a step heavier
 * (`INK_WEIGHT`), so text is a few pixels wider there by decision. That it wraps differently is news.
 */
export function levelShift(before: Rects, after: Rects, scene: Scene): Found[] {
  for (const [id, was] of before) {
    const is = after.get(id);
    const px = is ? Math.max(Math.abs(is.top - was.top), Math.abs(is.bottom - was.bottom)) : Infinity;
    if (px > TOLERANCE) return [{ check: 'shift-level', id, key: `shift-level ${partOf(scene, id)}`, px, detail: `${partOf(scene, id)} moves ${Math.round(px * 10) / 10}px down` }];
  }
  return [];
}
