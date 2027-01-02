import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as fc from 'fast-check';
import ts from 'typescript';
import { codeOf } from './code.ts';
import { exampleIn, examples, linkTo, placeOf } from './examples.ts';
import { finding } from './finding.ts';
import { arrange, columnsOf, detail, everies, marks, measured, questions, startOf, subjectOf, type Every } from './questions.ts';
import { parseRows, read, type Answer, type Reading } from './read.ts';
import { SAMPLES } from './samples.ts';
import { specOf, type Spec } from './spec.ts';
import { inSteps, insideAll, plain, plainAll, shortTimes, writeTime } from './words.ts';
import { EXTRAS, extras, KINDS, SHAPES, shortlist, TREE, type Row } from './tree.ts';

const FILES = Object.values(SAMPLES).flat();
const reading = (file: string) => read(parseRows(FILES.find((one) => one.file === file)!.text()));
/** Every question about some rows, answered every way it can be. */
function answers(from: Reading) {
  const columns = columnsOf(from);
  return questions(from, columns).flatMap((question) => {
    const { how, every, usual } = detail(from, question);
    const ways = [usual, ...how.map((choice) => ({ ...usual, how: choice.how })), ...every.map((step) => ({ ...usual, every: step }))];
    return ways.map((way) => ({ question, way, how, arranged: arrange(from, question, columns.outcome, way) }));
  });
}
const asks = (file: string) => { const from = reading(file); return questions(from, columnsOf(from)).map((question) => question.ask); };
const answer = (file: string, id: string) => {
  const from = reading(file);
  const columns = columnsOf(from);
  const question = questions(from, columns).find((one) => one.id === id)!;
  const asked = detail(from, question);
  return { ...asked, question, arranged: arrange(from, question, columns.outcome, asked.usual) };
};

test('asks of each example what people ask of data like it, the usual first', () => {
  const first = (file: string) => asks(file)[0];
  assert.deepEqual(asks('requests.csv'), ['Is it getting slower?', 'How does each route compare over time?', 'Which route is slowest?', 'How slow is it usually, and at worst?', 'How does each route vary?', 'When was it slow?', 'Are more of them failing?', 'Which route fails most?', 'How busy is it?']);
  assert.equal(first('cpu.csv'), 'Is it running out of room?');
  assert.equal(first('lead-times.csv'), 'Is work finished any faster?');
  assert.equal(first('deployments.csv'), 'Are more of them failing?');
  assert.equal(first('service-calls.csv'), 'What goes where?');
  assert.equal(first('incident.csv'), 'What happened, and when?');
  assert.equal(first('source-files.csv'), 'Do lines and commits go together?');
  assert.equal(first('budget-change.csv'), 'Which team went up, and which went down?');
  assert.equal(first('room-left.csv'), 'How far is used from target?');
});

test('offers the number that suits what a column is about', () => {
  const usual = (file: string, id: string) => answer(file, id).usual.how;
  assert.equal(usual('requests.csv', 'change'), 'spread');
  assert.equal(usual('requests.csv', 'rank'), 'p95');
  assert.equal(usual('cpu.csv', 'rank'), 'highest');
  assert.equal(usual('lead-times.csv', 'rank'), 'middle');
  assert.equal(usual('sales.csv', 'rank'), 'total');
  assert.equal(subjectOf('p95').how[0], 'highest');
  assert.equal(subjectOf('responseTime_ms').id, 'speed');
  assert.ok(!subjectOf('duration').how.includes('total'));
});

test('warns about an average that a few high readings pull up, and a percentile of too few', () => {
  const { how } = answer('requests.csv', 'rank');
  assert.match(how.find((one) => one.how === 'average')?.careful ?? '', /pull this up/);
  assert.match(how.find((one) => one.how === 'p99')?.careful ?? '', /jump about/);
});

test('counts a status of 500 as failed, and a 404 as not', () => {
  const from = read(parseRows('time,status\n2026-01-01T10:00,200\n2026-01-01T10:20,503\n2026-01-01T10:40,404\n2026-01-01T11:00,200\n2026-01-01T12:00,200\n2026-01-01T13:00,200'));
  assert.deepEqual([...columnsOf(from).outcome!.failed], ['503']);
});

test('a row that does not say how it ended is not one that went well', () => {
  const from = read(parseRows('route,status\n/a,500\n/a,\n/b,200\n/b,200\n/c,\n/c,'));
  const question = questions(from, columnsOf(from)).find((one) => one.id === 'fails')!;
  assert.deepEqual(arrange(from, question, columnsOf(from).outcome, { how: 'total', every: 'given' }).rows.map((row) => row['Failed']), [100, 0]);
});

test('a year has four digits', () => {
  assert.deepEqual([[2024, 2025], [275761, 275762]].map(([one, other]) => read([{ Year: one!, a: 1 }, { Year: other!, a: 2 }]).kinds['Year']), ['time', 'number']);
});

test('moments are read however a log writes them, and put in order', () => {
  const day = (...times: string[]) => read(parseRows(`time;n\n${times.map((time, i) => `${time};${i}`).join('\n')}`));
  assert.deepEqual(['2026-10-12 09:00:00 UTC', '2026-10-12 09:00:00+00', '2026-10-12 11:00:00,123+0200', '2026-10-12T09:00Z'].map((time) => day(time).rows[0]!.time), ['2026-10-12T09:00:00', '2026-10-12T09:00:00', '2026-10-12T09:00:00.123', '2026-10-12T09:00:00']);
  const from = day('2026-01-01T10:00+02:00', '2026-01-01T09:00Z');
  assert.ok(String(from.rows[0]!.time) < String(from.rows[1]!.time));
  // Seconds since 1970, also when a person says so.
  assert.equal(read(parseRows('took,n\n1700000000,4\n1700000600,5'), { took: 'time' }).rows[0]!.took, '2023-11-14T22:13:20');
});

