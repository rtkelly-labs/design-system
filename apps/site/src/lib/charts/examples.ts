import { arrange, columnsOf, detail, questions } from './questions.ts';
import { parseRows, read } from './read.ts';
import { SAMPLES } from './samples.ts';
import { shortlist, type Says, type Shape } from './tree.ts';

/** An example file and the question to ask of it, to arrive at one chart. */
export interface Example { file: string; question: string; option: string }
const PARTS = ['example', 'question', 'option'] as const;
export const linkTo = ({ file, question, option }: Example) => `#${new URLSearchParams({ example: file, question, option }).toString()}`;
export function exampleIn(hash: string): Example | undefined {
  const [file, question, option] = PARTS.map((part) => new URLSearchParams(hash.slice(1)).get(part));
  return file && question && option ? { file, question, option } : undefined;
}
/** Where a chart is in the tree. One chart can suit both few and many, so its branch is part of it. */
export const placeOf = (shape: Shape, says: Says, upTo: number, option: string) => [shape, says, upTo, option].join('/');

/** An example for each place in the tree that an example file reaches. */
export function examples(): Readonly<Record<string, Example>> {
  const found: Record<string, Example> = {};
  for (const { file, text } of Object.values(SAMPLES).flat()) {
    const reading = read(parseRows(text()));
    const columns = columnsOf(reading);
    for (const question of questions(reading, columns)) {
      const { facts } = arrange(reading, question, columns.outcome, detail(reading, question).usual);
      const { upTo, options } = shortlist(facts, question.says);
      for (const option of options) if (option.chart) found[placeOf(facts.shape, question.says, upTo, option.name)] ??= { file, question: question.id, option: option.name };
    }
  }
  return found;
}
