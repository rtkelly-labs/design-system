/**
 * What the controls and surfaces say by themselves, in English (ADR 0024). One export for each component, named as the
 * component is, so a bundler keeps only the ones that are drawn.
 */
import { number, plural } from '../plural';

export const avatar = {
  /** What the image shows, when the author does not say. */
  image: 'Avatar',
};

export const rangeSlider = {
  /** The name of the lower end, when the author does not say. */
  minimum: 'Minimum',
  /** The name of the upper end. */
  maximum: 'Maximum',
};

export const modal = {
  /** The name of the button in the corner. */
  close: 'Close dialog',
  /** The button in the footer, when the author gives no footer. */
  dismiss: 'Close',
};

export const drawer = {
  /** The name of the button in the corner. */
  close: 'Close drawer',
  /** The button in the footer, when the author gives no footer. */
  dismiss: 'Close',
};

export const popover = {
  /** The name of the button in the corner. */
  close: 'Close',
};

/** Each choice of a display setting, beside its setting's name. */
const A11Y_CHOICES: Record<string, Record<string, string>> = {
  colors: { standard: 'Standard', 'red-green': 'Red-green', 'blue-yellow': 'Blue-yellow', none: 'No colour' },
  contrast: { system: 'System', standard: 'Standard', high: 'High' },
  motion: { system: 'System', full: 'Full', reduced: 'Reduced' },
  text: { standard: 'Standard', large: 'Large', larger: 'Larger' },
  density: { system: 'Auto', compact: 'Compact', standard: 'Standard', roomy: 'Roomy' },
  targets: { standard: 'Standard', large: 'Large' },
};

/** Each choice where its setting's name is not beside it. */
const A11Y_ALONE: Record<string, Record<string, string>> = {
  colors: { 'red-green': 'Red-green', 'blue-yellow': 'Blue-yellow', none: 'No colour' },
  contrast: { standard: 'Standard contrast', high: 'High contrast' },
  motion: { full: 'Full motion', reduced: 'Reduced motion' },
  text: { large: 'Large text', larger: 'Larger text' },
  density: { compact: 'Compact', standard: 'Standard density', roomy: 'Roomy' },
  targets: { large: 'Large targets' },
};

type A11ySettingName = 'colors' | 'contrast' | 'motion' | 'text' | 'density' | 'targets';

export const a11ySettings = {
  /** The heading of the panel, and its accessible name. */
  title: 'Display',
  /** The name of the button that opens the panel, which shows only an icon. */
  open: 'Display',
  /** The name of the choice of theme, and of the theme in the toast that says what changed. */
  theme: 'Theme',
  /** Under the choice of theme. */
  themeHelp: 'Light or dark, for the whole page.',
  /** The name of the colours setting. */
  colors: 'Colours',
  /** Under the colours setting. */
  colorsHelp: 'The ones you find hard to tell apart. Changes code, diffs and charts.',
  /** The name of the contrast setting. */
  contrast: 'Contrast',
  /** Under the contrast setting. */
  contrastHelp: 'Pure black and white, with solid lines.',
  /** The name of the motion setting. */
  motion: 'Motion',
  /** Under the motion setting. */
  motionHelp: 'Stops things sliding and fading.',
  /** The name of the text setting. */
  text: 'Text',
  /** Under the text setting. */
  textHelp: 'Makes all text bigger, and leaves the space around it.',
  /** The name of the density setting. */
  density: 'Density',
  /** Under the density setting. */
  densityHelp: 'How close together things are. Auto leaves it to the site.',
  /** The name of the targets setting. */
  targets: 'Targets',
  /** Under the targets setting. */
  targetsHelp: 'Makes buttons and fields at least 44 pixels high.',
  /** One choice of a setting, in the row beside the setting's name: `choice('contrast', 'high')` is "High". */
  choice: ({ setting, value }: { setting: A11ySettingName; value: string }): string => A11Y_CHOICES[setting]?.[value] ?? value,
  /** One choice where its setting is not named beside it: `alone('contrast', 'high')` is "High contrast". */
  alone: ({ setting, value }: { setting: A11ySettingName; value: string }): string => A11Y_ALONE[setting]?.[value] ?? value,
  /** The switch under density that keeps the choice to the page being read. */
  onlyThisPage: 'Text and density only on this page',
  /** The button that undoes every choice. */
  reset: 'Back to standard',
  /** The link from a short panel to the page that has every setting. */
  more: 'Accessibility and more',
  /** The button that closes the panel, where it is a dialog. */
  done: 'Done',
  /** On a control that opens the panel, when nothing was changed. */
  summaryStandard: 'Standard',
  /** On a control that opens the panel, when only single pages have choices of their own. */
  summaryByPage: 'Changed by page',
  /** On a control that opens the panel, when more than one setting was changed. */
  summaryChanged: ({ count }: { count: number }) => `${count} changed`,
  /** The toast after the panel closes: the one setting that was changed by name, or how many were. */
  changed: ({ names }: { names: readonly string[] }) => (names.length === 1 ? `${names[0]} changed` : `${names.length} settings changed`),
  /** Under that toast's title: the names of the settings that were changed. */
  changedList: ({ names }: { names: readonly string[] }) => names.join(', '),
  /** The toast's button that puts the settings back. */
  undo: 'Undo',
};

