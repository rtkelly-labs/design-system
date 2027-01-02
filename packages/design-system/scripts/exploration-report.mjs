/**
 * What a random walk found, written so that someone who was not there can take it up: the rule in a
 * sentence, where it broke, what the page was like, the actions that led to it, and how to see it again.
 *
 * Kept free of I/O so it can be tested. `explore.mjs` reads the traces and writes the files.
 */

/**
 * Each rule as a heading and a sentence, then what it reads in `tests/exploration/`: a rule that waits for
 * the page to settle breaks without saying what it saw. A rule with no entry is named as it is in the code.
 */
export const RULES = {
  storyStaysUp: ['the component throws', 'A component never throws, whatever is done to it.', ['shown']],
  noUncaughtExceptions: ['an exception is not caught', 'Nothing throws outside React.', ['uncaughtExceptions']],
  noUnhandledPromiseRejections: ['a promise is rejected and nothing handles it', 'Every rejection is handled.'],
  noConsoleErrors: ['an error is logged', 'The console stays clean.', ['consoleErrors']],
  focusComesBack: ['focus is lost and does not come back', 'When what had focus goes, focus lands somewhere by the time it has gone (WCAG 2.4.3).', ['lost']],
  focusIsNeverTaken: ['focus moves when nobody asked', 'Pointing, scrolling and waiting never move focus (WCAG 3.2.1).'],
  focusIsNotBuried: ['focus is on something hidden from screen readers', 'Focus is never inside `aria-hidden` or `inert` (WCAG 4.1.2).', ['buried']],
  tabMovesOn: ['Tab does not leave', 'There is no keyboard trap (WCAG 2.1.2).'],
  treeIsOneTabStop: ['a tree has more or fewer than one tab stop', 'A tree is one stop in the tab order (WAI-ARIA APG).', ['stops']],
  pageIsNotWider: ['the page scrolls sideways', 'The page is never wider than the window (WCAG 1.4.10).', ['wide']],
  popupIsOnScreen: ['a popup is partly off the screen', 'What opens is on the screen from side to side.', ['cut']],
  controlsHaveNames: ['a control has no name', 'Everything that can be used says what it is (WCAG 4.1.2).', ['unnamed']],
  referencesResolve: ['an ARIA reference points at nothing', 'An `aria-*` reference names an element that is there.', ['astray']],
  transitionsFinish: ['something takes too long to open or close', 'What opens or closes takes the time its own styles say, and a few frames.', ['late']],
  expandedIsTrue: ['a control says open when it is closed, or closed when it is open', '`aria-expanded` agrees with what the control opens (WCAG 4.1.2).', ['untrue']],
  idsAreUnique: ['two elements share an id', 'An id is on one element only.', ['twice']],
};

/** The rules about focus and popups, whose findings say moment by moment what those did. */
const TIMED = ['focusComesBack', 'focusIsNeverTaken', 'focusIsNotBuried', 'tabMovesOn', 'transitionsFinish', 'expandedIsTrue'];

/** What `timeline.ts` saw in the last seconds, each at so many milliseconds before the rule broke. */
function timelineOf(rule, { timestamp, snapshots = [] }) {
  const events = TIMED.includes(rule) ? snapshots.find(({ name }) => name === 'timeline')?.value ?? [] : [];
  return events.map(({ at, what }) => ({ before: Math.round(timestamp / 1000 - at), what })).filter(({ before }) => before >= 0 && before <= 5000).slice(-25);
}

const KEYS = { 8: 'Backspace', 9: 'Tab', 13: 'Enter', 27: 'Escape', 32: 'Space', 33: 'PageUp', 34: 'PageDown', 35: 'End', 36: 'Home', 37: 'ArrowLeft', 38: 'ArrowUp', 39: 'ArrowRight', 40: 'ArrowDown' };

/** What a story can be explored as: what it is called, Storybook's global for it, and the window. */
export const VIEWS = {
  ltr: { name: 'left to right' },
  rtl: { name: 'right to left', globals: 'direction:rtl' },
  phone: { name: 'phone width', size: [390, 844] },
  narrow: { name: '320 px wide', size: [320, 640] },
  sketch: { name: 'the light theme', globals: 'level:sketch' },
  reader: { name: 'larger text, high contrast and large targets at phone width', globals: 'reader:helped', size: [390, 844] },
};
const nameOf = (as) => VIEWS[as]?.name ?? as;