test('a cell that is no moment is left out and said, and a column with none is not a time', () => {
  const body = Array.from({ length: 30 }, (_, i) => `2026-01-${String(i + 1).padStart(2, '0')},up`).join('\n');
  for (const odd of ['TBC', '2026-13-45']) {
    const from = read(parseRows(`day,state\n${body}\n${odd},down`));
    assert.deepEqual([from.kinds.day, from.rows.at(-1)!.day, from.doubts[0]!.about], ['time', null, `Nearly all times, but one cell says “${odd}”.`]);
    assert.ok(answers(from).length > 0);
  }
  const names = read(parseRows('team,n\nred,1\nblue,2'), { team: 'time' });
  assert.deepEqual([names.kinds.team, names.rows[0]!.team, names.doubts.length], ['name', 'red', 1]);
});

test('reads every column of a file as it is written', () => {
  assert.deepEqual(read(parseRows('Product,Count\n007,4\n008,5')).rows[0], { Product: '007', Count: 4 });
  assert.deepEqual(read(parseRows('Ref,Count\n12345678901234567,4\n12345678901234568,5')).rows[0]!.Ref, '12345678901234567');
  assert.deepEqual(parseRows('Name,Amount,Amount\na,10,20'), [{ Name: 'a', Amount: 10, 'Amount (2)': 20 }]);
  assert.deepEqual(parseRows('Name,,Column 2\na,10,20'), [{ Name: 'a', 'Column 2 (2)': 10, 'Column 2': 20 }]);
  assert.deepEqual(parseRows('[{"Name":"a"},{"Name":"b","Sales":10}]'), [{ Name: 'a', Sales: null }, { Name: 'b', Sales: 10 }]);
  assert.deepEqual(parseRows('"Location, city, country";Value\nLondon;4'), [{ 'Location, city, country': 'London', Value: 4 }]);
  assert.deepEqual(['Items', 'Systems', 'duration_ms', 'Lead time (days)', 'CPU %'].map(plain), ['Items', 'Systems', 'duration', 'Lead time', 'CPU']);
  assert.deepEqual([writeTime('2026-01-01'), writeTime('2026-01-01', ['2025-01-01', '2026-01-01'])], ['1 Jan', '1 Jan 2026']);
});

test('only what can share a scale is drawn on one, and the warning is about the points that are drawn', () => {
  const days = read(parseRows('Day,CPU %,Memory %,Sales\n2026-01-01,40,50,9000\n2026-01-02,45,52,10000'));
  assert.deepEqual(questions(days, columnsOf(days)).find((one) => one.id === 'change')!.of, ['CPU %', 'Memory %']);
  const from = read(parseRows(`time,duration_ms\n${Array.from({ length: 6000 }, (_, i) => `${new Date(Date.UTC(2026, 0, 1) + i * 1200).toISOString().slice(0, 19)},${i % 300}`).join('\n')}`));
  const question = questions(from, columnsOf(from))[0]!;
  const careful = (every?: Every) => detail(from, question, every).how.find((one) => one.how === 'p95')!.careful;
  assert.deepEqual([detail(from, question).usual.every, careful(), /has 50,/.test(careful('minute') ?? '')], ['five minutes', undefined, true]);
});

test('a sentence is true when values repeat, and when one line ends before the others', () => {
  const same = read(parseRows(`Minutes\n${'5\n'.repeat(20)}`));
  assert.ok(answers(same).every(({ question, arranged }) => finding(arranged, question.says) === undefined));
  const ends = read(parseRows('Day,Team,Sales\n2026-01-01,A,10\n2026-01-02,A,11\n2026-01-03,A,12\n2026-01-01,B,90\n2026-01-02,B,91'));
  const { arranged } = answers(ends).find(({ question }) => question.id === 'made')!;
  assert.equal(finding(arranged, 'part'), undefined);
});

test('numbers below zero stay on their charts', () => {
  const draw = (text: string, id: string, chart: string) => {
    const { question, way, how, arranged } = answers(read(parseRows(text))).find((one) => one.question.id === id)!;
    const option = shortlist(arranged.facts, question.says).options.find((one) => one.name === chart)!;
    return JSON.stringify(specOf({ arranged, says: question.says, option, on: new Set(), added: {}, measure: measured(question, way, how) }));
  };
  assert.match(draw('Used,Target\n-5,-10', 'gap', 'Meter'), /"min":-10/);
  const [, low, high] = /"yDomain":\[([-\d.]+),([-\d.]+)\]/.exec(draw('Day,Team,Heat\n2026-01-01,A,-10\n2026-01-02,A,-9\n2026-01-01,B,-10\n2026-01-02,B,-9', 'lines', 'A small chart for each'))!;
  assert.ok(Number(low) <= -10 && Number(high) > -9);
});

test('dates are real ones, and what is left out is said, however they are written', () => {
  const days = (odd: string, ...more: string[]) => read(parseRows(`day;n\n${[...more, odd].map((day, i) => `${day};${i}`).join('\n')}`));
  const many = (write: (day: string) => string) => Array.from({ length: 12 }, (_, i) => write(String(i + 13)));
  for (const [odd, write] of [['2026-02-30', (day: string) => `2026-02-${day}`], ['02/13/2026', (day: string) => `${day}/02/2026`], ['TBC', (day: string) => `${day}/02/2026`], ['30 Feb 2026', (day: string) => `${day} Feb 2026`]] as const) {
    const from = days(odd, ...many(write));
    assert.deepEqual([from.kinds.day, from.rows[0]!.day, from.rows.at(-1)!.day, from.doubts.length], ['time', '2026-02-13', null, 1], odd);
    assert.ok(from.doubts[0]!.about.includes(`“${odd}”`), odd);
  }
  // The way most are written is kept when a person says they are times.
  const mixed = parseRows(`day,n\n${Array.from({ length: 10 }, (_, i) => `2026-02-${i + 13},${i}`).join('\n')}\n03/02/2026,10`);
  for (const from of [read(mixed), read(mixed, { day: 'time' })]) assert.equal(from.rows.filter((row) => row.day).length, 10);
  // A time of day has no place among dates.
  assert.deepEqual(read(parseRows('t,n\n09:30,4\n2026-01-01T10:00Z,5'), { t: 'time' }).rows.map((row) => row.t), [null, '2026-01-01T10:00:00']);
  // What a person says goes before how it looks.
  const slashed = parseRows('Day,Value\n01/02/2026,1\n02/02/2026,2');
  assert.deepEqual([read(slashed, { Day: 'number' }).rows[0]!.Day, read(slashed, { Day: 'name' }).rows[0]!.Day, read(slashed, { Day: 'month-first' }).rows[0]!.Day], [null, '01/02/2026', '2026-01-02']);
});

