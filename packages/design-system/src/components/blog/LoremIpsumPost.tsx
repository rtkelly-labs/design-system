import type React from 'react';
import { BlogPost } from './BlogPost';
import { TLDR } from '../TLDR';
import { CodeBlock } from '../docs/CodeBlock';
import { NoteBlock } from '../NoteBlock';

/**
 * A fixed specimen of a whole blog post, for reading the prose scale at length. Not a component to
 * build with.
 */
export const LoremIpsumPost: React.FC = () => {
  return (
    <BlogPost
      title="Architecture of a Brutalist Design Engine"
      subtitle="Extending terminal aesthetics and dual-mode theme propagation across web surfaces"
      date="July 26, 2026"
      readingTime="6 min read"
      tags={['Design System', 'Brutalism', 'Architecture']}
    >
      <TLDR>
        Modern web design systems often default to safe, generic rounded corners and muted colors.
        By enforcing zero border-radius, hard offset shadows, and a unified
        dual-mode (<strong>Slate</strong> / <strong>Sketch</strong>) token matrix,
        we achieve an unmistakable visual identity that scales across every application.
      </TLDR>

      <h2 className="mt-10 type-heading-2 text-accent-primary">
        01. The Problem with Generic Web UI
      </h2>
      <p className="mt-4">
        Lorem ipsum dolor sit amet, consectetur adipiscing elit. Integer nec odio. Praesent libero. Sed cursus ante dapibus diam.
        Sed nisi. Nulla quis sem at nibh elementum imperdiet. Duis sagittis ipsum. Praesent mauris. Fusce nec tellus sed augue semper porta.
      </p>

      <NoteBlock type="important" title="System rule enforcement">
        Never hardcode pixel border radii or hex literals inside downstream component code.
        All colors must resolve through standard CSS tokens (<code className="text-accent-primary">--ds-accent-primary</code>, <code className="text-accent-tertiary">--ds-accent-tertiary</code>) to preserve paper-and-ink theme remapping.
      </NoteBlock>

      <h2 className="mt-10 type-heading-2 text-accent-tertiary">
        02. Executable Design Tokens
      </h2>
      <p className="mt-4">
        Below is an example of code block rendering within the design system:
      </p>

      <CodeBlock title="tailwind-preset.ts" language="ts">
        <code>
{`export const brutalistTailwindPreset = {
  theme: {
    extend: {
      borderRadius: { none: '0px' },
      boxShadow: {
        'hard-md': '4px 4px 0px 0px var(--ds-shadow-color)',
        'hard-cyan': '4px 4px 0px 0px var(--ds-accent-primary)',
      }
    }
  }
};`}
        </code>
      </CodeBlock>

      <NoteBlock type="tip" title="Dual-mode theme synchronization">
        When cycling to <strong>Sketch</strong> mode, the dark screen transforms into a warm paper sheet,
        while cyan and pink re-map into rich blue and red pen inks.
      </NoteBlock>

      <p className="mt-6">
        In conclusion, adopting this design system as a shared foundation guarantees that every website and project
        inherits a cohesive, high-performance visual surface.
      </p>
    </BlogPost>
  );
};
