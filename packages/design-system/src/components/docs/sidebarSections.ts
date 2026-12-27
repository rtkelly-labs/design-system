'use client';

import { createContext } from 'react';
import type { Dispatch, SetStateAction } from 'react';

/** Sections a reader opened or closed by hand, keyed by their path in the tree. */
export type SectionOverrides = Record<string, boolean>;

/**
 * Lets `DocsLayout` hold those choices for the `DocsSidebar` inside it. The
 * layout draws the sidebar in the rail or in the drawer, never in both, so each
 * move mounts it afresh and state of its own would be lost.
 */
export const SidebarSectionsContext = createContext<
  readonly [SectionOverrides, Dispatch<SetStateAction<SectionOverrides>>] | null
>(null);
