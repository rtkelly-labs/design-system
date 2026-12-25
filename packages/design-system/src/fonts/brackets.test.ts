import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// Whether the glyphs are centred takes a browser to see. What can break unseen
// is the order: after Space Grotesk, the face is never reached.
describe('DS Brackets', () => {
  it('comes before Space Grotesk in the display stack, and draws the two brackets only', () => {
    const theme = fs.readFileSync(path.join(SRC, 'theme.css'), 'utf8');
    expect(theme).toMatch(/--ds-font-display: "DS Brackets", var\(--font-space-grotesk/);
    const face = fs.readFileSync(path.join(SRC, 'styles.css'), 'utf8').match(/@font-face \{[^}]*"DS Brackets"[^}]*\}/)?.[0];
    expect(face).toContain('unicode-range: U+5B, U+5D;');
  });
});