export const displaySettings = {
  /** The heading over the theme, the text and the density. */
  appearance: 'Appearance',
  /** The heading over the other settings. */
  accessibility: 'Accessibility',
  /** The button beside a heading that puts back the settings under it. */
  groupReset: 'Back to standard',
  /** That button's accessible name, with its heading. */
  groupResetLabel: ({ heading }: { heading: string }) => `${heading} back to standard`,
  /** The name of the box that shows what each setting changes. */
  sample: 'Sample',
  /** The comment in the sample of code. */
  sampleComment: '// One retry, then give up.',
  /** The name of the sample chart. */
  sampleChart: 'Latency',
  /** The label of the sample field. */
  sampleField: 'Retries',
  /** The sample button. */
  sampleButton: 'Run now',
  /** The label of the sample switch. */
  sampleSwitch: 'Page the owner',
  /** The heading over the pages that have a text size and a density of their own. */
  pages: 'Pages with their own settings',
  /** Under that heading when there are none. `switchName` is the name of the switch that gives a page its own. */
  noPages: ({ switchName }: { switchName: string }) => `None. Turn on “${switchName}” in the settings of any page to give it its own.`,
  /** What one page has, from the names of its two choices as the rows write them: "Large text, compact density". */
  pageSummary: ({ text, density }: { text: string; density: string }) => `${text} text, ${density.toLowerCase()} density`,
  /** The button that takes a page's own settings away. */
  removePage: 'Remove',
  /** That button's accessible name, with the page's. */
  removePageLabel: ({ page }: { page: string }) => `Remove the settings of ${page}`,
  /** The button that undoes every choice, on every page. */
  resetAll: 'Everything back to standard',
};

export const alertDialog = {
  /** The button that does the action, when the author names none. */
  confirm: 'Confirm',
  /** The button that closes the dialog without doing it, when the author names none. */
  cancel: 'Cancel',
};

export const button = {
  /** Read out when a button starts to wait, when the author does not say what for. */
  pending: 'Working',
};

export const spinner = {
  /** Read out in place of the mark, when the author does not say what is being waited for. */
  loading: 'Loading',
};

export const card = {
  /** The name of the link on the cover image and on the title. */
  linkTo: ({ title }: { title?: string }) => `Link to ${title || 'card'}`,
  /** The cover image's text, for a card with no title. */
  image: 'Card Image',
  /** The link at the foot of the card, before its arrow. */
  learnMore: 'Learn more',
  /** The name of that link, which says what there is more about. */
  learnMoreAbout: ({ title }: { title?: string }) => (title ? `Learn more about ${title}` : 'Learn more'),
};

export const colophonCard = {
  /** The author's name, when none is given. */
  authorName: 'Ryan Kelly',
  /** The author's role, when none is given. */
  authorRole: 'STAFF ENGINEER // DISTRIBUTED SYSTEMS & TOOLING',
  /** A few words about the author, when none are given. */
  bio: 'I build high-throughput data engines, compiler extensions, and developer tooling.',
  /** The first of the links drawn when none are given: the author's code. */
  linkGitHub: 'GitHub',
  /** The second: the author's site. */
  linkBlog: 'Blog',
  /** The third: sharing the page. */
  linkShare: 'Share',
  /** The fourth: the feed. */
  linkRss: 'RSS feed',
};

export const colorField = {
  /** What the field is called when it has no label. */
  name: 'Colour',
  /** The name of the well that opens the browser's own picker. */
  choose: ({ name }: { name: string }) => `${name}: choose`,
  /** The name of the button that picks a colour from the screen. */
  pick: ({ name }: { name: string }) => `${name}: pick from the screen`,
};

