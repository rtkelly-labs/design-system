/**
 * Which of the files someone gave can be taken. The picker filters by `accept`
 * and a drop does not, and neither looks at the size, so both come through here.
 */

/** What a file area takes. */
export interface FileRules {
  /**
   * The types it takes, written as a file input writes them: `.csv, image/*`. All of them when unset.
   * Name extensions, or both: a type is what the reader's system says it is, and Windows can call a `.csv` an Excel file.
   */
  accept?: string;
  /** The most one file can weigh, in bytes. */
  maxBytes?: number;
  /** Take more than one at a time. */
  multiple?: boolean;
}

/** A file that was not taken, and which rule it broke. `folder` is a directory, which a page cannot send as a file. */
export interface RefusedFile {
  file: File;
  reason: 'type' | 'size' | 'count' | 'folder';
}

/** Whether a file is one of the types in an `accept` list. */
export function matchesAccept(file: Pick<File, 'name' | 'type'>, accept = ''): boolean {
  const kinds = accept.split(',').map((kind) => kind.trim().toLowerCase()).filter(Boolean);
  const name = file.name.toLowerCase();
  const type = file.type.toLowerCase();
  return kinds.length === 0 || kinds.some((kind) => {
    if (kind === '*/*') return true;
    if (kind.startsWith('.')) return name.endsWith(kind);
    return kind.endsWith('/*') ? type.startsWith(kind.slice(0, -1)) : type === kind;
  });
}

/** The files a set of rules takes, and the ones it does not, each in the order given. */
export function sortFiles(files: readonly File[], { accept, maxBytes = Infinity, multiple = false }: FileRules, folders: ReadonlySet<File> = new Set()) {
  const taken: File[] = [];
  const refused: RefusedFile[] = [];
  for (const file of files) {
    const reason = folders.has(file) ? 'folder'
      : !matchesAccept(file, accept) ? 'type'
        : file.size > maxBytes ? 'size'
          : !multiple && taken.length > 0 ? 'count' : undefined;
    if (reason) refused.push({ file, reason });
    else taken.push(file);
  }
  return { taken, refused };
}
