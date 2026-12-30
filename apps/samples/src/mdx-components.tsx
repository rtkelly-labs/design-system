import type { MDXComponents } from 'mdx/types';
import { mdxComponents } from '@rtkelly-labs/design-system';

/** What Markdown becomes: the package's own map, whole, so a sample shows what a consumer gets. */
export function useMDXComponents(): MDXComponents {
  return mdxComponents;
}
