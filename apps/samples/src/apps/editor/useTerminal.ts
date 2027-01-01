import { useEffect, useRef, useState } from 'react';
import type { TerminalRun } from '@rtkelly-labs/design-system';
import { PATHS, TEST_COMMAND, WORKING, isTests, outcomeOf, runTests, testOutcome } from './data';
import type { Sources, TestResult } from './data';

interface TestRun {
  results: readonly TestResult[];
  /** The sources it ran on. After an edit it is about something else. */
  of: Sources;
}

const FIRST_RUN: TestRun = { results: runTests(WORKING), of: WORKING };
const FIRST_SESSION: readonly TerminalRun[] = [{ id: 'first', command: TEST_COMMAND, ...testOutcome(FIRST_RUN.results) }];

/** The terminal's session, and the last test run in it. */
export function useTerminal(sources: Sources) {
  const [run, setRun] = useState(FIRST_RUN);
  const [session, setSession] = useState(FIRST_SESSION);
  const running = session.at(-1)?.exitCode === undefined && session.length > 0;
  const made = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (timer.current !== null) clearTimeout(timer.current);
  }, []);

  const execute = (command: string) => {
    if (running) return;
    if (command === 'clear') {
      setSession([]);
      return;
    }
    const id = `run-${made.current += 1}`;
    if (!isTests(command)) {
      setSession((now) => [...now, { id, command, ...outcomeOf(command, sources) }]);
      return;
    }
    setSession((now) => [...now, { id, command }]);
    timer.current = setTimeout(() => {
      const results = runTests(sources);
      setRun({ results, of: sources });
      setSession((now) => now.map((one) => (one.id === id ? { ...one, ...testOutcome(results) } : one)));
    }, 900);
  };

  return { session, execute, running, results: run.results, stale: PATHS.some((one) => run.of[one] !== sources[one]) };
}
