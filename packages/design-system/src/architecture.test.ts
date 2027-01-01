// @vitest-environment node
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { FileInfo } from 'archunit';
import { beforeAll, describe, expect, it, vi } from 'vitest';

/**
 * What kind of file belongs in each folder (ADR 0025), so that a folder's name can be believed.
 *
 * Which folder may import which is not here. `pnpm check:layers` holds that, from `.dependency-cruiser.mjs`.
 */

// It looks for a global `expect` as it loads, and this suite has none on purpose (`vitest.config.mts`).
vi.stubGlobal('expect', expect);
const { projectFiles } = await import('archunit');
vi.unstubAllGlobals();

const TSCONFIG = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'tsconfig.json');
const DESCRIBES = /\.(test|preview)\.tsx?$/;
const files = () => projectFiles(TSCONFIG);

/** Each file that breaks the rule, by path. A rule that matched no file at all is a broken rule, and is in the list too. */
async function broken(rule: { check: () => Promise<readonly object[]> }) {
  return (await rule.check()).map((each) => ('fileInfo' in each ? (each.fileInfo as FileInfo).path : JSON.stringify(each))).sort();
}

/** `useRoom` for `useRoom.tsx`. */
const ownName = (file: FileInfo) => path.basename(file.path).replace(/\.tsx?$/, '');
/** Whether the file's own name is one it exports, and not only one it mentions: `export { Button as Base }` exports `Base`. */
function exportsOwnName(file: FileInfo) {
  const name = ownName(file);
  const code = file.content.replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, '');
  return new RegExp(`\\bexport\\s+(?:default\\s+)?(?:async\\s+)?(?:function|const|class)\\s+${name}\\b|\\bexport\\s*\\{[^}]*\\b${name}\\s*[,}]`).test(code);
}

describe('what a folder holds', () => {
  // The first rule reads every file in the project, and the rest use what it read. That is not the first rule's time.
  beforeAll(() => files().inFolder('src/hooks/**').should().haveName(/./).check(), 60_000);

  it('hooks: one hook to a file, named for it', async () => {
    const rule = files().inFolder('src/hooks/**', { except: { withName: DESCRIBES } }).should().adhereTo((file) => ownName(file).startsWith('use') && exportsOwnName(file), 'A file in hooks exports the hook it is named for.');
    expect(await broken(rule)).toEqual([]);
  });

  it('components: a file with a component’s name exports that component', async () => {
    const rule = files().inFolder('src/components/**', { except: { withName: DESCRIBES } }).withName(/^[A-Z]\w*\.tsx$/).should().adhereTo(exportsOwnName, 'Button.tsx exports Button.');
    // Named for a subject with several parts. Split or rename one and delete its line.
    expect(await broken(rule)).toEqual(['src/components/TimeRange.tsx', 'src/components/Toast.tsx']);
  });

  it('lib: draws nothing', async () => {
    const rule = files().inFolder('src/lib/**', { except: { withName: DESCRIBES } }).shouldNot().adhereTo((file) => file.path.endsWith('.tsx'), 'What draws is a component, and belongs in components.');
    // Pieces that several components draw inside themselves, from before the rule. Move one and delete its line.
    expect(await broken(rule)).toEqual(['src/lib/CodeLines.tsx', 'src/lib/ShadeKey.tsx', 'src/lib/SymbolDetails.tsx', 'src/lib/TerminalPieces.tsx', 'src/lib/nameBreaks.tsx']);
  });
});
