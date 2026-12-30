/**
 * Draws combinations of the package's components from a number.
 *
 * A pattern (a form, a toolbar, a whole page) says which parts go together. An
 * axis is one thing about it that can differ: a prop whose values come from the
 * package's own types (`props.ts`), or a choice the pattern offers. Each axis is
 * drawn from the seed and its own name, so holding one leaves the others as
 * they were.
 *
 * By default a drawing keeps the package's rules: one primary action (DESIGN.md §6)
 * and a control size that the row sets, not the control (ADR 0012). Without
 * them every prop of every component is drawn on its own.
 */

import type { ComponentName } from './drawn.ts';
import { PROPS } from './props.ts';
import { SUBJECTS } from './subjects.ts';
import type { Subject } from './subjects.ts';

/** A component to draw, and what goes in it. Plain data, so that it can be rendered, printed and compared. */
export interface Piece {
  /** A `div` is layout the package leaves to the page: a grid, or the width of a field in a row. */
  name: ComponentName | 'div';
  props: Readonly<Record<string, unknown>>;
  children: readonly (Piece | string)[];
}

/** A state setter, by the name it is printed with. The page gives it something to do. */
export interface Handler {
  handler: string;
}

export const isPiece = (value: unknown): value is Piece => typeof value === 'object' && value !== null && 'name' in value && 'children' in value;
export const isHandler = (value: unknown): value is Handler => typeof value === 'object' && value !== null && 'handler' in value;

export type AxisValue = string | boolean;
export type Held = Readonly<Record<string, string>>;

export interface Axis {
  key: string;
  values: readonly AxisValue[];
  /** What was drawn. More than one when, without the rules, each use of a component is drawn on its own. */
  drawn: readonly AxisValue[];
}

export interface Drawing {
  root: Piece;
  axes: readonly Axis[];
}

/** FNV-1a and a final mix, so that seeds next to each other draw nothing alike. */
export function hash(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}

const piece = (name: Piece['name'], props: Record<string, unknown> = {}, ...children: (Piece | string | false)[]): Piece => ({
  name,
  props,
  children: children.filter((one) => one !== false),
});

/** A field is as wide as what it is in, so in a row it is put in something. */
const sized = (field: Piece, className = 'w-52') => piece('div', { className }, field);

type Options = Readonly<Record<string, readonly AxisValue[]>>;

class Chooser {
  readonly axes = new Map<string, { values: readonly AxisValue[]; drawn: AxisValue[] }>();
  private readonly seed: number;
  private readonly held: Held;
  readonly rules: boolean;

  constructor(seed: number, held: Held, rules: boolean) {
    this.seed = seed;
    this.held = held;
    this.rules = rules;
  }

  /** `least` draws the last value only once in so many. `again` draws anew for each use of a component. */
  one<T extends AxisValue>(key: string, values: readonly T[], { again = false, least = 0 } = {}): T {
    const axis = this.axes.get(key) ?? { values, drawn: [] };
    // One axis is one choice: a second list of values would be neither shown nor held.
    if (values.join() !== axis.values.join()) throw new Error(`${key} is offered as ${axis.values.join()} and as ${values.join()}`);
    this.axes.set(key, axis);
    const held = values.find((value) => String(value) === this.held[key]);
    const salt = again ? `${key}#${axis.drawn.length}` : key;
    const number = hash(`${this.seed}/${salt}`);
    const value = held ?? (least ? values.at(number % least === 0 ? -1 : number % (values.length - 1))! : values[number % values.length]!);
    if (again || axis.drawn.length === 0) axis.drawn.push(value);
    return value;
  }

  /**
   * Props for one use of a component: the ones named, from the values named.
   * Without the rules, all the package has, whatever a pattern would have allowed.
   */
  props(name: ComponentName, allowed: Options = {}): Record<string, AxisValue> {
    const all: Options = PROPS[name];
    return Object.fromEntries(Object.entries(this.rules ? allowed : all).map(([prop, values]) => [prop, this.one(`${name}.${prop}`, values, { again: !this.rules })]));
  }
}

/** Of a row's `state`: a status is coloured by what it means, so it is not a choice. */
const MEANING = ['success', 'warning', 'danger'] as const;
const STATUS = ['success', 'warning', 'danger', 'info', 'quiet'] as const;
const QUIET_BUTTONS = ['secondary', 'tertiary', 'quiet'] as const;
/** The gaps between the parts of one thing. A page's own gap is not a choice. */
const GAPS = ['sm', 'md', 'lg'] as const;
/** The steps a row of controls is drawn at. `lg` is for a page with one control on it. */
const STEPS = ['xs', 'sm', 'md'] as const;

