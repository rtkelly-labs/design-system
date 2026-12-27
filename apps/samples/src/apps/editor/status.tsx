'use client';

import { GitBranch } from 'lucide-react';
import { BRANCH, languageOf } from './data';

const STATUS = 'flex h-full cursor-pointer items-center gap-1.5 border-0 bg-transparent px-2 text-inherit hover:bg-content-inverse/15 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-content-inverse';

export interface StatusBarProps {
  path: string;
  caret: { line: number; column: number };
  /** How the last test run went. */
  tests: string;
  onChanges: () => void;
  onTerminal: () => void;
}

export function StatusBar({ path, caret, tests, onChanges, onTerminal }: StatusBarProps) {
  return (
    <footer className="flex h-7 shrink-0 items-center justify-between bg-accent-primary px-2 text-xs text-content-inverse max-sm:hidden print:hidden">
      <div className="flex h-full items-center">
        <button type="button" className={STATUS} onClick={onChanges}>
          <GitBranch aria-hidden="true" className="size-3.5" />{BRANCH}
        </button>
        <button type="button" className={STATUS} onClick={onTerminal}>
          <span>{tests}</span>
        </button>
      </div>
      <div className="flex h-full items-center gap-4 px-2">
        <span>Line {caret.line}, column {caret.column}</span>
        <span>{languageOf(path)}</span>
      </div>
    </footer>
  );
}
