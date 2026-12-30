'use client';

import { lazy } from 'react';
import type { IndexShellGroup, IndexShellItem, IndexShellPreview } from '@rtkelly-labs/design-system';
import { PICTURES } from '@/generated/pictures';

/** One picture, fetched when it is first looked at. It is the package's own markup, written by `scripts/generate-pictures.mjs`. */
function picture(load: () => Promise<{ default: string[] }>, at: number) {
  return lazy(async () => {
    const html = (await load()).default[at] ?? '';
    return { default: () => <div dangerouslySetInnerHTML={{ __html: html }} /> };
  });
}

const BY_NAME = new Map(
  Object.entries(PICTURES).map(([name, { shows, load }]): [string, readonly IndexShellPreview[]] => [
    name,
    shows.map(({ label, width }, at) => {
      const Picture = picture(load, at);
      return { label, width, content: <Picture /> };
    }),
  ]),
);

const withPicture = (item: IndexShellItem): IndexShellItem => {
  const preview = BY_NAME.get(item.label.replaceAll(' ', ''));
  return preview ? { ...item, preview } : item;
};

/** The index, with a picture of every component in the section of them. */
export const withPictures = (groups: readonly IndexShellGroup[], section: string): IndexShellGroup[] =>
  groups.map((group) => ({
    ...group,
    items: group.items.map((item) =>
      item.id === section && 'groups' in item ? { ...item, groups: item.groups?.map((part) => ({ ...part, items: part.items.map(withPicture) })) } : item,
    ),
  }));
