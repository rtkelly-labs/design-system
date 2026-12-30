/**
 * Commits laid out as a graph: a row for each commit, newest first, and a lane for each line of
 * history. Plain data in and out — no React, no DOM and no pixels — so a page, a static report and
 * a port to another language can all draw the same picture from it.
 */

/** One commit, or anything else that sits on a parent: a pull request in a stack is the same shape. */
export interface CommitGraphInput {
  /** Unique in the list. A later repeat of the same id is dropped. */
  id: string;
  /** What it sits on, first parent first. Omitted or empty for a root. */
  parents?: readonly string[];
}

/** One line of history, where it crosses a row. */
export interface CommitGraphLine {
  lane: number;
  /** It leads to a commit that is not in the list, so it runs off the end. */
  open: boolean;
}

export interface CommitGraphRow<T extends CommitGraphInput> {
  commit: T;
  /** The lane the commit itself is in. */
  lane: number;
  /** Lines from above that end at this commit. */
  into: CommitGraphLine[];
  /** Lines that pass it without touching it. */
  through: CommitGraphLine[];
  /** Ids of the parents it has a line to, first parent first. One that a cycle puts above it has none. */
  parents: string[];
  /** Lines that leave it for its parents. One can share a lane with a line in `through`. */
  out: CommitGraphLine[];
}

export interface CommitGraphLayout<T extends CommitGraphInput> {
  rows: CommitGraphRow<T>[];
  /** How many lanes wide the graph is. */
  lanes: number;
}

export interface CommitGraphOptions {
  /**
   * The newest commit of the main line. It and its first parents keep lane 0, so branches leave to
   * the right of them even when a branch has the newest commit. Ignored if it is not in the list.
   */
  trunk?: string;
}

/** Positions, taken lowest first: a binary heap, so a list in any order is sorted without searching it again for each commit. */
class Earliest {
  private readonly heap: number[] = [];

  add(value: number): void {
    const { heap } = this;
    let at = heap.push(value) - 1;
    while (at > 0) {
      const above = (at - 1) >> 1;
      if (heap[above]! <= value) break;
      heap[at] = heap[above]!;
      at = above;
    }
    heap[at] = value;
  }

  take(): number | undefined {
    const { heap } = this;
    const first = heap[0];
    const value = heap.pop();
    if (value === undefined || heap.length === 0) return first;
    let at = 0;
    for (let below = 1; below < heap.length; below = 2 * at + 1) {
      if (below + 1 < heap.length && heap[below + 1]! < heap[below]!) below += 1;
      if (heap[below]! >= value) break;
      heap[at] = heap[below]!;
      at = below;
    }
    heap[at] = value;
    return first;
  }
}

/** The commits children first, otherwise in the order given. A cycle cannot be ordered, so what is left of one goes last. */
function childrenFirst<T extends CommitGraphInput>(commits: readonly T[]): T[] {
  const position = new Map<string, number>();
  const unique = commits.filter((commit) => !position.has(commit.id) && position.set(commit.id, position.size));
  const children = unique.map(() => 0);
  const parentsOf = unique.map((commit) => [...new Set(commit.parents)].flatMap((id) => position.get(id) ?? []));
  for (const parent of parentsOf.flat()) children[parent]! += 1;

  const done = unique.map(() => false);
  const order: T[] = [];
  const ready = new Earliest();
  children.forEach((count, index) => { if (count === 0) ready.add(index); });
  for (let at = ready.take(); at !== undefined; at = ready.take()) {
    done[at] = true;
    order.push(unique[at]!);
    for (const parent of parentsOf[at]!) {
      children[parent]! -= 1;
      if (children[parent] === 0) ready.add(parent);
    }
  }
  return [...order, ...unique.filter((_, index) => !done[index])];
}

/**
 * Give every commit a row and a lane, and say which lines cross each row.
 *
 * A commit takes the leftmost lane that was leading to it, or the first free one if nothing was.
 * Its first parent carries on in that lane. Each other parent joins the lane already leading to it,
 * or opens one. A lane is free again once the commit it led to is reached.
 *
 * Deterministic: the same commits always land in the same places.
 */
export function layoutCommitGraph<T extends CommitGraphInput>(commits: readonly T[], options: CommitGraphOptions = {}): CommitGraphLayout<T> {
  const order = childrenFirst(commits);
  const rowOf = new Map(order.map((commit, row) => [commit.id, row]));

  /** The commit each lane leads to. `held` keeps lane 0 for the trunk before there is a line to draw in it. */
  const lanes: ({ id: string; held?: boolean } | undefined)[] = [];
  if (options.trunk !== undefined && rowOf.has(options.trunk)) lanes[0] = { id: options.trunk, held: true };
  const free = () => {
    const gap = Array.from(lanes).findIndex((lane) => !lane);
    return gap === -1 ? lanes.length : gap;
  };
  const line = (lane: number): CommitGraphLine => ({ lane, open: !rowOf.has(lanes[lane]!.id) });

  let width = 0;
  const rows = order.map((commit, row): CommitGraphRow<T> => {
    const taken = Array.from(lanes.keys()).filter((lane) => lanes[lane]);
    const leading = taken.filter((lane) => lanes[lane]!.id === commit.id);
    const lane = leading[0] ?? free();
    const into = leading.filter((at) => !lanes[at]!.held).map(line);
    const through = taken.filter((at) => lanes[at]!.id !== commit.id && !lanes[at]!.held).map(line);
    for (const at of leading) lanes[at] = undefined;

    const out: CommitGraphLine[] = [];
    // A parent on an earlier row is only possible in a cycle, and a line cannot run back up to it.
    const parents = [...new Set(commit.parents)].filter((id) => (rowOf.get(id) ?? Infinity) > row);
    parents.forEach((id, index) => {
      const shared = index === 0 ? -1 : Array.from(lanes).findIndex((other) => other?.id === id);
      const to = shared !== -1 ? shared : index === 0 ? lane : free();
      lanes[to] = { id };
      out.push(line(to));
    });

    // Forget lanes past the last one in use, so one wide merge does not slow down every row below it.
    while (lanes.length > 0 && !lanes[lanes.length - 1]) lanes.pop();

    width = Math.max(width, lane + 1, ...[...into, ...through, ...out].map((each) => each.lane + 1));
    return { commit, lane, parents, into, through, out };
  });

  return { rows, lanes: width };
}

/** A full Git hash as its first seven characters. Anything else, such as `#638`, as it is. */
export function shortCommitId(id: string): string {
  return /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/.test(id) ? id.slice(0, 7) : id;
}
