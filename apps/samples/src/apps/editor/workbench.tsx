'use client';

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { ChevronRight, CircleAlert, Files as FilesIcon, GitBranch, GitCompare, Play, SquareTerminal } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { Group, Panel, Separator, useGroupRef } from 'react-resizable-panels';
import type { Layout } from 'react-resizable-panels';
import {
  Button,
  ChangeCount,
  IndexShell,
  LEVELS,
  ShellPage,
  Tabs,
  TabsList,
  TabsPanel,
  TabsTab,
  cn,
  useTheme,
} from '@rtkelly-labs/design-system';
import type { IndexShellSetting, TerminalRun, ThemeLevel } from '@rtkelly-labs/design-system';
import { useEmbedded } from '@/samples/useEmbedded';
import { usePageSetting } from '@/samples/usePageSetting';
import { BRANCH, COMMITTED, PATHS, PROJECT, TEST_COMMAND, WORKING, countChange, diff, isTests, languageOf, nameOf, notesOn, outcomeOf, runTests, symbolAt, testOutcome } from './data';
import type { Note, NoteAction, Sources, TestResult } from './data';
import { Panel as BottomPanel } from './panel';
import type { PanelView } from './panel';
import { Search } from './search';
import { Changes, Files, SideBar } from './sidebar';
import { Surface } from './surface';

interface Run {
  results: readonly TestResult[];
  /** The sources it ran on. After an edit it is about something else. */
  of: Sources;
}

const FIRST_RUN: Run = { results: runTests(WORKING), of: WORKING };
const FIRST_SESSION: readonly TerminalRun[] = [{ id: 'first', command: TEST_COMMAND, ...testOutcome(FIRST_RUN.results) }];

const WIDE = '(min-width: 64rem)';
// Out here, because React subscribes again whenever it is handed a new function.
const subscribeWide = (changed: () => void) => {
  const media = window.matchMedia(WIDE);
  media.addEventListener('change', changed);
  return () => media.removeEventListener('change', changed);
};
const isWide = () => window.matchMedia(WIDE).matches;
/** Whether there is room for the side bar beside the code. Drawn wide on a server; CSS hides it there until this runs. */
const useWide = () => useSyncExternalStore(subscribeWide, isWide, () => true);

type Side = 'files' | 'changes';
const SIDES: Record<Side, string> = { files: 'Files', changes: 'Changes' };

/**
 * An IDE, laid out as people know one: a rail, a side bar, tabs over the code,
 * a panel under it and a status bar.
 *
 * What is the editor's stays in the editor. The site's own index holds the
 * site's pages and the reader's settings, and all this page adds to it is one
 * more of those, for long lines.
 */
export default function EditorWorkbench() {
  const embedded = useEmbedded();
  const [wrap, setWrap] = useState(false);
  const longLines = useMemo<IndexShellSetting>(() => ({
    label: 'Long lines',
    value: wrap ? 'wrap' : 'scroll',
    choices: [{ value: 'scroll', label: 'Scroll' }, { value: 'wrap', label: 'Wrap' }],
    onValueChange: (next) => setWrap(next === 'wrap'),
  }), [wrap]);
  usePageSetting(longLines);
  const page = <Workbench wrap={wrap} />;
  // Embedded there is no site, so the page has a shell of its own for the same two options.
  return embedded ? <OwnShell longLines={longLines}>{page}</OwnShell> : page;
}

function OwnShell({ longLines, children }: { longLines: IndexShellSetting; children: ReactNode }) {
  const theme = useTheme();
  return (
    <IndexShell
      label="Editor menu"
      groups={[]}
      shortcut={false}
      className="h-full"
      settings={[{
        label: 'Theme',
        value: theme.level,
        choices: theme.levels.map((value) => ({ value, label: LEVELS[value].label })),
        onValueChange: (next) => theme.setLevel(next as ThemeLevel),
      }, longLines]}
    >
      {children}
    </IndexShell>
  );
}