interface Said extends Subject {
  /** A title as it is, or far longer than anybody planned for. */
  words: (text: string) => string;
  /** Something without a space to break at. */
  code: (text: string) => string;
}

function subject(c: Chooser): Said {
  const about = SUBJECTS[c.one('Subject', ['deployments', 'invoices', 'people'] as const)];
  const long = c.one('Words', ['usual', 'long'] as const, { least: 5 }) === 'long';
  return {
    ...about,
    words: (text) => (long ? `${text}, with everything moved here from the north-west region in March` : text),
    code: (text) => (long ? `${text}-with-a-name-nobody-thought-would-be-this-long` : text),
  };
}

/** The page's one primary action where there is a place for it, and a quiet one otherwise. */
const act = (c: Chooser, label: string, lead: boolean) =>
  lead && c.rules
    ? piece('Button', { variant: 'primary', weight: c.one('Primary action', ['quiet', 'strong'] as const) }, label)
    : piece('Button', c.props('Button', { variant: QUIET_BUTTONS }), label);

const search = (c: Chooser, about: Said) => piece('Input', { 'aria-label': `Search ${about.many}`, placeholder: `Search ${about.many}`, ...c.props('Input') });

const view = (c: Chooser) =>
  piece('SegmentedControl', {
    label: 'View',
    ...(c.rules ? { hideLabel: true } : c.props('SegmentedControl')),
    value: 'list',
    choices: [{ value: 'list', label: 'List' }, { value: 'board', label: 'Board' }],
    onValueChange: { handler: 'setView' },
  });

const pick = (c: Chooser, about: Said) =>
  piece('Select', { 'aria-label': 'Status', defaultValue: 'any', options: [{ value: 'any', label: 'Any status' }, ...about.states.map((label) => ({ value: label.toLowerCase(), label }))], ...c.props('Select') });

function toolbar(c: Chooser, about: Said, lead: boolean): Piece {
  const start = c.one('Toolbar: start', ['search', 'view', 'search and status', 'words'] as const);
  const end = c.one('Toolbar: end', ['one action', 'two actions', 'view'] as const);
  return piece(
    'Toolbar',
    {
      label: about.title,
      ...c.props('Toolbar', { controlSize: STEPS }),
      actions: end === 'view'
        ? view(c)
        : piece('Inline', c.props('Inline'), end === 'two actions' && act(c, about.second, false), act(c, about.action, lead)),
    },
    start === 'words' && about.words(`${about.rows.length} ${about.many}`),
    start.startsWith('search') && sized(search(c, about)),
    start === 'search and status' && sized(pick(c, about), 'w-36'),
    start === 'view' && view(c),
  );
}

function form(c: Chooser, about: Said, lead: boolean): Piece {
  const wrong = c.one('Form: state', ['new', 'filled in', 'wrong'] as const);
  const count = Number(c.one('Form: fields', ['2', '3', '4'] as const));
  const beside = c.rules && c.one('Form: layout', ['one column', 'a row'] as const) === 'a row';
  const fields = about.fields.slice(0, count).map((field, i) => {
    const id = `field-${i}`;
    const said = {
      id,
      label: about.words(field.label),
      ...(wrong === 'wrong' && i === 0 ? { error: field.error } : i === 1 ? { helperText: field.help } : {}),
    };
    const value = wrong === 'new' ? {} : { defaultValue: field.options ? field.options[0]!.toLowerCase() : about.code(field.value) };
    return field.options
      ? piece('Select', { ...said, ...value, options: field.options.map((label) => ({ value: label.toLowerCase(), label })), ...c.props('Select') })
      : piece('Input', { ...said, ...value, ...c.props('Input') });
  });
  const row = beside && piece('Inline', { align: 'field', ...c.props('Inline', { controlSize: STEPS }) }, ...fields.map((field) => sized(field)), piece('FieldAction', {}, act(c, 'Save', lead)));
  const extra = c.one('Form: extra', ['nothing', 'a switch', 'a checkbox', 'a note'] as const);
  return piece(
    'Card',
    { variant: 'panel', title: about.words(`New ${about.one}`), ...c.props('Card') },
    piece(
      'Stack',
      c.props('Stack', { gap: GAPS }),
      wrong === 'wrong' && piece('ErrorSummary', { headingLevel: 4, focusOnAppear: false, errors: [{ id: 'field-0', message: about.fields[0]!.error }] }),
      ...(row ? [row] : fields),
      extra === 'a switch' && piece('Switch', { label: about.words(about.toggle), ...c.props('Switch') }),
      extra === 'a checkbox' && piece('Checkbox', { label: about.words(about.toggle), ...c.props('Checkbox') }),
      extra === 'a note' && piece('NoteBlock', c.props('NoteBlock', { type: ['note', 'tip', 'warning', 'important'] }), about.words(about.note)),
      !row && piece('Inline', c.props('Inline', { justify: ['start', 'end', 'between'] }), act(c, 'Cancel', false), act(c, 'Save', lead)),
    ),
  );
}

