import type { CodeToken } from '../lib/code';
import type { Syntax } from '../lib/theme';

const WORD = '[A-Za-z_$][\\w$]*';
/** What a highlighter would find, enough for the snippets in stories. The first alternative that matches wins. */
const SCRIPT: readonly (readonly [role: Syntax, pattern: string])[] = [
  ['comment', '//.*|/\\*.*?\\*/|<!--.*?-->'],
  ['string', `'[^']*'|"[^"]*"|\`[^\`]*\``],
  ['keyword', '\\b(?:import|from|export|default|const|let|return|function|new|await|async|if|else|type|interface)\\b|@[a-z]+'],
  ['constant', '\\b(?:true|false|null|undefined|\\d+(?:\\.\\d+)?|[A-Z][A-Z_\\d]+)\\b'],
  ['type', '(?<=[<:/{,|]\\s?)[A-Z][\\w$]*'],
  ['function', `${WORD}(?=\\()`],
  ['punctuation', '[{}()\\[\\]<>;:,.=/]+'],
];
const SHELL: typeof SCRIPT = [
  ['comment', '#.*'],
  ['string', `'[^']*'|"[^"]*"`],
  ['function', '^\\s*[\\w-]+'],
  ['constant', '(?<=\\s)--?[\\w-]+'],
];

/** Stands in for a highlighter, so a story shows code as an application that has one does. */
export function highlight(code: string, language: 'ts' | 'bash' = 'ts'): CodeToken[][] {
  const rules = language === 'bash' ? SHELL : SCRIPT;
  const pattern = new RegExp(rules.map(([, source]) => `(${source})`).join('|'), 'g');
  return code.split('\n').map((line) => {
    const tokens: CodeToken[] = [];
    let at = 0;
    for (const match of line.matchAll(pattern)) {
      if (match.index > at) tokens.push({ text: line.slice(at, match.index) });
      tokens.push({ text: match[0], role: rules[match.slice(1).findIndex((group) => group !== undefined)]![0] });
      at = match.index + match[0].length;
    }
    if (at < line.length) tokens.push({ text: line.slice(at) });
    return tokens;
  });
}