export const walked = (entry) => entry.type === 'story' && !entry.tags?.includes('play-fn');

/** Where most of the states and transitions are, so a cycle begins with them. The other areas follow as Storybook lists them. */
const FIRST = ['Components/Overlays', 'Components/Actions & Forms', 'Components/Navigation', 'Components/Data'];

/**
 * The stories in areas of about a night's work each: `{ name, stories }`. A large area is divided between its
 * components and small ones are put together, so a new area or story finds its own place.
 */
export function nights(entries, most = 60) {
  const areas = [...Map.groupBy(entries.filter(walked), ({ title }) => title.split('/').slice(0, -1).join('/') || title)];
  const place = ([area]) => (FIRST.includes(area) ? FIRST.indexOf(area) : FIRST.length);
  const all = [];
  for (const [area, own] of areas.sort((a, b) => place(a) - place(b))) {
    const count = Math.ceil(own.length / most);
    const parts = Array.from({ length: count }, () => []);
    let before = 0;
    for (const component of Map.groupBy(own, ({ title }) => title).values()) {
      parts[Math.floor((before * count) / own.length)].push(...component);
      before += component.length;
    }
    for (const [index, stories] of parts.filter((part) => part.length).entries()) {
      const name = count > 1 ? `${area}, part ${index + 1}` : area;
      const last = all.at(-1);
      if (last && last.stories.length + stories.length <= most) all[all.length - 1] = { name: `${last.name} and ${name}`, stories: [...last.stories, ...stories] };
      else all.push({ name, stories });
    }
  }
  return all;
}

/**
 * A story of each component for each view. Every view gets a different one where there are enough, and each
 * turn moves them on by one, so every story is met in every view in time. Not one with a play function,
 * whose presses would be taken for the walk's.
 */
export function pick(entries, views, turn = 0) {
  const byComponent = Map.groupBy(entries.filter(walked), (entry) => entry.title);
  return [...byComponent.values()].flatMap((own) => views.map((as, index) => ({ story: own[(turn + index) % own.length].id, as })));
}

const clip = (text, length) => (text.length > length ? `${text.slice(0, length - 1)}…` : text);

/** An action of a trace as an instruction to a person. */
export function describe(action) {
  if (typeof action === 'string') return action;
  const [[kind, what]] = Object.entries(action);
  if (kind === 'PressKey') return `Press ${[what.alt && 'Alt', what.shift && 'Shift', KEYS[what.code] ?? `key ${what.code}`].filter(Boolean).join('+')}`;
  if (kind === 'TypeText') return `Type ${JSON.stringify(what.text)}`;
  const { role, tag, accessible_name: name, text_content: text } = what.fingerprint ?? {};
  const target = [role ?? (tag ? `<${tag}>` : ''), name ?? text ? JSON.stringify(clip((name ?? text).trim(), 50)) : ''].filter(Boolean).join(' ');
  const at = what.point ? ` at ${Math.round(what.point.x)}, ${Math.round(what.point.y)}` : '';
  return `${{ Click: 'Click', Hover: 'Point at', Scroll: 'Scroll' }[kind] ?? kind} ${target}${at}`.replace(/ +/g, ' ').trim();
}

/** Every value the rule read when it broke, under the name it has in `tests/exploration/`. */
function seen(rule, violation, snapshots = []) {
  const values = Object.fromEntries(snapshots.filter(({ name }) => RULES[rule]?.[2]?.includes(name)).map(({ name, value }) => [name, value]));
  const walk = (node) => {
    if (!node || typeof node !== 'object') return;
    for (const snapshot of Array.isArray(node.snapshots) ? node.snapshots : []) values[snapshot.name] = snapshot.value;
    for (const [key, inside] of Object.entries(node)) if (key !== 'snapshots') walk(inside);
  };
  walk(violation);
  return values;
}

