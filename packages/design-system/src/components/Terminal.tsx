'use client';

import * as React from 'react';
import { TerminalPieces } from '../lib/TerminalPieces';
import { recipe } from '../lib/recipe';
import { readOutput, TERMINAL_LINE_INK } from '../lib/terminalText';
import { terminal as terminalMessages } from '../messages/en/traces';
import type { Labels, MessagesOf } from '../messages/messages';
import { useMessages } from './LocaleProvider';

/** One command, and what came of it. */
export interface TerminalRun {
  /** Unique in the terminal; runs are keyed by it. */
  id: string;
  /** What was typed, without a prompt. */
  command: string;
  /** What the program has printed so far, as it printed it: ANSI colours are drawn as roles. */
  output?: string;
  /** How it ended. `0` is success. Without one the command is still going. */
  exitCode?: number;
}

export interface TerminalProps extends Omit<React.HTMLAttributes<HTMLDivElement>, 'children'> {
  /** The session, oldest first. */
  runs: readonly TerminalRun[];
  /** Accessible name, for when there is more than one. */
  label?: string;
  /** Prompt glyph before each command. Defaults to `$`. */
  prompt?: string;
  /**
   * Adds a prompt to type at, and is called with what was typed. The terminal
   * runs nothing: add a run to `runs`. While the last run is going there is
   * nothing to type at.
   */
  onCommand?: (command: string) => void;
  /** Wraps long lines under their own start. Without it they scroll sideways. */
  wrap?: boolean;
  /** Additional classes for the pane. */
  className?: string;
  /** Words to use instead of this component's own, for this one alone (ADR 0024). */
  labels?: Labels<'terminal'>;
}

const terminal = recipe({
  slots: {
    // A reversed column starts at its end and stays there as it grows or the pane is resized, until someone scrolls back.
    root: 'flex h-full min-h-0 flex-col-reverse overflow-auto bg-code-ground px-4 py-3 type-code text-content-secondary focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent-primary',
    // The free space goes under a session that does not fill the pane.
    session: 'mb-auto flex flex-col gap-3',
    run: 'flex flex-col gap-0.5',
    line: 'grid grid-cols-[1.25rem_minmax(0,1fr)] gap-x-2',
    prompt: 'text-center type-strong text-accent-primary select-none',
    exit: 'ml-4 type-normal text-intent-danger',
    // Its caret is its focus mark, and the prompt beside it lights: a ring would make a field of it. Transparent, so forced colours still draw one.
    input: 'min-w-0 large-targets:h-11 border-0 bg-transparent p-0 type-code type-strong text-content-primary caret-accent-primary focus-visible:outline-transparent!',
    cursor: 'inline-block h-[1.2em] w-[0.6em] animate-ds-blink bg-accent-primary align-text-bottom motion-reduce:animate-none',
  },
  variants: {
    wrap: {
      true: { session: 'wrap-anywhere whitespace-pre-wrap' },
      false: { session: 'min-w-max whitespace-pre' },
    },
    failed: { true: { prompt: 'text-intent-danger' } },
  },
  defaultVariants: { wrap: false },
});

const Run = React.memo(function Run({ run, prompt, wrap, messages }: { run: TerminalRun; prompt: string; wrap: boolean; messages: MessagesOf<'terminal'> }) {
  const { command, output = '', exitCode } = run;
  const lines = React.useMemo(() => readOutput(output), [output]);
  const running = exitCode === undefined;
  const failed = !running && exitCode !== 0;
  const styles = terminal({ wrap, failed });
  return (
    <div data-slot="terminal-run" data-state={running ? 'running' : failed ? 'failed' : 'done'} className={styles.run()}>
      <div className={styles.line({ class: TERMINAL_LINE_INK.command })}>
        <span aria-hidden="true" className={styles.prompt()}>{prompt}</span>
        <span>{command}{failed && <span dir="auto" className={styles.exit()}>{messages.exit({ code: exitCode })}</span>}</span>
      </div>
      {lines.map((line, index) => (
        <div key={index} data-kind={line.kind} className={styles.line({ class: TERMINAL_LINE_INK[line.coloured ? 'output' : line.kind] })}>
          <span />
          <span><TerminalPieces pieces={line.pieces} /></span>
        </div>
      ))}
      {running && (
        <div aria-hidden="true" className={styles.line()}>
          <span />
          <span><span data-slot="terminal-cursor" className={styles.cursor()} /></span>
        </div>
      )}
    </div>
  );
});