export const combobox = {
  /** In the list, when nothing matches what was typed and the author gives no words for it. */
  empty: 'Nothing matches',
  /** In the list, while options are fetched and the author gives no words for it. */
  loading: 'Loading…',
  /** The name of the button that empties a field holding one option. */
  clear: 'Clear',
  /** The name of the button that empties a field holding several. */
  clearAll: 'Clear all',
  /** The name of the button that opens the list. */
  showOptions: 'Show options',
  /** The name of the button that removes one chosen option. */
  remove: ({ label }: { label: string }) => `Remove ${label}`,
};

export const commandPalette = {
  /** The dialog's title and the list's name, when the author gives none. */
  title: 'Commands',
  /** In the empty field, and the field's name, when the author gives none. */
  placeholder: 'Search commands',
  /** In the list, when nothing matches what was typed and the author gives no words for it. */
  empty: 'Nothing matches',
  /** In the list, beside the spinner, while commands are on their way. */
  loading: 'Loading commands',
  /** In the footer, after the arrow keys: what they do. */
  hintMove: 'move',
  /** In the footer, the name of the Enter key as it is drawn. */
  keyEnter: 'Enter',
  /** In the footer, after the Enter key: what it does. */
  hintRun: 'run',
  /** In the footer, the name of the Escape key as it is drawn. */
  keyEscape: 'Esc',
  /** In the footer, after the Escape key: what it does. */
  hintClose: 'close',
};

export const table = {
  /** The name of the region the table scrolls in, when the author gives none. */
  label: 'Table',
};

export const dataTable = {
  /** In the body, when there are no rows and the author gives no words for it. */
  empty: 'No items found.',
  /** Read out with a column's sort button: what the next press does, for a column not yet sorted. */
  sortAscending: 'Sort ascending',
  /** Read out with a column's sort button: what the next press does, for one sorted upwards. */
  sortDescending: 'Sort descending',
  /** Read out with a column's sort button: what the next press does, for one sorted downwards. */
  removeSort: 'Remove sort',
  /** The name of the header's checkbox, when every row is in the body. */
  selectAll: 'Select all rows',
  /** The name of the header's checkbox, when the body holds one page of the rows. */
  selectPage: 'Select all rows on this page',
  /** The name of a row's checkbox: the row's header, or its key. */
  selectRow: ({ name }: { name: string | number }) => `Select ${name}`,
  /** The name of the region the table scrolls in, when it has no caption: its column headings. */
  tableOf: ({ headings }: { headings: readonly string[] }) => `Table of ${headings.join(', ')}`,
  /** That name when the columns have no headings either. */
  untitled: 'Table',
};

export const calendar = {
  /** The name of the button that turns back a month. */
  previousMonth: 'Previous month',
  /** The name of the button that turns on a month. */
  nextMonth: 'Next month',
  /** The name of the first day of a chosen range: its date, and which end it is. */
  firstDay: ({ date }: { date: string }) => `${date}, first day`,
  /** The name of the last day of a chosen range: its date, and which end it is. */
  lastDay: ({ date }: { date: string }) => `${date}, last day`,
};

export const datePicker = {
  /** The name of the button that opens the calendar, and of the calendar, on a field for a day. */
  chooseDate: 'Choose a date',
  /** The same, on a field for a day and a time. */
  chooseDateTime: 'Choose a date and time',
  /** Beside the time under the calendar, and that field's name. */
  time: 'Time',
  /** The button that closes a calendar with a time under it. */
  done: 'Done',
};

export const dateRangePicker = {
  /** The name of the first day's field, when the author gives none. */
  from: 'From',
  /** The name of the last day's field, when the author gives none. */
  to: 'To',
  /** Drawn between the two fields. */
  between: 'to',
  /** The name of the button that opens the calendar, and of the calendar. */
  choose: 'Choose the days',
  /** Under the calendar, before either end is pressed. */
  hintFirst: 'Press the first day, then the last',
  /** Under the calendar, once one end is pressed. */
  hintOther: 'Now the other end',
};

export const errorSummary = {
  /** The heading over the list of errors, when the author gives none. */
  title: 'There is a problem',
};

export const wizard = {
  /** Over the steps where there is no room for their names. */
  position: ({ step, steps, name }: { step: number; steps: number; name: string }) => `Step ${step} of ${steps}: ${name}`,
  /** The mark beside a step that has an answer. */
  answered: 'answered',
  /** The button to the step before. */
  back: 'Back',
};