/** The violations of one run, from the lines of `bombadil trace --json`. */
export function readTrace(states) {
  const found = [];
  const steps = [];
  const start = states[0]?.metadata.timestamp ?? 0;
  for (const { index, metadata } of states) {
    const at = Math.round((metadata.timestamp - start) / 1000);
    if (metadata.action) {
      const text = describe(metadata.action);
      const last = steps.at(-1);
      // A walk that keeps still waits dozens of times. That is one step.
      if (text === 'Wait' && last?.text === 'Wait') last.until = at;
      else steps.push({ at, until: at, text });
    }
    for (const { name, violation } of metadata.violations ?? []) {
      if (!found.some((one) => one.rule === name)) found.push({ rule: name, state: index, at, actions: index, seen: seen(name, violation, metadata.snapshots), timeline: timelineOf(name, metadata), steps: steps.map((step) => ({ ...step })) });
    }
  }
  return found;
}

/** One finding for a rule and a component, with every story and view it was met in. The shortest walk tells it. */
export function group(met) {
  const findings = new Map();
  for (const one of met) {
    const key = `${one.rule} ${one.component}`;
    const finding = findings.get(key) ?? { key, met: [] };
    finding.met.push(one);
    findings.set(key, finding);
  }
  return [...findings.values()].map((finding) => {
    const ordered = [...finding.met].sort((a, b) => b.again - a.again || a.actions - b.actions);
    return { ...ordered[0], key: finding.key, met: ordered.map(({ story, as, again, tries, actions }) => ({ story, as, again, tries, actions })) };
  }).sort((a, b) => b.again - a.again || a.key.localeCompare(b.key));
}

/** Why a finding is not news, or `null`. An entry covers a component, or a single story of it. */
export const knownAs = (finding, known) =>
  known.find((one) => one.rule === finding.rule && one.component === finding.component && (!one.story || finding.met.every(({ story }) => story === one.story)))?.why ?? null;

export const title = (finding) => `${finding.component.split('/').at(-1)}: ${RULES[finding.rule]?.[0] ?? finding.rule}`;

const duration = (ms) => (ms < 1000 ? `${ms} ms` : `${(ms / 1000).toFixed(1)} s`);

