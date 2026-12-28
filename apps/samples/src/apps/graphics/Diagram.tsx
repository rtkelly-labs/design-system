/** A Mermaid diagram. `mdx/diagram.mjs` draws the `svg` from the fence when the page is built, and the package's `mermaid.css` colours it. */
export function Diagram({ svg, title }: { svg: string; title: string }) {
  return (
    <figure className="my-8">
      <div role="img" aria-label={title} className="overflow-x-auto border border-edge-default p-4" dangerouslySetInnerHTML={{ __html: svg }} />
      <figcaption className="mt-2 text-sm text-content-muted">{title}</figcaption>
    </figure>
  );
}