export const fileDrop = {
  /** In the area, for a field that takes one file, when the author gives no words for it. */
  prompt: 'Choose a file, or drop it here',
  /** In the area, for a field that takes several. */
  promptMultiple: 'Choose files, or drop them here',
  /** Under the area: a file of a type the field does not take. */
  refusedType: ({ name }: { name: string }) => `${name} is not a type of file this takes.`,
  /** Under the area: a file that is too large. Both sizes are rounded, so they can read the same. */
  refusedSize: ({ name, size, most }: { name: string; size: string; most: string }) =>
    (size === most ? `${name} is just over ${most}, which is the most.` : `${name} is ${size}, and the most is ${most}.`),
  /** Under the area: a second file given to a field that takes one. */
  refusedCount: ({ name }: { name: string }) => `Only one file at a time, so ${name} was left out.`,
  /** Under the area: a folder. */
  refusedFolder: ({ name }: { name: string }) => `${name} is a folder. Choose the files in it.`,
  /** Under the area: why the first file was not taken, and how many more were not. */
  refused: ({ reason, others }: { reason: string; others: number }) => (others > 0 ? `${reason} ${others} more ${plural(others, 'was', 'were')} not taken.` : reason),
};

export const filterBar = {
  /** The name of the field, when the author gives none. */
  label: 'Filter',
  /** In the empty field, when the author gives no words for it. */
  placeholder: 'key=value or text',
  /** The button that removes every filter, when the author gives no words for it. */
  clear: 'Clear all',
  /** The name of the list of chips. */
  active: 'Active filters',
  /** The name of the button that puts a chip back in the field: the filter as it reads. */
  edit: ({ filter }: { filter: string }) => `Edit filter ${filter}`,
  /** The name of the button that removes a chip. */
  remove: ({ filter }: { filter: string }) => `Remove filter ${filter}`,
};

export const filters = {
  /** An expression with nothing before its operator: the operator, and an expression that would do. */
  missingField: ({ operator, example }: { operator: string; example: string }) => `Add a field name before ${operator}, as in ${example}.`,
  /** An expression whose field has a space or a `!` in it. */
  notField: ({ key }: { key: string }) => `“${key}” is not a field name. Field names have no spaces; put text in quotes to search for it.`,
  /** An expression with nothing after its operator: what was written so far. */
  missingValue: ({ expression }: { expression: string }) => `Add a value after ${expression}.`,
  /** A comparison with something other than a number: the value, and an expression that would do. */
  notNumber: ({ value, example }: { value: string; example: string }) => `“${value}” is not a plain number. Write ${example}, or put the text in quotes to search for it.`,
};

export const idChip = {
  /** The name of the copy button: the whole id, and what kind it is when the author says. */
  copy: ({ value, label }: { value: string; label?: string }) => `Copy ${label ? `${label} ID` : 'ID'} ${value}`,
  /** On the copy button for two seconds after a copy, and read out then. */
  copied: 'Copied',
  /** On the copy button after a copy that did not work. */
  failed: 'Failed',
  /** Read out after a copy that did not work. */
  copyFailed: 'Copy failed',
};

export const link = {
  /** Read out after a link that opens a new tab. */
  newTab: '(opens in a new tab)',
};

export const metadataGrid = {
  /** The heading of the cell with the date. */
  published: 'Published',
  /** The heading of the cell with the reading time. */
  readTime: 'Read time',
  /** The heading of the cell with the series. */
  series: 'Series track',
  /** In the series cell, for an article that is in none. */
  standalone: 'Standalone',
  /** The heading of the cell with the tags. */
  topics: 'Topics',
};

export const noteBlock = {
  /** Beside the icon of a note, when the author gives no title. */
  note: 'Note',
  /** Beside the icon of a tip. */
  tip: 'Pro tip',
  /** Beside the icon of a warning. */
  warning: 'Warning',
  /** Beside the icon of a note that matters. */
  important: 'Important',
};

export const pagination = {
  /** The name of the navigation region, when the author gives none. */
  label: 'Pagination',
  /** The name of the arrow to the page before. */
  previous: 'Previous Page',
  /** The name of the arrow to the page after. */
  next: 'Next Page',
  /** The name of a page's number in the list. */
  page: ({ page }: { page: number }) => `Page ${page}`,
  /** In place of the list where there is no room for it: the page, and how many there are when that is known. */
  status: ({ page, total }: { page: number; total?: number }) => (total === undefined ? `Page ${page}` : `${page} of ${total}`),
  /** The name of the gap before the current page, which opens a field for a page number. */
  earlier: 'Earlier pages. Go to page',
  /** The name of the gap after the current page. */
  later: 'Later pages. Go to page',
};

export const pageJump = {
  /** The popover's heading. */
  title: 'Go to page',
  /** The name of the field: the pages there are. */
  label: ({ total }: { total: number }) => `Page number, 1 to ${number(total)}`,
  /** Under the field: what was typed is not a page. */
  noPage: ({ typed }: { typed: string }) => `There is no page ${typed}.`,
  /** The button that goes to the page. */
  go: 'Go',
};

