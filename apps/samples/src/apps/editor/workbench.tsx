'use client';

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { Play } from 'lucide-react';
import { Group, Panel } from 'react-resizable-panels';
import { Button, IndexShell, LEVELS, ShellPage, useTheme } from '@rtkelly-labs/design-system';
import type { IndexShellSetting, ThemeLevel } from '@rtkelly-labs/design-system';
import { useEmbedded } from '@/samples/useEmbedded';
import { usePageSetting } from '@/samples/usePageSetting';
import { Code } from './code';
import type { View } from './code';
import { COMMITTED, PATHS, PROJECT, TEST_COMMAND, WORKING, notesOn } from './data';
import type { Note, NoteAction, Sources } from './data';
import { Panel as BottomPanel } from './panel';
import type { PanelView } from './panel';
import { Rail } from './rail';
import { Edge, useShut } from './regions';
import { Search } from './search';
import { Changes, Files, SideBar } from './sidebar';
import type { Side } from './sidebar';
import { StatusBar } from './status';
import { useTerminal } from './useTerminal';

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

function Workbench({ wrap }: { wrap: boolean }) {
  const [sources, setSources] = useState<Sources>(WORKING);
  const [committed, setCommitted] = useState<Sources>(COMMITTED);
  const [message, setMessage] = useState('Return the total with every page');
  const [path, setPath] = useState('src/paginate.ts');
  const [tabs, setTabs] = useState<readonly string[]>(() => PATHS.filter((one) => WORKING[one] !== COMMITTED[one]));
  const [view, setView] = useState<View>('code');
  const [caret, setCaret] = useState({ line: 13, column: 1 });
  const [dismissed, setDismissed] = useState<readonly string[]>([]);
  const { session, execute, running, results, stale } = useTerminal(sources);
  // `null` is shut. Until someone chooses, it is open where there is room for it.
  const [chosen, setChosen] = useState<Side | null | undefined>(undefined);
  const wide = useWide();
  const side = chosen === undefined ? (wide ? 'files' : null) : chosen;
  const [panel, setPanel] = useState<PanelView | null>('problems');
  const input = useRef<HTMLTextAreaElement>(null);
  const field = useRef<HTMLInputElement>(null);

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

  const show = (next: string, as: View = 'code') => {
    setPath(next);
    setTabs((now) => (now.includes(next) ? now : [...now, next]));
    setView(as);
    setCaret({ line: 1, column: 1 });
    // Over the code rather than beside it, the side bar has done its job.
    if (!wide) setChosen(null);
  };
  const goTo = (next: string, line: number) => {
    // The caret goes into that file's own text, so it has to be on screen before the next line runs.
    flushSync(() => {
      show(next);
      setCaret({ line, column: 1 });
    });
    const area = input.current;
    if (!area) return;
    const above = area.value.split('\n').slice(0, line - 1);
    const start = above.join('\n').length + (line > 1 ? 1 : 0);
    area.focus({ preventScroll: true });
    area.setSelectionRange(start, start);
    area.closest('[data-scroller]')?.querySelector(`[data-line="${line}"]`)?.scrollIntoView({ block: 'center', inline: 'nearest' });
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
    () => PATHS.flatMap((one) => notesOn(one, sources, results)).filter((note) => !dismissed.includes(note.id)),
    [sources, results, dismissed],
  );
  const problems = notes.filter((note) => note.kind === 'error' || note.kind === 'warning');
  const errors = problems.filter((note) => note.kind === 'error');
  const review = notes.filter((note) => note.kind === 'review');
  const errorsIn = (one: string) => errors.filter((note) => note.path === one).length;

  const changed = PATHS.filter((one) => sources[one] !== committed[one]);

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

  const startRun = () => {
    setPanel('terminal');
    execute(TEST_COMMAND);
  };

  const failed = results.filter((result) => !result.passed).length;
  const ready = failed === 0 && !stale && errors.length === 0;
  const waiting = errors.length > 0 && !stale ? 'The tests fail on these changes.' : 'Run the tests on these changes first.';
  const outcome = failed > 0 ? `${failed} of ${results.length} tests failed` : `${results.length} tests passed`;
  const tests = running ? 'Running tests' : `${outcome}${stale ? ' before your last edit' : ''}`;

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
          <Rail side={side} onSide={toggleSide} panel={panel} onPanel={togglePanel} changed={changed.length} problems={problems.length} />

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
            {side && wide && <Edge upright label="Side bar width" />}
            <Panel id="editor-main">
              <Group orientation="vertical" {...panelGroup}>
                <Panel id="editor-code" minSize={120}>
                  <Code
                    tabs={tabs}
                    path={path}
                    onOpen={show}
                    onClose={close}
                    errorsIn={errorsIn}
                    source={source}
                    before={committed[path]}
                    view={view}
                    onView={setView}
                    wrap={wrap}
                    find={find.trim().length > 1 ? find.trim().toLowerCase() : ''}
                    caretLine={caret.line}
                    notes={notes.filter((note) => note.path === path)}
                    input={input}
                    onChange={write}
                    onCaret={(line, column) => setCaret({ line, column })}
                    onAction={act}
                  />
                </Panel>
                {panel && <Edge label="Panel height" />}
                {panel && (
                  <Panel id="editor-panel" defaultSize={208} minSize={96} maxSize="75%" collapsible groupResizeBehavior="preserve-pixel-size">
                    <BottomPanel view={panel} onView={setPanel} onHide={() => setPanel(null)} problems={problems} review={review} runs={session} onCommand={execute} wrap={wrap} onGoTo={goTo} onAction={act} />
                  </Panel>
                )}
              </Group>
            </Panel>
          </Group>
        </div>

        <StatusBar path={path} caret={caret} tests={tests} onChanges={() => toggleSide('changes')} onTerminal={() => togglePanel('terminal')} />
      </div>
    </ShellPage>
  );
}
