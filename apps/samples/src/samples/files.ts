/**
 * Calls back with files dropped where nothing on the page takes them, which a
 * browser would open in place of the page. A folder arrives as a file with
 * nothing to read in it, so those are given by name alone.
 */
export function listenForFiles(page: Document, onFiles: (files: File[], folders: string[]) => void): () => void {
  const spare = (event: DragEvent) => !event.defaultPrevented && event.dataTransfer?.types.includes('Files');
  const onDragOver = (event: DragEvent) => {
    if (spare(event)) event.preventDefault();
  };
  const onDrop = (event: DragEvent) => {
    if (!spare(event)) return;
    event.preventDefault();
    const { files, items } = event.dataTransfer!;
    const entries = [...items].filter((item) => item.kind === 'file').map((item) => item.webkitGetAsEntry());
    const isFolder = (_: File, at: number) => entries[at]?.isDirectory === true;
    onFiles([...files].filter((file, at) => !isFolder(file, at)), [...files].filter(isFolder).map((file) => file.name));
  };
  page.addEventListener('dragover', onDragOver);
  page.addEventListener('drop', onDrop);
  return () => {
    page.removeEventListener('dragover', onDragOver);
    page.removeEventListener('drop', onDrop);
  };
}

/** Why folders were not taken, or nothing when there were none. */
export const aboutFolders = ([first, ...others]: readonly string[]) =>
  first && (others.length > 0 ? `${first} and ${others.length} more are folders. Choose the files in them.` : `${first} is a folder. Choose the files in it.`);
