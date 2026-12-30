/**
 * The API report: the published type surface, normalised for comparison.
 *
 * `dist/index.d.ts` with comments stripped, blank runs collapsed and the
 * re-export list exploded to one name per line. It used to be committed as
 * `api/index.d.ts` and gated; it is now evidence only — the `api` part
 * (`scripts/evidence-api.mjs`) keeps it per commit and diffs it against the
 * merge base's, until Diffra checkpoints it. Size, images and the type surface
 * are all data for Diffra, not committed goldens.
 *
 * ## Comments are stripped, and that is the interesting decision
 *
 * The doc comments in this package are long and are edited often, and they are
 * documentation rather than API — a reworded paragraph is not a change a
 * consumer can observe through the type system. Stripping them means the report
 * moves only when the shape moves, which is what makes each diff worth reading.
 * The cost: a doc comment that lies is invisible here.
 */

/**
 * Comments out, blank runs collapsed, trailing whitespace gone.
 *
 * The string-literal guard matters: `'/*'` inside a type would otherwise open a
 * comment that never closes and swallow the rest of the file. Template literals
 * are included because a template literal type is a real thing in a `.d.ts`.
 */
export function normalise(source) {
  let out = '';
  let i = 0;
  let quote = null;

  while (i < source.length) {
    const c = source[i];
    const next = source[i + 1];

    if (quote) {
      out += c;
      if (c === '\\') {
        out += source[i + 1] ?? '';
        i += 2;
        continue;
      }
      if (c === quote) quote = null;
      i += 1;
      continue;
    }

    if (c === '"' || c === "'" || c === '`') {
      quote = c;
      out += c;
      i += 1;
      continue;
    }

    if (c === '/' && next === '*') {
      const end = source.indexOf('*/', i + 2);
      i = end === -1 ? source.length : end + 2;
      continue;
    }

    if (c === '/' && next === '/') {
      const end = source.indexOf('\n', i);
      i = end === -1 ? source.length : end;
      continue;
    }

    out += c;
    i += 1;
  }

  return (
    explodeExportList(out)
      .split('\n')
      .map((line) => line.replace(/\s+$/, ''))
      .join('\n')
      // A stripped comment leaves the blank line it sat on behind.
      .replace(/\n{3,}/g, '\n\n')
      .trim() + '\n'
  );
}

/**
 * One exported name per line.
 *
 * A name a module exports is exported where it is declared. The rest, such as a
 * renamed or passed-on export, share a single `export { … };` line. Diffed as a
 * line, removing one of them reports the whole list as removed and the whole list
 * as added, which buries the one name that actually changed. Exploding it means a
 * deleted export is a single `- Badge,` and a renamed one is a pair.
 *
 * The list has no nested braces — an export specifier is a name, optionally
 * `type`-prefixed and optionally `as`-renamed — so splitting on commas is safe
 * here in a way it would not be for a general type position.
 */
export function explodeExportList(source) {
  return source.replace(/export \{([^{}]*)\};/g, (_match, body) => {
    const names = body
      .split(',')
      .map((name) => name.trim())
      .filter(Boolean);
    if (names.length < 2) return `export {${body}};`;
    return `export {\n${names.map((name) => `  ${name},`).join('\n')}\n};`;
  });
}
