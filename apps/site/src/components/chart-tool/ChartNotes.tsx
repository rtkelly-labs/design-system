import { SUBJECTS } from '@/lib/charts/questions';
import { EXTRAS, SHAPES, TREE, type Shape } from '@/lib/charts/tree';

const HOW = { spread: 'percentiles', middle: 'the middle one', average: 'the average', p95: 'the 95th percentile', p99: 'the 99th percentile', highest: 'the highest', total: 'the total' };
const shapes = Object.keys(TREE) as Shape[];

/** What the tool takes a column of numbers to be about, and what it then offers first. */
export function ChartSubjects() {
  return (
    <table>
      <thead><tr><th>Looks like</th><th>Columns such as</th><th>Several readings become</th></tr></thead>
      <tbody>{SUBJECTS.map((subject) => <tr key={subject.id}><td>{subject.id.replace(/^./, (letter) => letter.toUpperCase())}</td><td>{subject.like}</td><td>{HOW[subject.how[0]!]}</td></tr>)}</tbody>
    </table>
  );
}

/** What the tree would send people to, and the package does not have. The usual choices come first. */
export function MissingCharts() {
  const gaps = new Map<string, { where: Set<string>; usual: boolean }>();
  for (const shape of shapes) for (const leaf of Object.values(TREE[shape])) for (const { options } of leaf.branches) options.forEach((option, i) => {
    if (option.chart) return;
    const gap = gaps.get(option.name) ?? { where: new Set<string>(), usual: false };
    gaps.set(option.name, { where: gap.where.add(SHAPES[shape].toLowerCase()), usual: gap.usual || i === 0 });
  });
  const extras = Object.entries(EXTRAS).flatMap(([chart, list]) => list.filter((extra) => !extra.how).map((extra) => ({ chart, name: extra.name })));
  return (
    <ul>
      {[...gaps].sort(([, a], [, b]) => Number(b.usual) - Number(a.usual)).map(([name, gap]) => <li key={name}><strong>{name}</strong>, for {[...gap.where].join(', or ')}{gap.usual ? ', as the usual choice' : ''}</li>)}
      {extras.map(({ chart, name }) => <li key={chart + name}><strong>{name}</strong> on <code>{chart}</code></li>)}
    </ul>
  );
}
