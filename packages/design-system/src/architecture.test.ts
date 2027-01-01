// @vitest-environment node
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

/**
 * What kind of file belongs in each folder (ADR 0025), so that a folder's name can be believed.
 *
 * Which folder may import which is not here. `pnpm check:layers` holds that, from `.dependency-cruiser.mjs`.
 */

const SRC = path.dirname(fileURLToPath(import.meta.url));

/** The source files under a folder, as `lib/logs.ts`. Tests and previews describe a file, so they are not one. */
function filesIn(folder: string) {
  const files = readdirSync(path.join(SRC, folder), { recursive: true, encoding: 'utf8' })
    .filter((file) => /\.tsx?$/.test(file) && !/\.(test|preview)\.tsx?$/.test(file))
    .map((file) => path.posix.join(folder, file.split(path.sep).join('/')))
    .sort();
  // A folder that moved would pass every rule below.
  expect(files, `src/${folder} has no source files`).not.toEqual([]);
  return files;
}

/** `useRoom` for `hooks/useRoom.tsx`. */
const ownName = (file: string) => path.basename(file).replace(/\.tsx?$/, '');

function exportsOwnName(file: string) {
  const name = ownName(file);
  return new RegExp(`export (?:default )?(?:async )?(?:function|const|class) ${name}\\b|export \\{[^}]*\\b${name}\\b`).test(readFileSync(path.join(SRC, file), 'utf8'));
}

describe('what a folder holds', () => {
  it('hooks: each file exports the hook it is named for', () => {
    expect(filesIn('hooks').filter((file) => !ownName(file).startsWith('use') || !exportsOwnName(file))).toEqual([]);
  });

  it('components: a file with a component’s name exports that component', () => {
    const named = filesIn('components').filter((file) => /^[A-Z]\w*\.tsx$/.test(path.basename(file)));
    // Named for a subject with several parts. Split or rename one and delete its line.
    expect(named.filter((file) => !exportsOwnName(file))).toEqual(['components/TimeRange.tsx', 'components/Toast.tsx']);
  });

  it('lib: draws nothing', () => {
    // Pieces that several components draw inside themselves, from before the rule. Move one and delete its line.
    expect(filesIn('lib').filter((file) => file.endsWith('.tsx'))).toEqual(['lib/CodeLines.tsx', 'lib/SymbolDetails.tsx', 'lib/TerminalPieces.tsx']);
  });
});
