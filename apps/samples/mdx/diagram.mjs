/**
 * A ` ```mermaid title="…" ` fence, drawn when the page is built.
 *
 * Mermaid's own library draws in the reader's browser, at a few megabytes. This
 * draws the SVG here, so the page ships only the drawing. The SVG names no
 * colours: the package's `mermaid.css` gives it the roles, so one drawing is
 * right on both Levels.
 */

import { renderSvg } from '@rtkelly-labs/mermaid-toolkit';

const attribute = (name, value) => ({ type: 'mdxJsxAttribute', name, value });

/** Turns the fence's `pre` into `<Diagram>`, which the file has to import. */
export function drawDiagram(pre, source, title) {
  if (!title) throw new Error('A mermaid fence needs a title="…": it is the drawing\'s name for a reader who cannot see it');
  const { svg } = renderSvg(source);
  delete pre.tagName;
  delete pre.properties;
  Object.assign(pre, { type: 'mdxJsxFlowElement', name: 'Diagram', attributes: [attribute('title', title), attribute('svg', svg)], children: [] });
}