/** One finding as Markdown, for the report and for its issue. */
export function write(finding, { commit, run } = {}) {
  const { rule, component, story, as, source, stories, again, tries, seen: values, steps, timeline = [], actions, seconds = 30, files = [] } = finding;
  const last = steps.slice(-15);
  const state = Object.entries(values).map(([name, value]) => `${name} = ${clip(JSON.stringify(value, null, 1).replace(/\n\s*/g, ' '), 500)}`);
  const view = VIEWS[as]?.globals ? `&globals=${VIEWS[as].globals}` : '';
  return [
    `**Rule.** ${RULES[rule]?.[1] ?? rule} (\`${rule}\` in \`tests/exploration/\`)`,
    '',
    `| | |\n|---|---|`,
    `| Component | ${component}${source ? `, \`${source}\`` : ''} |`,
    `| Stories | \`${stories}\` |`,
    `| Met in | ${finding.met.map((one) => `\`${one.story}\` ${nameOf(one.as)} (${one.again} of ${one.tries} more runs)`).join('<br>')} |`,
    `| How sure | ${tries === 0 ? 'Not known. Exploring it again could not be done.' : again === tries ? 'Every run since has met it.' : again > 0 ? 'It comes and goes, so timing matters.' : 'Met once and not again. It may be a race, or chance.'} |`,
    ...(commit ? [`| Commit | ${commit} |`] : []),
    ...(run ? [`| Run | ${run} |`] : []),
    '',
    '**What the page was like**',
    '',
    '```text',
    ...state,
    '```',
    '',
    `**What led to it** (${last.length < steps.length ? `the last ${last.length} of ${actions} actions` : `all ${actions} actions`}, ${nameOf(as)})`,
    '',
    ...last.map((step, index) => `${index + 1}. ${step.until > step.at ? `Wait ${duration(step.until - step.at)}` : step.text}${index ? ` · ${duration(step.at - last[index - 1].until)} later` : ''}`),
    '',
    ...(timeline.length ? [
      '**What focus and the popups did**, in milliseconds before the rule broke',
      '',
      '```text',
      ...timeline.map(({ before, what }) => `${String(-before).padStart(6)}  ${what.replaceAll('`', "'")}`),
      '```',
      '',
    ] : []),
    '**See it again**',
    '',
    '```bash',
    'pnpm build-storybook',
    `pnpm test:explore ${story} --as ${as} --seconds ${seconds}`,
    `pnpm storybook   # then /?path=/story/${story}${view}`,
    '```',
    ...(files.length ? ['', `Files: ${files.map((file) => `\`${file}\``).join(', ')}`] : []),
  ].join('\n').replaceAll('@', '@\u200b');
}

/**
 * What was walked of an area, `{ name, stories }` with the stories' ids. A shard, a run in fewer views and one
 * that could not start some of its stories each did less than the whole, and a report must not say otherwise.
 */
function covered({ name, stories }, runs) {
  const views = Map.groupBy(runs.filter((one) => stories.includes(one.story) && !one.error), ({ as }) => as);
  const said = [...views].map(([as, own]) => [nameOf(as), new Set(own.map(({ story }) => story)).size]);
  const whole = said.filter(([, count]) => count === stories.length).map(([view]) => view);
  const part = said.filter(([, count]) => count < stories.length).map(([view, count]) => `${view} (${count} of ${stories.length})`);
  const parts = [
    ...(whole.length ? [`every story in each of these views: ${whole.join(', ')}`] : []),
    ...(part.length ? [`some of its stories in: ${part.join(', ')}`] : []),
  ];
  return `**${name}**, ${parts.join('; ') || 'none of its stories'}`;
}

/** The whole night: what is new first, then what comes and goes, then what is known. */
export function report({ findings, runs, known = [], commit, run, area }) {
  const count = (code) => runs.filter((one) => one.code === code && !one.error).length;
  const fresh = findings.filter((finding) => !knownAs(finding, known));
  const old = findings.filter((finding) => knownAs(finding, known));
  const errors = runs.filter((one) => one.error);
  const actions = runs.reduce((sum, one) => sum + one.actions, 0);
  return [
    '# Exploration',
    '',
    ...(area ? [`${covered(area, runs)}.`, ''] : []),
    `${runs.length} runs over ${new Set(runs.map((one) => one.component)).size} components, ${actions.toLocaleString('en')} random actions. ${count(0)} met nothing, ${count(2)} broke a rule, ${errors.length} could not run.`,
    '',
    ...(fresh.length ? ['| To follow up | Met again | Story |', '|---|---|---|', ...fresh.map((one) => `| ${title(one)} | ${one.again} of ${one.tries} | \`${one.story}\` |`), ''] : ['Nothing new.', '']),
    ...fresh.flatMap((one) => [`## ${title(one)}`, '', write(one, { commit, run }), '']),
    ...(old.length ? ['## Already known', '', ...old.map((one) => `- ${title(one)}. ${knownAs(one, known)}`), ''] : []),
    ...(errors.length ? ['## Could not run', '', ...errors.map((one) => `- \`${one.story}\` ${nameOf(one.as)}: ${one.error}`), ''] : []),
  ].join('\n');
}

/** The stories of an area or a component by its name, such as `Overlays` or `Button`. Any part of a title will do where nothing has that name. */
export function named(entries, name) {
  const wanted = name.toLowerCase();
  const all = entries.filter(walked);
  const exact = all.filter(({ title }) => title.toLowerCase().split('/').includes(wanted));
  return exact.length ? exact : all.filter(({ title }) => title.toLowerCase().includes(wanted));
}

const MARK = (key) => `<!-- exploration: ${key} -->`;

/**
 * What to do about each finding, given the issues there are. One that was met a second time and has no
 * issue gets one. One whose issue was closed as done is reopened. One closed as not planned stays closed.
 */
export function file({ findings, known, issues, most = 10 }) {
  const steps = [];
  for (const finding of findings) {
    if (knownAs(finding, known) || finding.again === 0) continue;
    const issue = issues.find(({ body }) => body?.includes(MARK(finding.key)));
    if (!issue) steps.push({ do: 'open', finding });
    else if (issue.state === 'closed' && issue.state_reason !== 'not_planned') steps.push({ do: 'reopen', finding, number: issue.number });
  }
  const opened = steps.filter((step) => step.do === 'open');
  return { steps: steps.filter((step) => step.do !== 'open' || opened.indexOf(step) < most), held: Math.max(0, opened.length - most) };
}

export const issueBody = (finding, context) => `${MARK(finding.key)}\n${write(finding, context)}`;
