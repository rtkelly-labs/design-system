/** An `.mdx` file is a component, and `mdx/rehype-post.mjs` adds the list of its headings. */
declare module '*.mdx' {
  import type { ComponentType } from 'react';
  import type { TocEntry } from '@rtkelly-labs/design-system';

  const Content: ComponentType;
  export default Content;
  export const toc: readonly TocEntry[];
}
