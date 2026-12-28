/**
 * What a post needs from the build, done once to its HTML tree:
 *
 * - every h2 and h3 gets its id from the package's own `Slugger`, and the list
 *   of them is exported from the file as `toc`, so the contents cannot drift
 *   from the headings;
 * - a fence is coloured by Shiki into spans that name a role's custom property,
 *   never a hue, and ` ```ts title="caps.test.ts" ` titles its block;
 * - a `mermaid` fence becomes its drawing (`diagram.mjs`).
 *
 * `CodeBlock` takes finished children and owns no highlighter (issue 209), so
 * this is the application's part. It runs at build time.
 */

import { Slugger } from '@rtkelly-labs/design-system';
import { createHighlighterCore } from 'shiki/core';
import { createJavaScriptRegexEngine } from 'shiki/engine/javascript';
import { codeRoles } from './code-roles.mjs';
import { drawDiagram } from './diagram.mjs';

const LANGUAGES = ['ts', 'tsx', 'css', 'json', 'diff', 'python', 'go', 'rust', 'csharp', 'sql', 'bash', 'yaml', 'html'];

let highlighter;
const getHighlighter = () => (highlighter ??= createHighlighterCore({
  themes: [codeRoles],
  langs: [
    import('shiki/langs/tsx.mjs'),
    import('shiki/langs/typescript.mjs'),
    import('shiki/langs/css.mjs'),
    import('shiki/langs/json.mjs'),
    import('shiki/langs/diff.mjs'),
    import('shiki/langs/python.mjs'),
    import('shiki/langs/go.mjs'),
    import('shiki/langs/rust.mjs'),
    import('shiki/langs/csharp.mjs'),
    import('shiki/langs/sql.mjs'),
    import('shiki/langs/bash.mjs'),
    import('shiki/langs/yaml.mjs'),
    import('shiki/langs/html.mjs'),
  ],
  engine: createJavaScriptRegexEngine(),
}));

const textOf = (node) => node.value ?? (node.children ?? []).map(textOf).join('');

function* elements(node) {
  for (const child of node.children ?? []) {
    if (child.type === 'element') yield child;
    yield* elements(child);
  }
}

/** `export const toc = …`, as the syntax tree MDX compiles. */
const exportToc = (toc) => ({
  type: 'mdxjsEsm',
  value: '',
  data: {
    estree: {
      type: 'Program',
      sourceType: 'module',
      body: [{
        type: 'ExportNamedDeclaration',
        specifiers: [],
        source: null,
        declaration: {
          type: 'VariableDeclaration',
          kind: 'const',
          declarations: [{
            type: 'VariableDeclarator',
            id: { type: 'Identifier', name: 'toc' },
            init: {
              type: 'CallExpression',
              optional: false,
              callee: { type: 'MemberExpression', computed: false, optional: false, object: { type: 'Identifier', name: 'JSON' }, property: { type: 'Identifier', name: 'parse' } },
              arguments: [{ type: 'Literal', value: JSON.stringify(toc) }],
            },
          }],
        },
      }],
    },
  },
});

export default function rehypePost() {
  return async (tree) => {
    const slugger = new Slugger();
    const toc = [];
    for (const element of [...elements(tree)]) {
      if (element.tagName === 'h2' || element.tagName === 'h3') {
        const title = textOf(element);
        element.properties.id = slugger.slug(title);
        toc.push({ id: element.properties.id, title, depth: Number(element.tagName[1]) });
      }
      const code = element.tagName === 'pre' ? element.children[0] : undefined;
      if (code?.tagName !== 'code') continue;
      const title = /\btitle="([^"]+)"/.exec(code.data?.meta ?? '')?.[1];
      const lang = (code.properties.className ?? []).map(String).find((name) => name.startsWith('language-'))?.slice('language-'.length);
      if (lang === 'mermaid') {
        drawDiagram(element, textOf(code), title);
        continue;
      }
      if (title) element.properties.title = title;
      // One without a language is output, or a terminal's lines: it stays as it is written.
      if (!lang) continue;
      // A typo would otherwise be plain text that nobody notices.
      if (!LANGUAGES.includes(lang)) throw new Error(`No highlighting for \`${lang}\`: add it to mdx/rehype-post.mjs, or leave the fence without a language`);
      const coloured = (await getHighlighter()).codeToHast(textOf(code).replace(/\n$/, ''), { lang, theme: codeRoles.name });
      code.children = coloured.children[0].children[0].children;
    }
    tree.children.unshift(exportToc(toc));
  };
}