test('a column can be called anything, and ids stay as they are', () => {
  assert.deepEqual(read(parseRows('constructor,n\na,1\nb,2')).kinds, { constructor: 'name', n: 'number' });
  assert.equal(codeOf({ el: 'DataTable', props: { data: parseRows('__proto__,n\na,1') } }, '').includes("['__proto__']: 'a'"), true);
  assert.equal(read(parseRows('Product,n\n007,1\n008,2\n009,3\n010,4\n011,5\nunknown,6')).rows[0]!.Product, '007');
  assert.deepEqual(answers(read(parseRows('How many\na\na\nb'))).map(({ arranged }) => arranged.rows)[0], [{ 'How many': 'a', 'How many (2)': 2 }, { 'How many': 'b', 'How many (2)': 1 }]);
});

test('times keep what the file says of them: no day, and no month', () => {
  const clock = read(parseRows(`time,latency_ms\n${Array.from({ length: 300 }, (_, i) => `${String(9 + Math.floor(i / 60)).padStart(2, '0')}:${String(i % 60).padStart(2, '0')},${i >= 120 && i < 125 ? 900 : 10}`).join('\n')}`));
  for (const { question, arranged } of answers(clock)) assert.doesNotMatch(`${JSON.stringify(arranged.rows)}${finding(arranged, question.says)}`, /2026|Jan/);
  const years = read(parseRows(`Year,Kind\n${[2015, 2015, 2016, 2018, 2018, 2018, 2019].flatMap((year) => [year, year]).map((year) => `${year},a`).join('\n')}`));
  assert.deepEqual(answers(years).find(({ question }) => question.id === 'busy')!.arranged.rows.map((row) => [row.Year, row['How many']]).toSorted(), [['2015', 4], ['2016', 2], ['2017', 0], ['2018', 6], ['2019', 2]]);
});

test('three months and three years are enough for a step, and a column called Failed can be a count', () => {
  for (const from of [2016, 2017, 2018]) assert.deepEqual(everies([0, 1, 2].map((more) => String(from + more))), ['year']);
  for (let from = 1; from <= 10; from += 1) assert.ok(everies([0, 1, 2].map((more) => `2026-${String(from + more).padStart(2, '0')}`)).includes('month'));
  for (const name of ['Failed requests', 'Failed', 'How many left']) {
    const { question, arranged } = answers(read(parseRows(`Day,${name}\n2026-01-01,10\n2026-01-02,20\n2026-01-03,30`))).find((one) => one.question.id === 'change')!;
    assert.equal(finding(arranged, question.says), `${name} rose from 10 to 30`);
  }
});

test('a sentence holds after rounding, and the code writes numbers as the chart does', async () => {
  const halves = read(parseRows(`n\n${'0\n'.repeat(10)}${'100.6\n'.repeat(10)}`));
  const { arranged } = answers(halves)[0]!;
  assert.match(finding(arranged, 'distribution')!, /one in ten is about 101 or more$/);
  await fc.assert(fc.property(fc.double({ min: -1e6, max: 1e6, noNaN: true }), fc.constantFrom('ms', '%', 's'), (value, unit) => {
    const spec = specOf({ arranged: { rows: [{ a: 'x', n: 1 }, { a: 'y', n: 2 }], kinds: {}, unit, partial: false, facts: { rows: 2, fields: [{ name: 'a', kind: 'name', distinct: 2 }, { name: 'n', kind: 'number', distinct: 2 }], shape: 'names', names: 2, groups: 2, most: 2, moments: 0, days: 0, numbers: 1, least: 1 } }, says: 'ranking', option: { name: 'Bars', chart: 'BarChart', good: '', catch: '' }, on: new Set(), added: {}, measure: 'n' });
    const format = spec.props.formatValue as ((value: number) => string) & { code: string };
    assert.equal((new Function(`return ${format.code}`)() as (value: number) => string)(value), format(value));
  }));
});

