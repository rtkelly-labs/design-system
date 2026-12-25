/** What a value is written as: in quotes, where a `#` is a character like any other, or bare. */
const QUOTED = /^(["'])(.*?)\1\s*(?:#.*)?$/;

/**
 * The `NAME=value` lines of a `.env` file. Anything else is not one. A `#` at
 * the start of a bare value, or after a space in it, begins a comment, so the
 * one in `/docs#top` is kept.
 */
export function parseEnv(text: string): { name: string; value: string }[] {
  return text.split(/\r?\n/).flatMap((line) => {
    const match = /^\s*(?:export\s+)?([A-Za-z_]\w*)\s*=\s*(.*?)\s*$/.exec(line);
    if (!match) return [];
    const written = match[2] ?? '';
    return [{ name: match[1] ?? '', value: QUOTED.exec(written)?.[2] ?? written.replace(/(?:^|\s+)#.*$/, '') }];
  });
}