const RAIL = 'relative flex size-14 cursor-pointer items-center justify-center border-0 bg-transparent p-0 font-sans text-xs text-content-muted '
  + 'hover:text-content-primary focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent-primary '
  + 'aria-expanded:text-content-primary sm:aria-expanded:shadow-[inset_2px_0_0_var(--color-accent-primary)] '
  + 'max-sm:h-full max-sm:w-auto max-sm:flex-1 max-sm:flex-col max-sm:gap-1 max-sm:aria-expanded:shadow-[inset_0_2px_0_var(--color-accent-primary)]';

function RailButton({ label, icon: Icon, open, count = 0, onClick, className }: {
  label: string;
  icon: LucideIcon;
  open: boolean;
  count?: number;
  onClick: () => void;
  className?: string;
}) {
  return (
    <button type="button" title={label} aria-expanded={open} onClick={onClick} className={cn(RAIL, className)}>
      <span className="relative">
        <Icon aria-hidden="true" className="size-6 max-sm:size-5" strokeWidth={1.75} />
        {count > 0 && (
          <span aria-hidden="true" className="absolute -right-2.5 -bottom-2 min-w-4 bg-accent-primary px-1 text-center text-xs leading-4 font-semibold text-content-inverse tabular-nums">{count}</span>
        )}
      </span>
      <span className="sm:sr-only">{label}</span>
      {count > 0 && <span className="sr-only">, {count}</span>}
    </button>
  );
}

/** An edge to drag. It takes no room: it is the rule between two regions, and thickens under a pointer, with focus, or while it is dragged. */
const EDGE = 'relative z-raised shrink-0 touch-none bg-edge-subtle outline-none! after:absolute before:absolute before:bg-accent-primary before:opacity-0 '
  + 'data-[separator=hover]:before:opacity-100 data-[separator=active]:before:opacity-100 focus-visible:before:opacity-100 print:hidden';


/** `react-resizable-panels` for a group with one region that can be dragged shut: that puts it away, at the size it had before. */
function useShut(region: string, onShut: () => void) {
  const groupRef = useGroupRef();
  const last = useRef<Layout | null>(null);
  // Called on release, not while dragging.
  const onLayoutChanged = (layout: Layout) => {
    if (layout[region] !== 0) {
      if (region in layout) last.current = layout;
      return;
    }
    if (last.current) groupRef.current?.setLayout(last.current);
    onShut();
  };
  return { groupRef, onLayoutChanged };
}

const STATUS = 'flex h-full cursor-pointer items-center gap-1.5 border-0 bg-transparent px-2 text-inherit hover:bg-content-inverse/15 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-content-inverse';