function record(c: Chooser, about: Said, lead: boolean): Piece {
  const middle = c.one('Record: body', ['facts', 'progress', 'trend', 'facts and progress'] as const);
  const row = about.rows[0]!;
  return piece(
    'Card',
    { variant: 'panel', title: about.words(row.name), ...c.props('Card', { weight: ['quiet', 'strong'] }) },
    piece(
      'Stack',
      c.props('Stack', { gap: GAPS }),
      piece(
        'Inline',
        c.props('Inline'),
        c.one('Record: person', [true, false]) && piece('Avatar', { alt: row.who, fallback: row.who[0], ...c.props('Avatar', { size: ['sm', 'md'] }) }),
        piece('Badge', { accent: MEANING[row.state], ...(!c.rules && c.props('Badge')) }, about.states[row.state]!),
        ...about.tags.map((text) => piece('Tag', { text, ...c.props('Tag') })),
      ),
      middle.startsWith('facts') && piece('MetadataGrid', { items: about.facts.map((fact) => ({ label: fact.label, value: about.code(fact.value) })) }),
      middle.endsWith('progress') && piece('Progress', { label: about.words(about.progress), value: 64, ...c.props('Progress', { accent: STATUS, showValue: [true, false] }) }),
      middle === 'trend' && piece('Sparkline', { data: about.stats[0]!.trend, ariaLabel: `${about.stats[0]!.title}, last ten days`, ...c.props('Sparkline', { showArea: [true, false] }) }),
      piece('Inline', c.props('Inline', { justify: ['start', 'end', 'between'] }), act(c, about.second, false), act(c, about.action, lead)),
    ),
  );
}

function metrics(c: Chooser, about: Said): Piece {
  const count = Number(c.one('Figures: how many', ['2', '3', '4'] as const));
  return piece(
    'div',
    { className: `grid gap-4 sm:grid-cols-2 ${count === 3 ? 'lg:grid-cols-3' : count === 4 ? 'lg:grid-cols-4' : ''}`.trim() },
    ...about.stats.slice(0, count).map(({ title, value, change, changeType, subtitle }) =>
      piece('StatCard', { title: about.words(title), value, change, changeType, subtitle, ...c.props('StatCard', { accent: ['primary', 'secondary', 'quiet'], appearance: ['boxed', 'quiet'] }) })),
  );
}

function table(c: Chooser, about: Said, lead: boolean): Piece {
  const status = c.one('Table: status', ['badge', 'severity', 'words'] as const);
  const mark = (state: 0 | 1 | 2) => {
    if (status === 'words') return about.states[state]!;
    if (status === 'severity') return piece('SeverityBadge', { severity: (['resolved', 'warning', 'critical'] as const)[state], ...(!c.rules && c.props('SeverityBadge')) });
    return piece('Badge', { accent: MEANING[state], ...(!c.rules && c.props('Badge')) }, about.states[state]!);
  };
  const actions = c.one('Table: row action', [true, false]);
  const heads = [about.one, 'Status', 'Owner', about.unit, ...(actions ? ['Action'] : [])];
  return piece(
    'Stack',
    c.props('Stack', { gap: GAPS }),
    toolbar(c, about, lead),
    piece(
      'Table',
      { label: about.title, ...c.props('Table', { appearance: ['grid', 'index', 'quiet'], density: ['comfortable', 'compact'] }) },
      piece('TableHeader', {}, piece('TableRow', {}, ...heads.map((head) => piece('TableHead', {}, head)))),
      piece('TableBody', {}, ...about.rows.map((row) =>
        piece(
          'TableRow',
          {},
          piece('TableCell', {}, about.code(row.name)),
          piece('TableCell', {}, mark(row.state)),
          piece('TableCell', {}, row.who),
          piece('TableCell', {}, row.amount),
          actions && piece('TableCell', {}, piece('Button', { size: 'xs', ...c.props('Button', { variant: QUIET_BUTTONS }) }, 'Open')),
        ))),
    ),
    c.one('Table: pages', [true, false]) && piece('Pagination', { currentPage: 2, totalPages: 9, onPageChange: { handler: 'setPage' } }),
  );
}

