'use client';

import { useEffect, useEffectEvent, useMemo, useRef, useState, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { ArrowRightIcon, Button, Checkbox, CodeBlock, FileDrop, Input, Radio, RadioGroup, Select, TextArea, Wizard } from '@umbound/design-system';
import { Thumbnail } from '@/components/docs/Thumbnail';
import { codeOf, MOST } from '@/lib/charts/code';
import { exampleIn } from '@/lib/charts/examples';
import { finding } from '@/lib/charts/finding';
import { median, quantile } from '@/lib/charts/maths';
import { arrange, columnsOf, detail, marks, measured, questions, subjectOf, type Arranged, type Columns, type Detail, type Every, type Focus, type How, type Question } from '@/lib/charts/questions';
import { answerTo, given, parseRows, read, type Answer, type Reading } from '@/lib/charts/read';
import { SAMPLES } from '@/lib/charts/samples';
import { loudest, specOf, type Added } from '@/lib/charts/spec';
import { extras, shortlist, type Kind, type Option, type Row } from '@/lib/charts/tree';
import { write, writeTime } from '@/lib/charts/words';
import { ChartPreview } from './ChartPreview';

const MOST_ROWS = 20_000;
const PASTED = 'Pasted rows';
const UNREAD = 'I could not read rows from that. It needs a first line of column names, or a JSON list of objects.';
const NONE: ReadonlySet<string> = new Set();
const KINDS: Record<Kind | 'skip', string> = { number: 'Number', name: 'Name', time: 'Time', place: 'Place', skip: 'Not used' };
const SPAN: Record<Every, string> = { given: 'As in the file', minute: 'Each minute', 'five minutes': 'Every five minutes', hour: 'Each hour', day: 'Each day', week: 'Each week', month: 'Each month', year: 'Each year' };
const ROW = 'flex w-full cursor-pointer items-center justify-between gap-4 text-left text-content-primary';
const CHOICE = `${ROW} border border-edge-default bg-surface-base p-4 hover:border-edge-strong hover:bg-surface-raised aria-pressed:border-accent-primary`;

/** `limits` has one for each thing measured, or nothing where a person emptied it, because a limit in milliseconds means nothing to a count. */
interface Source { name: string; rows: readonly Row[]; cut: boolean; added: Added; limits: Readonly<Record<string, number | ''>> }
const measures = ({ of }: Question) => (typeof of === 'string' ? of : `column ${of[0]}`);
function open(name: string, text: string, added: Added = {}): Source {
  const all = parseRows(text);
  if (all.length === 0 || Object.keys(all[0]!).length === 0) throw new Error('no rows');
  return { name, rows: all.slice(0, MOST_ROWS), cut: all.length > MOST_ROWS, added, limits: {} };
}

/** What a column holds, in a few words: its ends, or its first few names. */
function holds(rows: readonly Row[], name: string, kind: Kind | 'skip') {
  const values = [...new Set(given(rows, name))];
  if (values.length === 0) return 'Empty';
  if (values.length === 1) return String(values[0]);
  if (kind === 'number') return `${write(quantile(values.map(Number), 0))} to ${write(quantile(values.map(Number), 1))}`;
  if (kind === 'time') { const all = values.map(String).sort(); return `${writeTime(all[0]!, all)} to ${writeTime(all.at(-1)!, all)}`; }
  return `${values.slice(0, 3).join(', ').slice(0, 60)}${values.length > 3 ? `, and ${values.length - 3} more` : ''}`;
}

/** A question, and everything worked out from how it is to be answered. */
interface Asked { question: Question; detail: Detail; how: How; every: Every; arranged: Arranged; measure: string; found?: string }
function ask(reading: Reading, columns: Columns, question: Question, chosen: { how?: How; every?: Every } = {}): Asked {
  const found = detail(reading, question, chosen.every);
  // With fewer readings for each point, a way to sum them up can be gone.
  const how = found.how.find((one) => one.how === chosen.how)?.how ?? found.usual.how;
  const { every } = found.usual;
  const arranged = arrange(reading, question, columns.outcome, { how, every });
  return { question, detail: found, how, every, arranged, measure: measured(question, { how, every }, found.how), found: finding(arranged, question.says) };
}
function understand(raw: readonly Row[], answers: Readonly<Record<string, Answer>>, focus: Focus) {
  const reading = read(raw, answers);
  const columns = columnsOf(reading, focus);
  return { reading, columns, asked: questions(reading, columns).map((question) => ask(reading, columns, question)) };
}

/** Lines and spreads are judged against a limit, and the other charts have nowhere to draw one. */
const takesLimit = ({ question, arranged }: Asked) => typeof question.of !== 'string' && question.of.length > 0 && subjectOf(question.of[0]!).limit === true && (arranged.facts.shape === 'time' || arranged.facts.shape === 'numbers');
const hasDetail = (asked: Asked) => asked.detail.how.length > 1 || asked.detail.every.length > 1 || takesLimit(asked);
const draws = (asked: Asked): readonly Option[] => shortlist(asked.arranged.facts, asked.question.says).options;

/** What is on, without what these rows have no place for. */
const suiting = (on: ReadonlySet<string>, { arranged, question }: Asked, chart: string | undefined): ReadonlySet<string> => { const can = extras(arranged.facts, question.says, chart).map((extra) => extra.id); return new Set([...on].filter((id) => can.includes(id))); };

/** The limit a person gave, unless they emptied it. */
const limitOf = (source: Source, question: Question) => { const limit = source.limits[measures(question)]; return limit === '' ? undefined : limit; };

type At = 'data' | 'columns' | 'question' | 'detail' | 'chart' | 'finish';
const Lines = ({ children }: { children: ReactNode }) => <ul className="m-0 list-none border-t border-edge-subtle p-0">{children}</ul>;

/** Takes somebody's rows, asks what people ask of data like theirs, and ends in a chart and its code. Nothing leaves the browser. */
export function ChartTool() {
  const [at, setAt] = useState<At>('data');
  const [source, setSource] = useState<Source>();
  const [answers, setAnswers] = useState<Readonly<Record<string, Answer>>>({});
  const [focus, setFocus] = useState<Focus>({});
  const [problem, setProblem] = useState<'file' | 'pasted'>();
  const [pasted, setPasted] = useState('');
  const [wanted, setWanted] = useState<string>();
  const [chosen, setChosen] = useState<{ how?: How; every?: Every }>({});
  const [picked, setPicked] = useState<string>();
  const [on, setOn] = useState<ReadonlySet<string>>(NONE);
  const [headline, setHeadline] = useState<string>();
  /** Counts what was picked, so a file that is read slowly does not replace what was picked after it. */
  const picks = useRef(0);

  const known = useMemo(() => (source ? understand(source.rows, answers, focus) : undefined), [source, answers, focus]);
  const question = known?.asked.find((one) => one.question.id === wanted)?.question;
  const asked = useMemo(() => (known && question ? ask(known.reading, known.columns, question, chosen) : undefined), [known, question, chosen]);
  const options = asked ? draws(asked) : [];
  const option = options.find((one) => one.name === picked && one.chart);

  const choose = (next: string | undefined) => { setWanted(next); setChosen({}); setPicked(undefined); setOn(NONE); setHeadline(undefined); };
  const answer = (next: Readonly<Record<string, Answer>>) => { setAnswers({ ...answers, ...next }); choose(undefined); };
  const look = (next: Focus) => { setFocus({ ...focus, ...next }); choose(undefined); };
  const add = ({ limit, ...next }: Adding) => { if (source && question) setSource({ ...source, added: { ...source.added, ...next }, limits: limit === undefined ? source.limits : { ...source.limits, [measures(question)]: limit } }); };
  /** Takes the rows, and stops to ask about them only where something in them is unclear. */
  const take = (name: string, text: string, added?: Added) => {
    picks.current += 1;
    try {
      const next = open(name, text, added);
      const { reading, columns, asked: can } = understand(next.rows, {}, {});
      setSource(next.added.limit === undefined ? next : { ...next, limits: { [`column ${columns.focus.number}`]: next.added.limit } }); setAnswers({}); setFocus({}); setProblem(undefined); choose(undefined);
      setAt(next.cut || reading.doubts.length > 0 || can.length === 0 ? 'columns' : 'question');
    } catch { setProblem(name === PASTED ? 'pasted' : 'file'); }
  };
  const load = async ([file]: File[]) => {
    if (!file) return;
    picks.current += 1;
    const pick = picks.current;
    const text = await file.text();
    if (pick === picks.current) take(file.name, text);
  };

  /** Opens the example a chart in the tree links to, such as `#example=polls.csv&question=when`. */
  const follow = useEffectEvent(() => {
    const example = exampleIn(window.location.hash);
    const sample = example && Object.values(SAMPLES).flat().find((one) => one.file === example.file);
    if (!sample) return;
    // So that the same link works a second time.
    window.history.replaceState(null, '', window.location.pathname);
    // From one chart to another is not a step, and the wizard goes to its heading only on a step.
    if (at === 'chart') flushSync(() => setAt('data'));
    take(sample.file, sample.text(), { event: sample.event, limit: sample.limit });
    setWanted(example.question); setPicked(example.option); setAt('chart');
  });
  useEffect(() => {
    const listen = () => follow();
    listen();
    window.addEventListener('hashchange', listen);
    return () => window.removeEventListener('hashchange', listen);
  }, []);

  const steps = [
    { id: 'data', label: 'Your data', answer: source?.name },
    { id: 'columns', label: 'Columns', answer: known && known.asked.length > 0 ? Object.keys(known.reading.kinds).filter((name) => known.reading.kinds[name] !== 'skip').join(', ') : undefined },
    { id: 'question', label: 'Question', answer: asked?.question.ask },
    // Left out when there is nothing to settle, so that Back does not stop there.
    ...(asked && !hasDetail(asked) ? [] : [{ id: 'detail', label: 'Numbers', answer: asked && (at !== 'detail' ? (asked.detail.how.length > 0 || asked.every !== 'given' ? asked.measure : 'Every reading') : undefined) }]),
    { id: 'chart', label: 'Chart', answer: option?.name },
    { id: 'finish', label: 'Finish' },
  ];
  const shared = { label: 'Choose a chart', steps, current: at, onStepChange: (id: string) => setAt(id as At) };
  const onward = (to: At, words = 'Continue', disabled = false) => <Button variant="primary" weight="strong" disabled={disabled} onClick={() => setAt(to)}>{words} <ArrowRightIcon size="sm" aria-hidden /></Button>;

  if (at === 'columns' && source && known) {
    const { doubts, kinds, rows } = known.reading;
    const none = known.asked.length === 0;
    return (
      <Wizard {...shared} title={doubts.length > 0 ? 'I need to check something' : 'Here is how I read it'} next={onward('question', 'That’s right', none)}
        lead={none ? 'There is nothing to draw in these rows yet. A chart needs a number, a date, or a name that is used more than once.' : source.cut ? `Only the first ${write(MOST_ROWS)} rows are used.` : undefined}>
        <div className="grid gap-8">
          {doubts.map((doubt) => (
            <RadioGroup key={doubt.column} legend={`${doubt.column}: ${doubt.about}`} value={answerTo(answers, doubt.column) ?? doubt.choices[0]!.answer} onValueChange={(next) => answer({ [doubt.column]: next as Answer })}>
              {doubt.choices.map((choice) => <Radio key={choice.answer} value={choice.answer} label={choice.label} />)}
            </RadioGroup>
          ))}
          <Lines>{Object.keys(source.rows[0]!).map((name) => (
            <li key={name} className="m-0 flex items-center justify-between gap-4 border-b border-edge-subtle py-3">
              <span className="min-w-0"><span className="block type-label">{name}</span><span className="block type-note break-words text-content-secondary">{holds(rows, name, kinds[name] ?? 'name')}</span></span>
              <span className="w-36 shrink-0"><Select native aria-label={`${name} is a`} value={kinds[name] ?? 'skip'} onValueChange={(kind) => answer({ [name]: kind as Kind })} options={Object.entries(KINDS).map(([value, label]) => ({ value, label }))} /></span>
            </li>))}</Lines>
        </div>
      </Wizard>
    );
  }

  if (at === 'question' && known) {
    const { numbers, names, focus: now } = known.columns;
    const subject = now.number ? subjectOf(now.number) : undefined;
    const grouped = names.length > 1 && !known.asked.some((one) => one.question.id === 'flow');
    return (
      <Wizard {...shared} title="What do you want to know?"
        lead={subject && !['a number', 'a score'].includes(subject.id) ? `“${now.number}” looks like ${subject.id}, so these are the usual questions. Each says what it would draw, and what it finds.` : 'The same rows can answer any of these. Each says what it would draw, and what it finds.'}>
        {numbers.length > 1 || grouped ? (
          <div className="mb-6 grid max-w-xl gap-4 sm:grid-cols-2">
            {numbers.length > 1 ? <Select native label="Ask about" value={now.number} onValueChange={(number) => look({ number })} options={numbers.map((value) => ({ value, label: value }))} /> : null}
            {grouped ? <Select native label="Group by" value={now.name} onValueChange={(name) => look({ name })} options={names.map((value) => ({ value, label: value }))} /> : null}
          </div>
        ) : null}
        <div className="grid gap-3" data-part="questions">
          {known.asked.map((one) => {
            const drawn = draws(one).find((option) => option.chart);
            return <button key={one.question.id} type="button" aria-pressed={one.question.id === wanted} className={CHOICE} onClick={() => { if (one.question.id !== wanted) choose(one.question.id); setAt(hasDetail(one) ? 'detail' : 'chart'); }}>
              {drawn?.chart ? <Thumbnail name={drawn.chart} className="hidden shrink-0 border border-edge-subtle sm:block" /> : null}
              <span className="min-w-0 flex-1">
                <span className="block type-body type-strong">{one.question.ask}</span>
                {drawn ? <span className="mt-1 block type-note break-words text-content-secondary">{marks(one.question, one.arranged, one, one.detail.how, drawn.name)}.</span> : null}
                {one.found ? <span className="mt-1 block type-note text-content-primary">{one.found}.</span> : null}
              </span>
              <ArrowRightIcon size="md" aria-hidden className="shrink-0" />
            </button>;
          })}
        </div>
      </Wizard>
    );
  }

  if (at === 'detail' && source && asked) {
    const { how, every, each, size } = asked.detail;
    const limit = takesLimit(asked);
    const unit = asked.arranged.unit;
    return (
      <Wizard {...shared} next={onward('chart')}
        title={how.length > 1 ? `Which number should stand for each ${each}?` : every.length > 1 ? 'How often should there be a point?' : 'Is there a limit?'}
        lead={how.length > 1 ? `There are about ${write(Math.round(size))} readings for each ${each}, and a chart can show only one or a few.` : asked.question.note}>
        <div className="grid gap-8">
          {how.length > 1 ? (
            <RadioGroup aria-label={`Which number should stand for each ${each}?`} value={asked.how} onValueChange={(next) => { setChosen({ ...chosen, how: next as How }); setHeadline(undefined); }}>
              {how.map((one) => <Radio key={one.how} value={one.how} label={one.value === undefined ? one.name : `${one.name}: ${write(one.value, unit)} overall`} helperText={`${one.why}.${one.careful ? ` ${one.careful}` : ''}`} />)}
            </RadioGroup>
          ) : null}
          {every.length > 1 ? <div className="max-w-60"><Select native label="One point for" value={asked.every} onValueChange={(next) => { setChosen({ ...chosen, every: next as Every }); setHeadline(undefined); }} options={every.map((value) => ({ value, label: SPAN[value] }))} /></div> : null}
          {limit ? (
            <div className="max-w-80"><Input label={`A limit it should stay under${unit ? ` (${unit})` : ''}`} type="number" inputMode="decimal" value={on.has('limit') ? source.limits[measures(asked.question)] ?? '' : ''} helperText="Leave it empty if there is none."
              onChange={(event) => { const { value } = event.target; setOn(value === '' ? new Set([...on].filter((id) => id !== 'limit')) : new Set([...on, 'limit'])); if (value !== '') add({ limit: Number(value) }); }} /></div>
          ) : null}
        </div>
      </Wizard>
    );
  }

  if (at === 'chart' && source && asked) {
    const drawn = options.filter((one) => one.chart);
    const missing = options.filter((one) => !one.chart).map((one) => one.name.toLowerCase());
    return (
      <Wizard {...shared} title="Which one do you prefer?" lead={drawn.length > 1 ? 'These all work, and are drawn with your data. The first is the usual choice.' : 'This is the one that works, drawn with your data.'}>
        <div className={`grid grid-cols-[minmax(0,1fr)] items-start gap-4 ${drawn.length > 1 ? '@5xl:grid-cols-[repeat(2,minmax(0,1fr))]' : ''}`} data-part="shortlist">
          {drawn.map((one) => (
            <article key={one.name} className={`min-w-0 border ${one === option ? 'border-accent-primary' : 'border-edge-default'}`}>
              <div inert className="max-h-96 overflow-hidden border-b border-edge-subtle p-4"><ChartPreview plan={{ arranged: asked.arranged, says: asked.question.says, option: one, on: suiting(new Set([...on].filter((id) => id === 'limit')), asked, one.chart), added: { ...source.added, limit: limitOf(source, asked.question) }, measure: asked.measure }} /></div>
              <div className="p-4">
                <h3 className="m-0 type-heading-4">{one.name}</h3>
                <p className="m-0 mt-1 type-note text-content-secondary">{one.good}. {one.catch}.</p>
                <Button className="mt-3" aria-label={`Use this: ${one.name}`} onClick={() => { if (one !== option) { setPicked(one.name); setOn(new Set([...on].filter((id) => id === 'limit'))); } setAt('finish'); }}>Use this <ArrowRightIcon size="sm" aria-hidden /></Button>
              </div>
            </article>
          ))}
        </div>
        {missing.length > 0 ? <p className="mt-4 mb-0 type-note text-content-secondary">{new Intl.ListFormat('en').format(missing).replace(/^./, (letter) => letter.toUpperCase())} would suit too, but {missing.length === 1 ? 'isn’t' : 'aren’t'} in the design system yet.</p> : null}
      </Wizard>
    );
  }

  if (at === 'finish' && source && asked && option) {
    const restart = () => { setSource(undefined); setPasted(''); choose(undefined); setAt('data'); };
    return (
      <Wizard {...shared} title="Help it say more" lead="A chart with its point in the title is easier to read than one without." next={<Button onClick={restart}>Start again</Button>}>
        <Finish {...{ source, asked, option, on, setOn, add, headline, setHeadline }} />
      </Wizard>
    );
  }

  return (
    <Wizard {...shared} current="data" title="What data do you have?" lead="It is read in this browser and not sent anywhere.">
      <div className="grid gap-8">
        <FileDrop label="A file" prompt="Choose a CSV or JSON file, or drop it here" onFiles={(files) => void load(files)} error={problem === 'file' ? UNREAD : undefined} />
        <div>
          <TextArea label="Or paste from a spreadsheet" rows={3} value={pasted} error={problem === 'pasted' ? UNREAD : undefined} onChange={(event) => setPasted(event.target.value)}
            onPaste={(event) => { const text = event.clipboardData.getData('text'); if (pasted === '' && text.trim().includes('\n')) { event.preventDefault(); setPasted(text); take(PASTED, text); } }} />
          {pasted.trim() ? <Button className="mt-3" onClick={() => take(PASTED, pasted)}>Use these rows</Button> : null}
        </div>
        <section>
          <h3 className="m-0 mb-4 type-heading-4">Or try an example</h3>
          <div className="grid items-start gap-8 @4xl:grid-cols-2" data-part="samples">{Object.entries(SAMPLES).map(([group, files]) => (
            <div key={group}><h4 className="m-0 mb-2 type-group text-content-secondary">{group}</h4><Lines>{files.map((one) => (
              <li key={one.file} className="m-0 border-b border-edge-subtle p-0"><button type="button" className={`${ROW} min-h-11 border-0 bg-transparent px-0 py-2 type-body hover:text-accent-primary`} onClick={() => take(one.file, one.text(), { event: one.event, limit: one.limit })}>{one.about}<ArrowRightIcon size="sm" aria-hidden className="shrink-0" /></button></li>))}</Lines></div>))}</div>
          <p className="mt-3 mb-0 type-note text-content-secondary">All of the example data is made up.</p>
        </section>
      </div>
    </Wizard>
  );
}

type Adding = Omit<Added, 'limit'> & { limit?: number | '' };
interface FinishProps {
  source: Source;
  asked: Asked;
  option: Option;
  on: ReadonlySet<string>;
  setOn: (on: ReadonlySet<string>) => void;
  add: (next: Adding) => void;
  headline: string | undefined;
  setHeadline: (title: string) => void;
}

/** The chart, its title, what can be drawn on it, and its code. */
function Finish({ source, asked, option, on, setOn, add, headline, setHeadline }: FinishProps) {
  const { arranged, question, measure } = asked;
  const { rows, facts } = arranged;
  const first = (...kinds: string[]) => facts.fields.find((field) => kinds.includes(field.kind))?.name;
  const [number, time] = [first('number'), first('time')];
  const groups = facts.fields.filter((field) => field.kind === 'name' || field.kind === 'place');
  // Where there is a chart for each of one, the bars are the other, which has more.
  const named = facts.shape === 'grid' ? groups.toSorted((a, b) => a.distinct - b.distinct)[1]?.name : groups[0]?.name;
  const lined = option.name.startsWith('One line');
  const moments = time ? [...new Set(rows.map((row) => String(row[time])))].sort() : [];
  const from = source.added;
  // The last step that had started when it happened.
  const near = from.event && moments.findLast((moment) => moment <= from.event!.time);
  const values = number ? rows.map((row) => Number(row[number])) : [];
  const sizes = named && number ? rows.map((row) => ({ id: String(row[named]), most: Number(row[number]) })) : lined ? facts.fields.filter((field) => field.kind === 'number').map(({ name }) => ({ id: name, most: Math.max(...rows.map((row) => Number(row[name]))) })) : [];
  const names = [...new Set(sizes.map((one) => one.id))];
  const limit = source.limits[measures(question)] ?? (values.length > 0 ? Math.round(quantile(values, 0.9) || median(values)) : '');
  const added: Added = {
    limit: limit === '' ? undefined : limit,
    event: moments.length > 0 ? { time: near ?? moments[Math.floor(moments.length / 2)]!, label: from.event?.label ?? 'What happened' } : undefined,
    pick: from.pick !== undefined && names.includes(from.pick) ? from.pick : sizes.length > 0 ? loudest(sizes) : undefined,
    change: from.change ?? '',
  };
  const title = headline ?? asked.found ?? '';
  const plan = { arranged, says: question.says, option, on: suiting(on, asked, option.chart), added, measure };
  const code = codeOf(specOf(plan), title);
  const more = extras(facts, question.says, option.chart).filter((extra) => extra.how && (extra.id !== 'pick' || names.length > 1));
  const field: Partial<Record<string, ReactNode>> = {
    limit: <div className="max-w-60"><Input label={`Limit${arranged.unit ? ` (${arranged.unit})` : ''}`} type="number" inputMode="decimal" value={limit} onChange={(event) => add({ limit: event.target.value === '' ? '' : Number(event.target.value) })} /></div>,
    change: <div className="max-w-60"><Input label="Change" placeholder="+3 since last week" value={added.change} onChange={(event) => add({ change: event.target.value })} /></div>,
    events: added.event ? <div className="grid gap-3 sm:grid-cols-2"><Input label="What happened" value={added.event.label} onChange={(event) => add({ event: { ...added.event!, label: event.target.value } })} /><Select native label="When" value={added.event.time} onValueChange={(next) => add({ event: { ...added.event!, time: next } })} options={moments.map((value) => ({ value, label: writeTime(value, moments) }))} /></div> : undefined,
    pick: <div className="max-w-80"><Select native label={lined ? 'The line picked out' : 'Which one'} value={added.pick} onValueChange={(pick) => add({ pick })} options={names.map((value) => ({ value, label: value }))} /></div>,
  };
  return (
    <div className="grid gap-8">
      <div className="min-w-0 border border-edge-default p-4 @4xl:p-6" data-part="preview">{title ? <h3 className="m-0 mb-4 type-heading-3">{title}</h3> : null}<ChartPreview plan={plan} /></div>
      <div className="max-w-xl"><Input label="Title" value={title} onChange={(event) => setHeadline(event.target.value)} helperText={headline === undefined && title ? 'Worked out from your data. Change it to say what matters.' : undefined} /></div>
      {lined && names.length > 1 ? field.pick : null}
      {more.length > 0 ? (
        <div className="grid gap-6 md:grid-cols-2">{more.map((extra) => (
          <div key={extra.id} className="grid content-start gap-3">
            <Checkbox label={extra.name} helperText={`${extra.why}.`} checked={on.has(extra.id)} onCheckedChange={(next: boolean) => setOn(new Set(next ? [...on, extra.id] : [...on].filter((id) => id !== extra.id)))} />
            {on.has(extra.id) ? field[extra.id] : null}
          </div>))}
        </div>
      ) : null}
      <section className="min-w-0" data-part="code">
        <h3 className="m-0 type-heading-4">The code</h3>
        <p className="m-0 mt-1 type-note text-content-secondary">This is the chart above, with everything you chose.{code.includes('// and ') ? ` Each list stops after ${MOST} items, so add the rest from your file.` : ''}</p>
        <CodeBlock title="Chart.tsx" className="max-h-96 overflow-y-auto"><code>{code}</code></CodeBlock>
      </section>
    </div>
  );
}