function Workbench({ wrap }: { wrap: boolean }) {
  const [sources, setSources] = useState<Sources>(WORKING);
  const [committed, setCommitted] = useState<Sources>(COMMITTED);
  const [message, setMessage] = useState('Return the total with every page');
  const [path, setPath] = useState('src/paginate.ts');
  const [tabs, setTabs] = useState<readonly string[]>(() => PATHS.filter((one) => WORKING[one] !== COMMITTED[one]));
  const [view, setView] = useState<'code' | 'changes'>('code');
  const [caret, setCaret] = useState({ line: 13, column: 1 });
  const [dismissed, setDismissed] = useState<readonly string[]>([]);
  const [run, setRun] = useState(FIRST_RUN);
  const [session, setSession] = useState(FIRST_SESSION);
  const running = session.at(-1)?.exitCode === undefined && session.length > 0;
  // `null` is shut. Until someone chooses, it is open where there is room for it.
  const [chosen, setChosen] = useState<Side | null | undefined>(undefined);
  const wide = useWide();
  const side = chosen === undefined ? (wide ? 'files' : null) : chosen;
  const [panel, setPanel] = useState<PanelView | null>('problems');
  const input = useRef<HTMLTextAreaElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const made = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Where the caret should go once the file it is in has been drawn.
  const [aim, setAim] = useState<{ line: number } | null>(null);

  useEffect(() => () => {
    if (timer.current !== null) clearTimeout(timer.current);
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey || event.key.toLowerCase() !== 'k') return;
      // The index is open over the page, and has a search of its own.
      if (field.current?.closest('[inert]')) return;
      event.preventDefault();
      field.current?.select();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    const area = input.current;
    if (!aim || !area) return;
    const start = area.value.split('\n').slice(0, aim.line - 1).join('\n').length + (aim.line > 1 ? 1 : 0);
    area.focus({ preventScroll: true });
    area.setSelectionRange(start, start);
    area.closest('[data-scroller]')?.querySelector(`[data-line="${aim.line}"]`)?.scrollIntoView({ block: 'center', inline: 'nearest' });
  }, [aim]);

  const show = (next: string, as: 'code' | 'changes' = 'code') => {
    setPath(next);
    setTabs((now) => (now.includes(next) ? now : [...now, next]));
    setView(as);
    setCaret({ line: 1, column: 1 });
    // Over the code rather than beside it, the side bar has done its job.
    if (!wide) setChosen(null);
  };
  const goTo = (next: string, line: number) => {
    show(next);
    setCaret({ line, column: 1 });
    setAim({ line });
  };
  const close = (one: string) => {
    if (tabs.length === 1) return;
    const at = tabs.indexOf(one);
    const left = tabs.filter((tab) => tab !== one);
    setTabs(left);
    if (one === path) show(left[Math.min(at, left.length - 1)]!);
  };

  const [find, setFind] = useState('');

  const source = sources[path] ?? '';
  const notes = useMemo(
    () => PATHS.flatMap((one) => notesOn(one, sources, run.results)).filter((note) => !dismissed.includes(note.id)),
    [sources, run, dismissed],
  );
  const problems = notes.filter((note) => note.kind === 'error' || note.kind === 'warning');
  const errors = problems.filter((note) => note.kind === 'error');
  const review = notes.filter((note) => note.kind === 'review');
  const errorsIn = (one: string) => errors.filter((note) => note.path === one).length;

  const changed = PATHS.filter((one) => sources[one] !== committed[one]);
  const change = countChange(diff(committed[path], source));
  const symbol = view === 'code' ? symbolAt(source, caret.line) : undefined;

  const write = (text: string) => setSources((now) => ({ ...now, [path]: text }));

  const act = (note: Note, action: NoteAction) => {
    if (action.dismiss) setDismissed((now) => [...now, note.id]);
    if (action.goTo) goTo(action.goTo.path, action.goTo.line);
    if (action.replace) {
      const { from, to, text } = action.replace;
      // A fix is typed into its own file, so that has to be on screen before the next line runs.
      if (note.path !== path || view !== 'code') flushSync(() => show(note.path));
      const area = input.current;
      if (!area) return;
      area.focus({ preventScroll: true });
      area.setSelectionRange(from, to);
      // Typed for the person, so that undo takes it back. It is the only call that does.
      if (document.execCommand(text ? 'insertText' : 'delete', false, text)) return;
      setSources((now) => ({ ...now, [note.path]: area.value.slice(0, from) + text + area.value.slice(to) }));
    }
  };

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
  const startRun = () => {
    setPanel('terminal');
    execute(TEST_COMMAND);
  };

  const failed = run.results.filter((result) => !result.passed).length;
  const stale = PATHS.some((one) => run.of[one] !== sources[one]);
  const ready = failed === 0 && !stale && errors.length === 0;
  const waiting = errors.length > 0 && !stale ? 'The tests fail on these changes.' : 'Run the tests on these changes first.';
  const tests = running ? 'Running tests' : failed > 0 ? `${failed} of ${run.results.length} tests failed` : `${run.results.length} tests passed`;

  const sideGroup = useShut('editor-side', () => setChosen(null));
  const panelGroup = useShut('editor-panel', () => setPanel(null));
  const toggleSide = (next: Side) => setChosen(side === next ? null : next);
  const togglePanel = (next: PanelView) => setPanel(panel === next ? null : next);

  const inSide = side === 'files'
    ? <Files path={path} sources={sources} committed={committed} errorsIn={errorsIn} onOpen={(one) => goTo(one, 1)} />
    : <Changes changed={changed} sources={sources} committed={committed} ready={ready} waiting={waiting} message={message} onMessage={setMessage} onOpen={(one) => show(one, 'changes')} onCommit={() => { setCommitted(sources); setView('code'); }} />;

  return (
    <ShellPage
      title={PROJECT}
      layout="panes"
      context={<Search sources={sources} text={find} onText={setFind} onGo={(found) => goTo(found.path, found.line)} field={field} />}
      actions={(
        <Button size="sm" variant={stale ? 'primary' : 'quiet'} pending={running} pendingLabel="Running the tests" onClick={startRun} className="max-sm:px-2">
          <span className="flex items-center gap-2"><Play aria-hidden="true" className="size-4" /><span className="max-sm:sr-only">Run tests</span></span>
        </Button>
      )}
      className="bg-surface-base [&_[data-slot=shell-page-context]]:overflow-visible [&>header]:relative [&>header]:z-overlay [&>header]:pr-4 max-sm:[&>header]:gap-2 max-sm:[&>header]:pr-2"
    >
      <div className="relative flex min-w-0 flex-1 flex-col">
        <div className="relative flex min-h-0 flex-1 max-sm:flex-col">
          <nav aria-label="Editor" className="flex shrink-0 border-edge-subtle bg-surface-sunken max-sm:order-last max-sm:h-14 max-sm:border-t sm:w-14 sm:flex-col sm:border-r print:hidden">
            <RailButton label="Files" icon={FilesIcon} open={side === 'files'} onClick={() => toggleSide('files')} />
            <RailButton label="Changes" icon={GitCompare} open={side === 'changes'} count={changed.length} onClick={() => toggleSide('changes')} />
            <RailButton label="Problems" icon={CircleAlert} open={panel === 'problems'} count={problems.length} onClick={() => togglePanel('problems')} className="sm:mt-auto" />
            <RailButton label="Terminal" icon={SquareTerminal} open={panel === 'terminal'} onClick={() => togglePanel('terminal')} />
          </nav>

          {side && !wide && (
            <SideBar label={SIDES[side]} className="absolute inset-y-0 left-14 z-overlay w-72 border-r-2 border-edge-strong max-sm:inset-x-0 max-sm:bottom-14 max-sm:h-auto max-sm:w-full max-sm:border-r-0">{inSide}</SideBar>
          )}
          {/* A region dragged shut is put away on release, as if from the rail. Drawn wide on a server, so a narrow window hides the side bar until this runs. */}
          <Group
            className="min-h-0 min-w-0 flex-1 max-lg:[&>#editor-side]:hidden!"
            {...sideGroup}
          >
            {side && wide && (
              <Panel id="editor-side" defaultSize={240} minSize={176} maxSize="50%" collapsible groupResizeBehavior="preserve-pixel-size">
                <SideBar label={SIDES[side]}>{inSide}</SideBar>
              </Panel>
            )}
            {side && wide && <Separator aria-label="Side bar width" className={cn(EDGE, 'w-px after:inset-y-0 after:-inset-x-1 before:inset-y-0 before:-left-px before:w-0.75 max-lg:hidden')} />}
            <Panel id="editor-main">
              <Group orientation="vertical" {...panelGroup}>
                <Panel id="editor-code" minSize={120}>
                  <Tabs value={path} onValueChange={(next) => show(next)} variant="editor" className="isolate flex h-full flex-col">
                    <TabsList label="Open files" data-control-size="sm" className="shrink-0 [scrollbar-width:none] print:hidden">
                      {tabs.map((one) => {
                        const count = errorsIn(one);
                        return (
                          <TabsTab key={one} value={one} {...(tabs.length > 1 && { onClose: () => close(one) })} className="pointer-coarse:h-11">
                            <span className={cn(count > 0 && 'text-intent-danger')}>{nameOf(one)}</span>
                            {count > 0 && <span className="sr-only">, {count} to fix</span>}
                          </TabsTab>
                        );
                      })}
                    </TabsList>

                    {tabs.map((one) => (
                      <TabsPanel key={one} value={one} className="flex min-h-0 flex-1 flex-col">
                        <div className="flex h-8 shrink-0 items-center gap-1 pr-2 pl-4 text-sm text-content-muted pointer-coarse:h-11 print:hidden">
                          <p className="m-0 flex min-w-0 items-center gap-1 truncate">
                            {[...path.split('/'), ...(symbol ? [symbol] : [])].map((part, i) => (
                              <span key={part} className="flex min-w-0 items-center gap-1">
                                {i > 0 && <ChevronRight aria-hidden="true" className="size-3.5 shrink-0" />}
                                <span className="truncate">{part}</span>
                              </span>
                            ))}
                          </p>
                          {changed.includes(path) && (
                            <button
                              type="button"
                              aria-pressed={view === 'changes'}
                              onClick={() => setView(view === 'changes' ? 'code' : 'changes')}
                              className="ml-auto flex h-7 shrink-0 cursor-pointer items-center gap-2 border-0 bg-transparent px-2 text-content-secondary hover:bg-surface-raised hover:text-content-primary focus-visible:outline-2 focus-visible:outline-accent-primary aria-pressed:bg-content-primary aria-pressed:text-surface-base pointer-coarse:h-11"
                            >
                              Show changes
                              {view === 'code' && <ChangeCount added={change.added} removed={change.removed} noun={['line', 'lines']} className="text-xs" />}
                            </button>
                          )}
                        </div>
                        <div
                          data-scroller
                          // There is nothing to type in here, so the region itself is what the keyboard scrolls.
                          {...(view === 'changes' && { role: 'region', 'aria-label': `What changed in ${path}`, tabIndex: 0 })}
                          className="min-h-0 flex-1 overflow-auto -outline-offset-2 print:overflow-visible"
                        >
                          <div className={cn('flex min-h-full', !wrap && 'w-max min-w-full')}>
                            <Surface
                              path={path}
                              source={source}
                              before={committed[path]}
                              view={view}
                              wrap={wrap}
                              find={find.trim().length > 1 ? find.trim().toLowerCase() : ''}
                              caretLine={caret.line}
                              notes={notes.filter((note) => note.path === path)}
                              input={input}
                              onChange={write}
                              onCaret={(line, column) => setCaret({ line, column })}
                              onAction={act}
                            />
                          </div>
                        </div>
                      </TabsPanel>
                    ))}
                  </Tabs>
                </Panel>
                {panel && <Separator aria-label="Panel height" className={cn(EDGE, 'h-px after:inset-x-0 after:-inset-y-1 pointer-coarse:after:-inset-y-3 before:inset-x-0 before:-top-px before:h-0.75')} />}
                {panel && (
                  <Panel id="editor-panel" defaultSize={208} minSize={96} maxSize="75%" collapsible groupResizeBehavior="preserve-pixel-size">
                    <BottomPanel view={panel} onView={setPanel} onHide={() => setPanel(null)} problems={problems} review={review} runs={session} onCommand={execute} wrap={wrap} onGoTo={goTo} onAction={act} />
                  </Panel>
                )}
              </Group>
            </Panel>
          </Group>
        </div>

        <footer className="flex h-7 shrink-0 items-center justify-between bg-accent-primary px-2 text-xs text-content-inverse max-sm:hidden print:hidden">
          <div className="flex h-full items-center">
            <button type="button" className={STATUS} onClick={() => toggleSide('changes')}>
              <GitBranch aria-hidden="true" className="size-3.5" />{BRANCH}
            </button>
            <button type="button" className={STATUS} onClick={() => togglePanel('terminal')}>
              <span>{tests}{stale && !running && ' before your last edit'}</span>
            </button>
          </div>
          <div className="flex h-full items-center gap-4 px-2">
            <span>Line {caret.line}, column {caret.column}</span>
            <span>{languageOf(path)}</span>
          </div>
        </footer>
      </div>
    </ShellPage>
  );
}