function state(c: Chooser, about: Said, lead: boolean): Piece {
  const kind = c.one('State', ['empty', 'loading', 'wrong'] as const);
  if (kind === 'empty') return piece('EmptyState', { title: about.words(`No ${about.many} yet`), headingLevel: 3, description: about.note, action: act(c, about.action, lead) });
  if (kind === 'wrong') return piece('NoteBlock', { title: `Could not load ${about.many}`, ...(c.rules ? { type: c.one('State: note', ['warning', 'important'] as const) } : c.props('NoteBlock')) }, about.words(about.note));
  return piece('Stack', c.props('Stack', { gap: GAPS }), piece('Skeleton', c.rules ? { shape: 'heading' } : c.props('Skeleton')), ...[0, 1, 2].map(() => piece('Skeleton', c.props('Skeleton', { shape: ['text', 'block'] }))));
}

function tabs(c: Chooser, about: Said, lead: boolean): Piece {
  return piece(
    'Tabs',
    { defaultValue: 'list', ...c.props('Tabs', { variant: ['underline', 'segmented', 'merged'] }) },
    piece('TabsList', { label: about.title }, piece('TabsTab', { value: 'list', ...c.props('TabsTab') }, about.words(about.title)), piece('TabsTab', { value: 'new', ...c.props('TabsTab') }, `New ${about.one}`), piece('TabsTab', { value: 'state', ...c.props('TabsTab') }, 'Archive')),
    piece('TabsPanel', { value: 'list', ...c.props('TabsPanel') }, c.one('Tabs: first', ['table', 'record'] as const) === 'table' ? table(c, about, lead) : record(c, about, lead)),
    // One panel is seen at a time, so each may lead.
    piece('TabsPanel', { value: 'new', ...c.props('TabsPanel') }, form(c, about, lead)),
    piece('TabsPanel', { value: 'state', ...c.props('TabsPanel') }, state(c, about, lead)),
  );
}

function page(c: Chooser, about: Said): Piece {
  const main = c.one('Page: main', ['table', 'form', 'record', 'tabs', 'state'] as const);
  // The header has the page's primary action, or the main part does.
  const header = c.one('Page: leads', ['header', 'main part'] as const) === 'header';
  const part = { table, form, record, tabs, state }[main](c, about, !header);
  return piece(
    'Stack',
    c.rules ? { gap: 'lg' } : c.props('Stack'),
    piece('PageHeader', {
      title: about.words(about.title),
      subtitle: about.note,
      ...c.props('PageHeader'),
      actions: header ? piece('Inline', c.props('Inline'), act(c, about.second, false), act(c, about.action, true)) : undefined,
    }),
    c.one('Page: figures', [true, false]) && metrics(c, about),
    part,
  );
}

export const PATTERNS = [
  { value: 'page', label: 'Page' },
  { value: 'toolbar', label: 'Toolbar' },
  { value: 'form', label: 'Form' },
  { value: 'record', label: 'Record' },
  { value: 'metrics', label: 'Figures' },
  { value: 'table', label: 'Table' },
  { value: 'tabs', label: 'Tabs' },
  { value: 'state', label: 'State' },
] as const;

export type Pattern = (typeof PATTERNS)[number]['value'];

const PARTS = { toolbar, form, record, metrics, table, tabs, state } as const;

export interface Asked {
  pattern: Pattern;
  seed: number;
  rules: boolean;
  held: Held;
}

export function draw({ pattern, seed, rules, held }: Asked): Drawing {
  const c = new Chooser(seed, held, rules);
  const about = subject(c);
  const root = pattern === 'page' ? page(c, about) : PARTS[pattern](c, about, true);
  return { root, axes: [...c.axes].map(([key, { values, drawn }]) => ({ key, values, drawn: [...new Set(drawn)] })) };
}
