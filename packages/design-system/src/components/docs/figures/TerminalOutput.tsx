/**
 * Adapted from mdxcn by Keshav Bagaade, MIT licensed.
 * Source: https://github.com/keshav-exe/mdxcn/blob/2928126ba146ebbae9c2351deca27d27bb40e744/registry/default/terminal/terminal.tsx
 * The local port replaces motion and graph variables with deterministic
 * rendering, semantic tokens, and a keyboard-focusable scrolling surface, and
 * reads what programs print: how a line went, and ANSI colours as roles.
 */

import type { ReactNode } from 'react';
import * as React from 'react';
import { AsciiFrameBody, textOf } from './FigureFrame';
import { TerminalPieces } from '../../../lib/TerminalPieces';
import { recipe } from '../../../lib/recipe';
import { readTranscript, TERMINAL_LINE_INK } from '../../../lib/terminalText';

export interface TerminalOutputProps extends React.HTMLAttributes<HTMLDivElement> {
  /** Accessible name; the enclosing FigureFrame owns the caption. */
  label?: string;
  /** Prompt glyph marking a command line. Defaults to `$`. */
  prompt?: string;
  /**
   * Plain lines or a fenced code block. `$ cmd` is a command and `# …` a
   * comment. Output can be pasted as the program printed it, ANSI colours
   * included.
   */
  children?: ReactNode;
  /** Wraps long lines under their own start. Without it they scroll sideways. */
  wrap?: boolean;
  /** Additional classes for this block. */
  className?: string;
}

const terminalOutput = recipe({
  slots: {
    root: 'overflow-x-auto bg-code-ground p-4 font-mono text-sm',
    lines: 'm-0 flex flex-col gap-0.5 leading-relaxed',
    line: 'grid grid-cols-[1.25rem_minmax(0,1fr)] gap-x-2',
    prompt: 'text-center text-accent-primary select-none',
  },
  variants: {
    wrap: {
      true: { lines: 'wrap-anywhere whitespace-pre-wrap' },
      false: { lines: 'min-w-max whitespace-pre' },
    },
    command: { true: { line: 'not-first:mt-3' } },
  },
  defaultVariants: { wrap: false },
});

/**
 * Terminal output printed in a document: a post, a guide, a report. The reader
 * reads it and nothing in it runs. For a tool's own terminal, use `Terminal`.
 *
 * Commands stand out, a failure is the loudest line under them, and what passed
 * is quiet but for its tick. A line is judged by its first sign or word (`✓`,
 * `✕`, `FAIL`, `error:`, `warning:`) and a summary by its count of failures.
 */
export const TerminalOutput = React.forwardRef<HTMLDivElement, TerminalOutputProps>(function TerminalOutput(
  { label = 'Shell', prompt = '$', wrap = false, children, className, ...rest },
  ref,
) {
  const lines = readTranscript(textOf(children), prompt);
  const styles = terminalOutput({ wrap });
  return (
    <AsciiFrameBody data-slot="terminal-output" ref={ref} {...rest} className={styles.root({ class: className })}>
      <pre className={styles.lines()} role="region" tabIndex={0} aria-label={`${label} terminal output`}>
        {lines.map((line, index) => (
          <code key={index} data-kind={line.kind} className={styles.line({ command: line.kind === 'command', class: TERMINAL_LINE_INK[line.coloured ? 'output' : line.kind] })}>
            <span aria-hidden="true" className={styles.prompt()}>{line.kind === 'command' ? prompt : ' '}</span>
            <span><TerminalPieces pieces={line.pieces} /></span>
          </code>
        ))}
      </pre>
      <span className="sr-only">Terminal output with {lines.length} line{lines.length === 1 ? '' : 's'}.</span>
    </AsciiFrameBody>
  );
});