/**
 * A tool's terminal: the commands run in it, what each printed, how each ended,
 * and optionally a prompt for the next. It fills its container and scrolls
 * inside it, staying at the latest line until the reader scrolls back.
 *
 * It draws a session and runs nothing. To print a transcript in a document, use
 * `TerminalOutput`.
 */
export function Terminal(
  { ref: forwardedRef, runs, label, prompt = '$', onCommand, wrap = false, className, onClick, labels, ...rest }: TerminalProps & React.RefAttributes<HTMLDivElement>,
) {
  const pane = React.useRef<HTMLDivElement>(null);
  React.useImperativeHandle(forwardedRef, () => pane.current!, []);
  const input = React.useRef<HTMLInputElement>(null);
  const [typed, setTyped] = React.useState('');
  // How far back in the earlier commands the prompt is: 0 is what is being typed, kept in `draft` meanwhile.
  const [back, setBack] = React.useState(0);
  const draft = React.useRef('');

  const last = runs[runs.length - 1];
  const running = last !== undefined && last.exitCode === undefined;
  const styles = terminal({ wrap });
  const messages = useMessages('terminal', terminalMessages, labels);

  const enter = () => {
    const command = typed.trim();
    if (running || command === '') return;
    setTyped('');
    setBack(0);
    if (pane.current) pane.current.scrollTop = 0;
    onCommand?.(command);
  };
  const recall = (by: number) => {
    if (running) return;
    const earlier = runs.map((run) => run.command).filter((command, at, all) => command !== all[at - 1]).reverse();
    const next = Math.min(Math.max(back + by, 0), earlier.length);
    if (next === back) return;
    if (back === 0) draft.current = typed;
    setBack(next);
    setTyped(next === 0 ? draft.current : earlier[next - 1]!);
  };

  return (
    // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions -- a shortcut to the prompt for a pointer; the keyboard has the prompt itself
    <div
      {...rest}
      ref={pane}
      dir="ltr"
      data-slot="terminal"
      role="region"
      aria-label={label ?? messages.label}
      aria-busy={running || undefined}
      tabIndex={0}
      className={styles.root({ class: className })}
      onClick={(event) => {
        onClick?.(event);
        // Anywhere in the pane is the prompt, unless the click was the end of selecting something to copy.
        if (window.getSelection()?.isCollapsed !== false) input.current?.focus({ preventScroll: true });
      }}
    >
      <div className={styles.session()}>
        {runs.map((run) => <Run key={run.id} run={run} prompt={prompt} wrap={wrap} messages={messages} />)}
        {onCommand && (
          // Kept while a command runs, out of sight, so that the focus is still here when it ends.
          <div className={running ? 'sr-only' : styles.line({ class: 'group/prompt' })}>
            <span aria-hidden="true" className={styles.prompt({ class: 'text-content-muted group-focus-within/prompt:text-accent-primary' })}>{prompt}</span>
            <input
              ref={input}
              data-slot="terminal-input"
              aria-label={messages.command}
              autoCapitalize="off"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              readOnly={running}
              value={typed}
              className={styles.input()}
              onChange={(event) => { setTyped(event.target.value); setBack(0); }}
              onKeyDown={(event) => {
                if (event.nativeEvent.isComposing) return;
                if (event.key === 'Enter') enter();
                else if (event.key === 'ArrowUp') recall(1);
                else if (event.key === 'ArrowDown') recall(-1);
                else return;
                event.preventDefault();
              }}
            />
          </div>
        )}
      </div>
      <span role="status" className="sr-only">
        {last && (last.exitCode === undefined ? messages.running({ command: last.command }) : last.exitCode === 0 ? messages.finished({ command: last.command }) : messages.failed({ command: last.command, code: last.exitCode }))}
      </span>
    </div>
  );
}