test('what a person picks out is on the chart, and the charts hold every line', () => {
  const draw = (text: string, id: string, chart: string, pick?: string) => {
    const { question, way, how, arranged } = answers(read(parseRows(text))).find((one) => one.question.id === id)!;
    const option = shortlist(arranged.facts, question.says).options.find((one) => one.name === chart)!;
    return JSON.stringify(specOf({ arranged, says: question.says, option, on: new Set(['pick']), added: { pick }, measure: measured(question, way, how) }));
  };
  const teams = `Team,Sales\n${Array.from({ length: 30 }, (_, i) => `T${i},${100 - i}`).join('\n')}`;
  assert.match(draw(teams, 'rank', 'Bars for the top ten', 'T29'), /"label":"T29","value":71,"accent":"primary".*19 more are not shown/);
  const lines = `Day,Team,Sales\n${[1, 2].flatMap((day) => Array.from({ length: 7 }, (_, i) => `2026-01-0${day},T${i},${i * day}`)).join('\n')}`;
  assert.match(draw(lines, 'lines', 'One line picked out'), /"emphasisSeriesId":"T6"/);
  assert.match(draw(lines, 'lines', 'One line picked out', 'T2'), /"emphasisSeriesId":"T2"/);
  assert.match(draw('Day,Temp A,Temp B\n2026-01-01,10,-10\n2026-01-02,20,-9', 'change', 'A small chart for each'), /"yDomain":\[-10,/);
  for (const from of [-5, 0]) {
    const cold = read(parseRows(`time,Temp\n${Array.from({ length: 300 }, (_, i) => `2026-01-${String((i % 28) + 1).padStart(2, '0')}T${String(i % 24).padStart(2, '0')}:10,${from + (i % 9)}`).join('\n')}`));
    assert.ok(answers(cold).every(({ question, arranged }) => shortlist(arranged.facts, question.says).options.every((option) => option.chart !== 'LatencyHeatmap')));
  }
});

test('words from a file do not change the code around them', () => {
  const code = codeOf({ el: 'BarChart', props: { data: [{ label: '<North team', value: 1 }, { label: 'a\r\nb', value: 2 }] } }, '');
  assert.match(code, /import \{ BarChart(, type \w+)? \}/);
  assert.match(code, /'a\\r\\nb'/);
});

test('a gauge reaches its target', () => {
  const { question, way, how, arranged } = answers(read(parseRows('Used,Target\n68,800'))).find(({ question: { says } }) => says === 'deviation' || says === 'magnitude')!;
  const option = shortlist(arranged.facts, question.says).options.find((one) => one.chart === 'Gauge')!;
  const spec = specOf({ arranged, says: question.says, option, on: new Set(), added: {}, measure: measured(question, way, how) });
  assert.match(JSON.stringify(spec), /"target":800,"max":800/);
});

test('a step on which nothing happened counts none', () => {
  const from = read(parseRows(`day,what\n${'2026-01-01,a\n'.repeat(10)}2026-01-04,a\n2026-01-05,b`));
  const question = questions(from, columnsOf(from)).find((one) => one.id === 'busy')!;
  assert.deepEqual(arrange(from, question, undefined, { how: 'total', every: 'day' }).rows.map((row) => row['How many']).toSorted(), [0, 0, 1, 1, 10]);
});

test('every chart sent to is one the package has, and every branch can show the rows today', () => {
  const sent = new Set<string>();
  for (const shape of Object.values(TREE)) for (const leaf of Object.values(shape)) {
    assert.equal(leaf.branches.at(-1)!.upTo, Infinity);
    for (const branch of leaf.branches) { assert.ok(branch.options.some((option) => option.chart)); for (const option of branch.options) if (option.chart) sent.add(option.chart); }
  }
  assert.ok(Object.keys(EXTRAS).every((chart) => sent.has(chart)));
});

const value = fc.oneof(fc.integer({ min: -1e6, max: 1e6 }), fc.integer({ min: 200, max: 504 }), fc.double({ noNaN: true, min: -1e12, max: 1e12 }), fc.constantFrom('web', 'api', 'failed', 'passed', '東京', '2026-01-02', '2026-03', '2026-01-02T10:20', '2026-01-02 10:20:30 UTC', '2026-01-02T10:20:30+05', '2026-13-45', '2026-02-30', '13/02/2026', '30 Feb 2026', '007', '09:30', ''), fc.string(), fc.constant(null));
/** Columns of one kind, as most files have, and some of anything at all. */
const column = fc.oneof(fc.constant(value), fc.constant(fc.integer({ min: 0, max: 900 }) as fc.Arbitrary<string | number | null>), fc.constant(fc.constantFrom('a', 'b', 'c') as fc.Arbitrary<string | number | null>), fc.constant(fc.integer({ min: 0, max: 5000 }).map((minutes) => new Date(Date.UTC(2026, 0, 1) + minutes * 60_000).toISOString().slice(0, 16)) as fc.Arbitrary<string | number | null>));
const table = fc.array(fc.tuple(fc.oneof(fc.constantFrom('From', 'To', 'Year', 'City', 'Day', 'status', 'duration_ms', 'sales', 'cpu'), fc.string({ minLength: 1 }).filter((name) => name !== '__proto__')), column), { minLength: 1, maxLength: 6 })
  .map((columns) => [...new Map(columns).entries()])
  .chain((columns) => fc.array(fc.tuple(...columns.map(([, cells]) => cells)), { minLength: 1, maxLength: 60 }).map((rows): Row[] => rows.map((row) => Object.fromEntries(columns.map(([name], i) => [name, row[i]!])))));

/** What a person says each column is, right or wrong. */
const said = fc.array(fc.option(fc.constantFrom<Answer>('number', 'name', 'time', 'place', 'skip', 'day-first', 'month-first'), { nil: undefined, freq: 2 }), { minLength: 6, maxLength: 6 });
test('whatever the rows are, and are said to be, each question ends in a chart that can be drawn and a sentence that is not broken', async () => {
  await fc.assert(fc.property(table, said, (rows, kinds) => {
    const told = Object.fromEntries(Object.keys(rows[0]!).flatMap((name, i) => (kinds[i] ? [[name, kinds[i]]] : [])));
    for (const { question, way, how, arranged } of answers(read(rows, told))) {
      assert.ok(arranged.rows.length > 0, question.id);
      const { options } = shortlist(arranged.facts, question.says);
      assert.ok(options.length > 0, question.id);
      const said = finding(arranged, question.says);
      // A column may be called anything at all, so only its numbers can be wrong.
      if (said) assert.doesNotMatch(said.replaceAll(/[^\s]*\d[^\s]*/g, ''), /\b(NaN|∞)\b/);
      for (const option of options) {
        if (!option.chart) continue;
        const on = new Set(extras(arranged.facts, question.says, option.chart).filter((extra) => extra.how).map((extra) => extra.id));
        const spec = specOf({ arranged, says: question.says, option, on, added: { limit: 5 }, measure: measured(question, way, how) });
        assert.doesNotMatch(JSON.stringify(spec, (_, one: unknown) => (typeof one === 'number' && !Number.isFinite(one) ? 'BROKEN' : one)), /BROKEN/);
        codeOf(spec, said ?? '');
      }
    }
  }), { numRuns: 600 });
});

/** The chart people usually want for a question about an example. */
const usual = (file: string, id: string, name?: string) => {
  const { question, arranged, usual: way, how } = answer(file, id);
  const { options } = shortlist(arranged.facts, question.says);
  const option = name ? options.find((one) => one.name === name)! : options[0]!;
  return { name: option.name, spec: specOf({ arranged, says: question.says, option, on: new Set(), added: {}, measure: measured(question, way, how) }) };
};
test('sends names in pairs, several readings and places to the chart for them, set up for the rows', () => {
  const tickets = usual('tickets.csv', 'pairs');
  assert.deepEqual([tickets.name, tickets.spec.props.colorStrategy], ['Bars side by side', 'ordered']);
  assert.deepEqual((tickets.spec.props.data as { series: string }[]).slice(0, 3).map((bar) => bar.series), ['Low', 'Medium', 'High']);
  assert.equal(usual('tickets.csv', 'parts').spec.props.stacked, true);
  assert.equal(finding(answer('tickets.csv', 'parts').arranged, 'part'), 'Mail has the most, 55');
  assert.deepEqual((usual('tickets.csv', 'share', 'One stacked bar').spec.props.data as { series: string }[]).map((bar) => bar.series), ['Mail', 'Search', 'Admin', 'Cart']);
  const errors = usual('errors-by-day.csv', 'pairs');
  assert.deepEqual([errors.name, errors.spec.el, errors.spec.props.columns], ['Grid of shaded cells', 'HeatGrid', ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']]);
  assert.equal(usual('responses.csv', 'together').spec.props.grouped, true);
  assert.equal(usual('lead-times.csv', 'spreads').spec.el, 'BoxPlot');
  const sales = usual('sales.csv', 'moved');
  assert.deepEqual([sales.spec.el, (sales.spec.props.moments as string[])[0]], ['RankChart', 'Jan']);
});

test('sends each new kind of row to the chart for it', () => {
  const loads = usual('page-loads.csv', 'apart');
  assert.deepEqual([loads.spec.el, loads.spec.props.fromLabel, loads.spec.props.toLabel], ['DumbbellChart', 'Before', 'After']);
  assert.equal((loads.spec.props.rows as { label: string }[])[0]!.label, 'Checkout');
  assert.deepEqual(asks('sign-up.csv'), ['Where do most drop out?']);
  const steps = usual('sign-up.csv', 'drop');
  assert.deepEqual([steps.spec.el, (steps.spec.props.steps as { label: string }[])[0]!.label], ['FunnelChart', 'Visited']);
  const scores = usual('scores.csv', 'lines');
  assert.deepEqual([scores.spec.el, scores.spec.props.fromLabel, scores.spec.props.toLabel], ['SlopeChart', '2025', '2026']);
  const { steps: changes } = usual('budget-change.csv', 'zero', 'Steps to a total').spec.props as { steps: { label: string; change?: number; total?: boolean }[] };
  assert.deepEqual([changes.length, changes.at(-1)], [7, { label: 'Total', total: true }]);
  assert.equal(usual('cloud-bill.csv', 'share', 'Boxes by size').spec.el, 'Treemap');
  assert.equal(new Set((usual('tickets.csv', 'parts', 'Boxes by size').spec.props.items as { group: string }[]).map((item) => item.group)).size, 3);
  assert.equal(usual('service-calls.csv', 'flow', 'Bands by size').spec.el, 'SankeyChart');
  assert.deepEqual((usual('orders.csv', 'change', 'Calendar').spec.props.days as unknown[]).length, 70);
  assert.equal(usual('cities.csv', 'measures').spec.props.sizeLabel, 'Stores');
  const pairs = usual('services.csv', 'measures').spec.props;
  assert.deepEqual([pairs.scale, pairs.columns], ['diverging', ['Requests', 'Latency', 'Errors', 'Age']]);
  assert.equal(finding(answer('services.csv', 'measures').arranged, 'correlation'), 'Requests and latency are the closest: they rise together');
  assert.deepEqual(['A dot for each reading', 'A smooth shape for each name'].map((name) => usual('lead-times.csv', 'spreads', name).spec.props.shape), ['dots', 'violin']);
  assert.equal(usual('requests.csv', 'spreads', 'A row of hills').spec.props.shape, 'ridge');
});

test('two numbers are only put on one scale where they can share it', () => {
  const asked = (head: string, rows: string) => { const from = read(parseRows(`${head}\n${rows}`)); return questions(from, columnsOf(from)).map((question) => question.id); };
  assert.ok(asked('Page,Before (ms),After (ms)', 'a,100,90\nb,120,140').includes('apart'));
  assert.ok(!asked('File,Lines,Commits', 'a,900,12\nb,700,20').includes('apart'));
  assert.ok(!asked('Page,Load (ms),CPU %', 'a,90,80\nb,70,60').includes('apart'));
});

test('asks where people drop out only of counts that fall from step to step', () => {
  const asked = (head: string, rows: string) => { const from = read(parseRows(`${head}\n${rows}`)); return questions(from, columnsOf(from)).map((question) => question.id); };
  assert.deepEqual(asked('Stage,Users', 'Saw it,900\nTried it,300\nKept it,300'), ['drop']);
  for (const head of ['Stage,Duration_ms', 'Stage,Cost']) assert.ok(asked(head, 'Build,100\nTest,90\nDeploy,80').includes('rank'));
  assert.ok(asked('Stage,Users', 'Build,100\nTest,80\nDeploy,90').includes('rank'));
  const two = asked('Stage,Users 2025,Users 2026', 'Saw it,900,800\nTried it,300,400\nKept it,200,300');
  assert.ok(two.includes('drop') && two.includes('apart'));
  assert.ok(asked('Stage,Users', 'Saw it,900\nTried it,\nKept it,100\nPaid,50').includes('rank'));
});

test('says where the largest share drops out, as the funnel does', () => {
  const from = read(parseRows('Stage,Users\nVisited,1000\nRegistered,500\nPaid,100'));
  const [question] = questions(from, columnsOf(from));
  assert.equal(finding(arrange(from, question!, undefined, { how: 'total', every: 'given' }), 'flow'), 'Most drop out after Registered: 400 of 500');
});

test('the tree shows every way that rows can be laid out', () => {
  assert.deepEqual(KINDS.flatMap(({ shapes }) => shapes).sort(), Object.keys(SHAPES).sort());
});

test('two columns that differ only in what they are measured in keep their names', () => {
  const from = read(parseRows(`Latency (ms),Latency (seconds),Errors\n${Array.from({ length: 12 }, (_, i) => `${i * 100},${i / 10},${(i * 7) % 5}`).join('\n')}`));
  const question = questions(from, columnsOf(from)).find((one) => one.id === 'measures')!;
  const arranged = arrange(from, question, undefined, { how: 'middle', every: 'given' });
  const grid = shortlist(arranged.facts, 'correlation')!.options.find((option) => option.chart === 'HeatGrid')!;
  const spec = specOf({ arranged, says: 'correlation', option: grid, on: new Set(), added: {}, measure: question.of[0]! }) as Spec;
  assert.deepEqual(spec.props.columns, ['Latency (ms)', 'Latency (seconds)', 'Errors']);
  assert.equal(finding(arranged, 'correlation'), 'Latency (ms) and Latency (seconds) are the closest: they rise together');
});

test('the two ends of a line keep names that tell them apart', () => {
  const ends = (head: string) => {
    const from = read(parseRows(`Page,${head}\na,100,90\nb,120,140`));
    const question = questions(from, columnsOf(from)).find((one) => one.id === 'apart')!;
    const arranged = arrange(from, question, undefined, { how: 'middle', every: 'given' });
    const { props } = specOf({ arranged, says: 'deviation', option: shortlist(arranged.facts, 'deviation').options[0]!, on: new Set(), added: {}, measure: question.of[0]! }) as Spec;
    return [props.fromLabel, props.toLabel, question.ask];
  };
  assert.deepEqual([ends('Before_ms,After_ms'), ends('Latency_ms,Latency (ms)')], [['Before', 'After', 'Which page has the widest gap between before and after?'], ['Latency_ms', 'Latency (ms)', 'Which page has the widest gap between Latency_ms and Latency (ms)?']]);
});

test('columns that are named together never have the same name', () => {
  const column = fc.array(fc.constantFrom('Latency', 'latency', ' (ms)', ' (seconds)', '_ms'), { minLength: 1, maxLength: 3 }).map((parts) => parts.join(''));
  fc.assert(fc.property(fc.uniqueArray(column, { maxLength: 5 }), (names) => [plainAll(names), insideAll(names), [...plainAll(names).slice(0, 1), ...insideAll(names).slice(1)]].every((said) => new Set(said).size === names.length)));
});

test('offers a calendar only where each reading has a day to itself', () => {
  const offered = (more: readonly string[]) => {
    const from = read(parseRows(`Time,Latency (ms)\n${[...Array.from({ length: 70 }, (_, i) => new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10)), ...more].map((time, i) => `${time},${100 + (i % 7)}`).join('\n')}`));
    const question = questions(from, columnsOf(from)).find((one) => one.id === 'change')!;
    return shortlist(arrange(from, question, undefined, { how: 'middle', every: 'given' }).facts, 'change')!.options.some((option) => option.chart === 'CalendarGrid');
  };
  assert.deepEqual([offered([]), offered(['2026-03-10T12:00', '2026-03-11T12:00'])], [true, false]);
});

test('names with an order of their own keep it, and others have none', () => {
  assert.deepEqual(inSteps(['High', 'low', 'Medium']), ['low', 'Medium', 'High']);
  assert.deepEqual(inSteps(['25–34', '18–24', '65+']), ['18–24', '25–34', '65+']);
  assert.deepEqual(inSteps(['March', 'January', 'May']), ['January', 'March', 'May']);
  assert.deepEqual(inSteps(['65–74', 'Over 75', '18–24', 'Under 18']), ['Under 18', '18–24', '65–74', 'Over 75']);
  assert.deepEqual(inSteps(['100–200', '<100']), ['<100', '100–200']);
  assert.equal(inSteps(['web', 'low']), undefined);
  assert.equal(inSteps(['18–24', 'Unknown']), undefined);
  assert.deepEqual(shortTimes(['2026-10-12T10:20', '2026-10-12T11:20']), ['10:20', '11:20']);
  assert.deepEqual(shortTimes(['2025-12', '2026-01']), ['Dec 2025', 'Jan 2026']);
  assert.deepEqual(shortTimes(['2026-01-01T10:00:00', '2026-01-01T10:00:10']), ['10:00:00', '10:00:10']);
  assert.deepEqual(shortTimes(['2026-01-01T10:00:00', '2026-01-01T10:00:10', '2026-01-02T10:00:00']), ['10:00:00 on 1 Jan', '10:00:10 on 1 Jan', '10:00:00 on 2 Jan']);
});

/** Everything in a chart that is drawn: a mark for each, and a chart for each. */
const drawn = (spec: Spec): number => {
  const { rows, data, series } = spec.props as Record<string, readonly { values?: readonly unknown[] }[] | undefined>;
  return 1 + (series ?? []).length + (spec.el === 'DataTable' ? 0 : [...(rows ?? []), ...(data ?? [])].reduce((all, row) => all + (spec.el === 'BoxPlot' ? 1 : row.values?.length ?? 1), 0)) + (spec.children ?? []).reduce<number>((all, child) => all + (typeof child === 'string' ? 0 : drawn(child)), 0);
};
test('a file with thousands of names is not drawn as a mark for each of them', () => {
  const many = Array.from({ length: 10_000 }, (_, i) => i);
  const files = {
    'pairs, twice each': many.map((i) => ({ customer: `c${i % 5000}`, product: `p${i % 5000}`, sales: i })),
    'four of one': many.map((i) => ({ team: `t${i % 4}`, customer: `c${i % 5000}`, sales: i })),
    'times': many.map((i) => ({ customer: `c${i % 5000}`, month: i < 5000 ? '2026-01' : '2026-02', sales: i })),
  };
  const offered: string[] = [];
  for (const [file, rows] of Object.entries(files)) for (const { question, way, how, arranged } of answers(read(rows))) {
    const { options } = shortlist(arranged.facts, question.says);
    assert.ok(options.some((option) => option.chart), `${file}: ${question.id}`);
    for (const option of options.filter((one) => one.chart)) {
      offered.push(option.name);
      const size = drawn(specOf({ arranged, says: question.says, option, on: new Set(), added: {}, measure: measured(question, way, how) }));
      assert.ok(size <= (option.chart === 'TimeSeriesChart' ? 5001 : 2100), `${file}: ${question.id} as ${option.name} draws ${size}`);
    }
  }
  assert.ok(offered.length > 5);
});

test('what stacked bars are said to be is what they are', () => {
  const rows = ['Low', 'Medium', 'High'].flatMap((priority, i) => ['Mail', 'Cart'].map((team, j) => ({ team, priority, tickets: 5 + i * 2 + j })));
  const from = read(rows);
  const { question, arranged, way, how } = answers(from).find((one) => one.question.says === 'part' && one.arranged.facts.shape === 'grid')!;
  const option = shortlist(arranged.facts, 'part').options.find((one) => one.name === 'Stacked bars')!;
  const { data } = specOf({ arranged, says: 'part', option, on: new Set(), added: {}, measure: '' }).props as { data: { label: string; series: string }[] };
  assert.deepEqual([...new Set(data.map((bar) => bar.series))].sort(), ['Cart', 'Mail']);
  assert.equal(marks(question, arranged, way, how, 'Stacked bars'), 'A bar for each priority, made of a part for each team');
});

test('the steps of a thing keep their order where the first bars do not have them all', () => {
  const from = read(['A,High,100', 'B,Low,30', 'B,High,20', 'C,Low,10', 'C,High,5'].map((line) => { const [team, priority, tickets] = line.split(','); return { team: team!, priority: priority!, tickets: Number(tickets) }; }));
  const { question, arranged } = answers(from).find((one) => one.arranged.facts.shape === 'grid')!;
  const option = { ...shortlist(arranged.facts, question.says).options[0]!, name: 'Bars side by side', chart: 'BarChart' };
  const { data, seriesOrder, colorStrategy } = specOf({ arranged, says: question.says, option, on: new Set(), added: {}, measure: '' }).props as { data: { label: string }[]; seriesOrder: string[]; colorStrategy: string };
  assert.deepEqual([[...new Set(data.map((bar) => bar.label))], seriesOrder, colorStrategy], [['A', 'B', 'C'], ['Low', 'High'], 'ordered']);
});

test('what stacked bars are said to be is so for names of any kind and number', async () => {
  const name = fc.constantFrom('1', '2', 'b', 'a');
  await fc.assert(fc.property(fc.uniqueArray(name, { minLength: 2, maxLength: 2 }), fc.integer({ min: 2, max: 4 }), fc.integer({ min: 2, max: 4 }), ([one, other], ones, others) => {
    const rows = Array.from({ length: ones * others }, (_, i) => ({ [one!]: `x${i % ones}`, [other!]: `y${Math.floor(i / ones)}`, tickets: i + 1 }));
    for (const { question, arranged, way, how } of answers(read(rows, { [one!]: 'name', [other!]: 'name' })).filter((each) => each.question.says === 'part' && each.arranged.facts.shape === 'grid')) {
      const { data } = specOf({ arranged, says: 'part', option: { name: 'Stacked bars', chart: 'BarChart', good: '', catch: '' }, on: new Set(), added: {}, measure: '' }).props as { data: { label: string; series: string }[] };
      const [, bar, part] = /^A bar for each (.+), made of a part for each (.+)$/.exec(marks(question, arranged, way, how, 'Stacked bars'))!;
      const isIn = (column: string, value: string) => rows.some((row) => String((row as Record<string, unknown>)[column]) === value);
      assert.ok(isIn(bar!, data[0]!.label) && isIn(part!, data[0]!.series));
    }
  }));
});

/** One line over time, with a sample after every `step` hours. */
const overTime = (step: number, count: number) => read(Array.from({ length: count }, (_, i) => ({ time: new Date(Date.UTC(2026, 0, 1) + i * step * 3_600_000).toISOString().slice(0, 16), load: 50 + (i % 5) })));
test('what is usual is offered where there is enough to say so, and is then on the chart and in its code', () => {
  const offered = (from: Reading) => answers(from).flatMap(({ question, arranged }) => {
    if (!extras(arranged.facts, question.says, 'TimeSeriesChart').some((extra) => extra.id === 'band')) return [];
    const option = shortlist(arranged.facts, question.says).options.find((one) => one.chart === 'TimeSeriesChart');
    return option ? [specOf({ arranged, says: question.says, option, on: new Set(['band', 'trend']), added: {}, measure: 'load' })] : [];
  });
  for (const [from, every] of [[overTime(1, 24 * 8), undefined], [overTime(24, 70), '7 * 86_400_000']] as const) {
    const specs = offered(from);
    assert.ok(specs.length > 0);
    for (const spec of specs) {
      const [trend, line] = spec.props.series as { usual?: [number, number | null][]; points: unknown[] }[];
      assert.equal(trend!.usual, undefined);
      assert.equal(line!.usual!.length, line!.points.length);
      assert.ok(line!.usual!.filter(([, low]) => low !== null).length >= line!.usual!.length / 3);
      const code = codeOf(spec, '');
      assert.match(code, /usual: usualRange\(line\.points/);
      assert.equal(/every: (.+?) \}/.exec(code)?.[1], every);
    }
  }
  assert.equal(offered(overTime(1, 24 * 4)).length + offered(overTime(24, 20)).length + offered(overTime(24 * 31, 60)).length, 0);
});

test('a column called Trend has what is usual for it, as any other', () => {
  const from = read(Array.from({ length: 70 }, (_, i) => ({ day: new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10), Trend: 50 + (i % 5) })));
  const { question, arranged } = answers(from).find((one) => one.question.id === 'change')!;
  const option = shortlist(arranged.facts, question.says).options.find((one) => one.chart === 'TimeSeriesChart')!;
  for (const on of [['band'], ['band', 'trend']]) {
    const series = specOf({ arranged, says: question.says, option, on: new Set(on), added: {}, measure: '' }).props.series as { usual?: unknown }[];
    assert.deepEqual(series.map((one) => one.usual !== undefined), on.length > 1 ? [false, true] : [true]);
  }
});

test('the order of the rows changes nothing', async () => {
  await fc.assert(fc.property(table.chain((rows) => fc.tuple(fc.constant(rows), fc.shuffledSubarray(rows, { minLength: rows.length }))), ([rows, mixed]) => {
    const list = (from: Reading) => questions(from, columnsOf(from)).map((question) => question.id);
    const [one, other] = [read(rows), read(mixed)];
    assert.deepEqual(list(other), list(one));
  }), { numRuns: 400 });
});

test('no two questions about the same rows promise the same drawing', () => {
  const say = (file: string, id: string) => { const { question, arranged, usual, how } = answer(file, id); return marks(question, arranged, usual, how, shortlist(arranged.facts, question.says).options.find((option) => option.chart)!.name); };
  for (const { file } of FILES) {
    const said = questions(reading(file), columnsOf(reading(file))).filter((question) => question.id !== 'zero').map((question) => say(file, question.id));
    assert.deepEqual(said.filter((one, i) => said.indexOf(one) !== i), [], file);
  }
  assert.equal(say('requests.csv', 'rank'), 'A bar for each route (/search, /login and 3 more), showing the 95th percentile of duration');
  assert.equal(say('requests.csv', 'fails'), 'A bar for each route (/search, /login and 3 more), showing the share that failed');
});

test('a link in the tree opens an example that is offered that chart', () => {
  const all = Object.entries(examples());
  assert.ok(all.length > 30);
  for (const [place, example] of all) {
    assert.deepEqual(exampleIn(linkTo(example)), example);
    const { question, arranged } = answer(example.file, example.question);
    const { upTo, options } = shortlist(arranged.facts, question.says);
    assert.ok(options.some((option) => option.chart && option.name === example.option));
    assert.equal(placeOf(arranged.facts.shape, question.says, upTo, example.option), place);
  }
  assert.equal(exampleIn('#how-it-decides'), undefined);
});

test('a step starts at or before what is in it, and gives the same start for its own start', async () => {
  const steps: Every[] = ['minute', 'five minutes', 'hour', 'day', 'week', 'month'];
  await fc.assert(fc.property(fc.date({ min: new Date('1990-01-01'), max: new Date('2050-01-01'), noInvalidDate: true }), fc.constantFrom(...steps), (date, every) => {
    const text = date.toISOString().slice(0, 19);
    const start = startOf(text, every);
    assert.ok(start <= text);
    assert.equal(startOf(start, every), start);
  }));
  assert.equal(startOf('2026-10-14T10:00', 'week'), '2026-10-12');
  assert.deepEqual(everies(['2026-01-01', '2026-01-31']), ['day', 'week']);
});

test('reads back any words and numbers it is given as a table', async () => {
  await fc.assert(fc.property(fc.array(fc.record({ name: fc.stringMatching(/^[a-zA-Z"',;\n ]{0,12}x$/), amount: fc.integer() }), { minLength: 1 }), (rows) => {
    const text = ['name,amount', ...rows.map((row) => `"${row.name.replaceAll('"', '""')}",${row.amount}`)].join('\n');
    assert.deepEqual(parseRows(text), rows.map((row) => ({ name: row.name.trim(), amount: row.amount })));
  }));
  assert.deepEqual(parseRows('a;b;c;d\n£1,200;12%;007;n/a'), [{ a: 1200, b: 12, c: '007', d: null }]);
});

test('reads dates as people write them, and asks where there are two ways', () => {
  for (const [body, first, doubts] of [
    ['13/02/2026,1\n03/02/2026,2', '2026-02-13', 0], ['02/13/2026,1\n02/03/2026,2', '2026-02-13', 0], ['03/02/2026,1\n04/02/2026,2', '2026-02-03', 1],
    ['Jan 2026,1\nFeb 2026,2', '2026-01', 0], ['3 Mar 2026,1\n4 Mar 2026,2', '2026-03-03', 0],
  ] as const) {
    const { rows, kinds, doubts: asked } = read(parseRows(`day,n\n${body}`));
    assert.deepEqual([rows[0]!.day, kinds.day, asked.length], [first, 'time', doubts]);
  }
  assert.equal(read(parseRows('day,n\n03/02/2026,1\n04/02/2026,2'), { day: 'month-first' }).rows[0]!.day, '2026-03-02');
  assert.equal(read(parseRows('ts,ms\n1793872800,1\n1793872860,2')).rows[0]!.ts, '2026-11-05T10:00:00');
});

test('an id is a name, and is left out beside something better to group by', () => {
  assert.deepEqual(read(parseRows('order id,cost\n1001,5\n1002,6')).kinds, { 'order id': 'name', cost: 'number' });
  const body = Array.from({ length: 40 }, (_, i) => `A${i},2026-02-${String((i % 28) + 1).padStart(2, '0')},T${i % 3},${i}`).join('\n');
  assert.deepEqual(read(parseRows(`order id,date,team,hours\n${body}`)).kinds, { 'order id': 'skip', date: 'time', team: 'name', hours: 'number' });
});

test('the code it gives is correct TypeScript, for every chart of every example', () => {
  const files = new Map<string, string>();
  for (const { file } of FILES) for (const { question, way, how, arranged } of answers(reading(file))) for (const option of shortlist(arranged.facts, question.says).options) {
    if (!option.chart) continue;
    for (const on of [new Set<string>(), new Set(extras(arranged.facts, question.says, option.chart).filter((extra) => extra.how).map((extra) => extra.id))]) {
      const added = { limit: 5, change: '+3', event: { time: String(arranged.rows[0]![question.keys[0]!]), label: "It's here" } };
      files.set(`${import.meta.dirname}/printed-${files.size}.tsx`, codeOf(specOf({ arranged, says: question.says, option, on, added, measure: measured(question, way, how) }), finding(arranged, question.says) ?? ''));
    }
  }
  const options: ts.CompilerOptions = { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext, moduleResolution: ts.ModuleResolutionKind.Bundler, jsx: ts.JsxEmit.ReactJSX, strict: true, noEmit: true, skipLibCheck: true, types: [] };
  const host = ts.createCompilerHost(options);
  const { readFile, fileExists, getSourceFile } = host;
  host.readFile = (name) => files.get(name) ?? readFile(name);
  host.fileExists = (name) => files.has(name) || fileExists(name);
  host.getSourceFile = (name, ...rest) => (files.has(name) ? ts.createSourceFile(name, files.get(name)!, options.target!) : getSourceFile(name, ...rest));
  const program = ts.createProgram([...files.keys()], options, host);
  const wrong = ts.getPreEmitDiagnostics(program).map((one) => `${one.file?.fileName.split('/').at(-1)}: ${ts.flattenDiagnosticMessageText(one.messageText, ' ')}\n${one.file ? files.get(one.file.fileName)?.slice(0, 600) : ''}`);
  assert.ok(files.size > 100);
  assert.deepEqual(wrong.slice(0, 5), []);
});