export const tablePagination = {
  /** The name of the page list, when the author gives none. */
  label: 'Pages',
  /** What the rows are called, in the plural, when the author does not say. */
  rows: 'rows',
  /** The rows on this page: `26–50`. It is given to `status`, and drawn strong there. */
  range: ({ first, last }: { first: number; last: number }) => `${number(first)}–${number(last)}`,
  /** Which rows these are, what they are, and how many there are, as well as that is known: `26–50 of 3,204 runs`. */
  status: ({ range, noun, count, countIs }: { range: string; noun: string; count: number | undefined; countIs: 'exact' | 'at-least' | 'about' }) => {
    if (count === undefined) return `${range} ${noun}`;
    if (countIs === 'at-least') return `${range} of ${number(count)}+ ${noun}`;
    return countIs === 'about' ? `${range} of about ${number(count)} ${noun}` : `${range} of ${number(count)} ${noun}`;
  },
  /** In place of `status`, when there are no rows. */
  none: ({ noun }: { noun: string }) => `No ${noun}`,
  /** Read out while the next page loads. */
  loadingPage: ({ page }: { page: number }) => `Loading page ${page}`,
  /** The name of the choice of how many rows a page holds. */
  perPage: 'Per page',
};

export const resourceState = {
  /** The title of the warning when a load failed and there is nothing to show, when the author gives none. */
  errorTitle: 'Could not load',
  /** The title of the note over data kept from an earlier load, when the author gives none. */
  staleTitle: 'Showing the last good data',
};

export const select = {
  /** In the open list, when there are no options. */
  empty: 'No options',
};

export const splitPane = {
  /** The name of the second pane, when the author gives none: the divider's label. */
  after: ({ label }: { label: string }) => `After ${label}`,
};

export const tldr = {
  /** The heading of the summary. */
  title: 'TL;DR',
};

export const tabs = {
  /** Read out after the text of a tab with unsaved changes. */
  unsaved: ', unsaved changes',
  /** The name of a tab with unsaved changes, for one the author names with `aria-label`. */
  unsavedName: ({ name }: { name: string }) => `${name}, unsaved changes`,
  /** The tooltip of a tab's close button, when the author gives none. */
  close: 'Close',
  /** That button's accessible name. `tab` stands for the tab's own name, which is read from the page: put it where it goes and leave it as it is. */
  closeTab: ({ tab }: { tab: string }) => `Close ${tab}`,
};

export const timeRange = {
  /** The name of the group of presets, when the author gives none. */
  label: 'Time range',
  /** The preset for the last fifteen minutes. */
  preset15m: '15m',
  /** The preset for the last hour. */
  preset1h: '1h',
  /** The preset for the last six hours. */
  preset6h: '6h',
  /** The preset for the last day. */
  preset24h: '24h',
  /** The preset for the last week. */
  preset7d: '7d',
  /** Beside the presets once a chart has zoomed the window: how wide the window is now. */
  zoomed: ({ duration }: { duration: string }) => `Zoomed · ${duration}`,
  /** The window's two ends, and the zone they are written in. */
  utc: ({ range }: { range: string }) => `${range} UTC`,
  /** The button that goes back to the preset the window was zoomed from. */
  resetTo: ({ preset }: { preset: string }) => `Reset to ${preset}`,
};

export const toast = {
  /** The name of the region the toasts are in, when the author gives none. */
  label: 'Notifications',
  /** The name of the button that closes a toast. */
  dismiss: 'Dismiss notification',
};

export const trackCard = {
  /** The badge in the header: which track this is. */
  track: ({ number }: { number: string | number }) => `Track ${number}`,
  /** In the header: how many of the milestones are done. */
  progress: ({ completed, total, percent }: { completed: number; total: number; percent: number }) => `${completed}/${total} completed (${percent}%)`,
  /** Under the left end of the progress bar. */
  start: '0% start',
  /** Under the middle of the progress bar: how many milestones there are. */
  target: ({ total }: { total: number }) => `Target: complete ${total} units`,
  /** Under the right end of the progress bar. */
  ready: '100% ready',
  /** The mark beside the milestone being read. */
  active: 'Active',
  /** In place of the arrow, on a milestone with nothing to read yet. */
  comingSoon: 'Coming soon',
};

export const treeView = {
  /** In an open branch while its children are fetched, when the author gives no words for it. */
  loading: 'Loading…',
};

export const polledResource = {
  /** The error of a load that failed without saying why. */
  unknownError: 'Unknown error',
};
