import type { TerminalPiece } from './terminalText';

/** A line's text, each run of it in its own style. A blank line keeps its height. */
export function TerminalPieces({ pieces }: { pieces: readonly TerminalPiece[] }) {
  if (pieces.every((piece) => piece.text === '')) return ' ';
  return pieces.map((piece, at) => (piece.className === '' ? piece.text : <span key={at} className={piece.className}>{piece.text}</span>));
}
