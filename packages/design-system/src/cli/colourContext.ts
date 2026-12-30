/**
 * Blanks each `#` that cannot start a colour, so the hex rule reads only the rest.
 *
 * `TOKEN_RULES.hex` matches any `#` followed by hex digits. That is right for this
 * repository's ratchet, which counts, and wrong for a gate at budget zero, where
 * `&#169;`, `href="#add"` or `see #525` would fail a build that has no colour in
 * it. Only the `#` is replaced, so every line and column stays where it was.
 */

const blank = (text: string) => text.replace(/#/g, ' ');

/** A string is matched first and kept, so `//` in a URL does not start a comment. */
const SCRIPT_COMMENT =
  /("(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|`(?:\\.|[^`\\])*`)|\/\*[\s\S]*?\*\/|(?<!:)\/\/[^\n]*/g;

/**
 * `issue #525` in a string. The words are listed, rather than the ones CSS puts
 * before a colour, so a word nobody thought of is reported and not missed. Not
 * `fixed`: `background: fixed #123` is a colour.
 */
const REFERENCE = /\b(?:issues?|PRs?|pull(?: request)?|bugs?|tickets?|see|in|fix(?:es)?|close[sd]?|resolve[sd]?|refs?)\s+#(?=\d+\b)/gi;

/** The parts of an MDX file that are code. The rest is prose. */
const MDX_CODE = /(<style\b[\s\S]*?<\/style>|<[A-Za-z](?:=>|[^>])*>|^(?:import|export)\b[\s\S]*?(?=\n\s*\n|$(?![\s\S])))|#/gm;

export function withoutNonColours(file: string, source: string): string {
  // `url(#fade)` names a gradient or a filter, in any language.
  const text = source.replace(/url\(\s*['"]?#/g, blank);
  if (file.endsWith('.css')) {
    return text
      .replace(/\/\*[\s\S]*?\*\//g, blank)
      // An id selector: what follows reaches a `{` before the declaration ends.
      .replace(/#(?=[^;{}]*\{)/g, ' ');
  }
  const code = file.endsWith('.mdx') ? text.replace(MDX_CODE, (all, kept?: string) => kept ?? blank(all)) : text;
  return (file.endsWith('.html') ? code.replace(/<!--[\s\S]*?-->/g, blank) : code)
    .replace(/&#(?=\w+;)/g, blank)
    .replace(SCRIPT_COMMENT, (all, kept?: string) => kept ?? blank(all))
    // A fragment, alone in an `href` or after a path.
    .replace(/\bhref\s*[:=]\s*\{?\s*['"`]#/gi, blank)
    .replace(/(?<=[A-Za-z0-9/.])#/g, ' ')
    .replace(REFERENCE, blank)
    // Text between two tags. A colour in code there would be in quotes or braces.
    .replace(/>[^<>{}'"`=;]*</g, blank);
}
