/**
 * What these components say by themselves, in English (ADR 0024). One export for each component, named as the
 * component is, so a bundler keeps only the ones that are drawn.
 */

export const appShell = {
  /** The corner control's name while a page is current: the index's name, then the page's. */
  cornerOn: ({ label, page }: { label: string; page: string }) => `${label}, ${page}`,
  /** The corner control's tooltip, when the shortcut is on. */
  cornerShortcut: ({ label }: { label: string }) => `${label} (Ctrl K or ⌘ K)`,
  /** The name of the search field. */
  search: ({ label }: { label: string }) => `Search ${label}`,
  /** The search field's prompt, when `searchPlaceholder` is not given. */
  searchPlaceholder: 'Go to…',
  /** Read out when a search finds nothing. */
  nothingMatches: ({ text }: { text: string }) => `Nothing matches “${text}”.`,
  /** The name of the page behind the open index, which closes it. */
  back: 'Back to the page',
  /** The name of the dock. */
  dock: ({ label }: { label: string }) => `${label}, main pages`,
  /** The dock's last button, which opens the index. */
  all: 'All',
  /** The name of the dock's last button. */
  allName: ({ label }: { label: string }) => `All, ${label}`,
  /** The name of the dock's last button, when a page that is not in the dock has a note. */
  allNameNote: ({ note, page, label }: { note: string; page: string; label: string }) => `All, ${note} in ${page}, ${label}`,
  /** The name of the dock's last button, when a page that is not in the dock is marked and has no note. */
  allNameLook: ({ page, label }: { page: string; label: string }) => `All, needs a look in ${page}, ${label}`,
  /** In the footer bar: the control that opens the reader's display settings. */
  display: 'Display',
  /** The footer's corner control, and the title of what it opens. */
  options: 'Options',
  /** Under a preview: which of an entry's previews is showing. */
  previewCount: ({ at, total }: { at: number; total: number }) => `${at} of ${total}`,
  /** The name of the button to the preview before. */
  previousPreview: 'Previous preview',
  /** The name of the button to the next preview. */
  nextPreview: 'Next preview',
  /** The name of the strip at the foot of the index, when there is more to scroll to. */
  moreBelow: 'More below',
  /** The name of that strip, with the groups below: "Estate, Settings". */
  moreBelowNamed: ({ groups }: { groups: string }) => `More below: ${groups}`,
  /** On that strip, when no group starts below. */
  more: 'More',
  /** The name of a `ShellPage`'s bar, while it scrolls. */
  contextBar: ({ title }: { title: string }) => `${title} bar`,
};

export const mobileNav = {
  /** The drawer's title, when `title` is not given. */
  title: 'Menu',
  /** The button that opens the drawer, when `triggerLabel` is not given. */
  trigger: 'Menu',
};

export const siteHeader = {
  /** The link to the page's content, when `skipLabel` is not given. */
  skip: 'Skip to content',
};

export const blogPost = {
  /** The author card's heading. */
  writtenBy: ({ name }: { name: string }) => `Written by ${name}`,
  /** The author, when `author` is not given. */
  authorName: 'Ryan Kelly',
  /** The line under that author's name. */
  authorDescription: 'ryankelly.dev • Systems Architecture & Brutalist UI',
};

export const anchorHeading = {
  /** The name and tooltip of the link after a heading. */
  copyLink: 'Copy link to this section',
  /** On that link, before it is pressed. */
  copy: 'Copy link',
  /** On that link, once the address is copied. */
  copied: 'Copied',
  /** On that link, and read out, when the address could not be copied. */
  failed: 'Copy failed',
  /** Read out once the address is copied. */
  copiedStatus: 'Link copied',
};

export const breadcrumbs = {
  /** The name of the trail, when `aria-label` is not given. */
  label: 'Breadcrumb',
};

export const codeBlock = {
  /** The name of the copy button. */
  copyCode: 'Copy code',
  /** On the copy button, before it is pressed. */
  copy: 'Copy',
  /** On the copy button, once the code is copied. */
  copied: 'Copied',
  /** On the copy button, when the code could not be copied. */
  failed: 'Failed',
  /** The name of the code's region, when the block has no `title`. */
  code: 'Code',
  /** Read out once the code is copied. */
  copiedStatus: 'Code copied',
  /** Read out when the code could not be copied. */
  failedStatus: 'Copy failed',
};

export const codeTabs = {
  /** A tab that was given no label, by its place. */
  tab: ({ position }: { position: number }) => `Tab ${position}`,
  /** The name of the tab list, without a `label` or a `group`. */
  label: 'Code variants',
  /** The caption of the `segmented` variant, without a `label` or a `group`. */
  caption: 'source',
};

export const docPager = {
  /** The name of the navigation. */
  label: 'Page navigation',
  /** Over the title of the page before. */
  previous: 'Previous',
  /** Over the title of the next page. */
  next: 'Next',
};

export const docsHeader = {
  /** The name of the sidebar button, while the sidebar is closed. */
  openNavigation: 'Open navigation',
  /** The name of the sidebar button, while the sidebar is open. */
  closeNavigation: 'Close navigation',
  /** The name of the top-level navigation. */
  nav: 'Main',
  /** On the search button. */
  search: 'Search',
  /** The name of the search button. */
  searchName: 'Search documentation',
  /** The name of the search button, with its keyboard hint. */
  searchNameShortcut: ({ shortcut }: { shortcut: string }) => `Search ${shortcut}, documentation`,
  /** The name of the theme button, with the level in use. */
  themeLevel: ({ current }: { current: string }) => `Theme level (current: ${current})`,
  /** The name of the group of levels in the theme menu. */
  level: 'Level',
  /** The name of the button that opens the reader's display settings. */
  display: 'Display',
};

export const docsLayout = {
  /** The title of the sidebar's drawer, when `sidebarTitle` is not given. */
  sidebarTitle: 'Navigation',
  /** The link to the page's content. */
  skip: 'Skip to content',
};

export const docsSidebar = {
  /** Above the tree, when `label` is not given. */
  label: 'Docs',
  /** The name of the navigation. */
  nav: 'Documentation',
  /** The name of the button that closes a group. */
  collapse: ({ label }: { label: string }) => `Collapse ${label}`,
  /** The name of the button that opens a group. */
  expand: ({ label }: { label: string }) => `Expand ${label}`,
};

export const tableOfContents = {
  /** Above the list, when `label` is not given. */
  label: 'On this page',
  /** The name of the navigation, when `aria-label` is not given. */
  nav: 'Table of contents',
};

/** Two digits, as the deck's counter has always shown them: `03`. */
const two = (value: number): string => String(value).padStart(2, '0');

export const slideDeck = {
  /** In the control bar: which slide is showing. */
  counter: ({ slide, total }: { slide: number; total: number }) => `Slide ${two(slide)} / ${two(total)}`,
  /** Read out on reaching a slide: where it is, and its title if it has one. */
  announce: ({ slide, total, title }: { slide: number; total: number; title?: string }) => `Slide ${slide} of ${total}${title ? `: ${title}` : ''}`,
  /** The button to the slide before. */
  previous: 'Prev',
  /** The button to the next slide. */
  next: 'Next',
  /** The name and tooltip of the autoplay button, while it is stopped. */
  startAutoplay: 'Start autoplay',
  /** The name and tooltip of the autoplay button, while it is running. */
  pauseAutoplay: 'Pause autoplay',
  /** The name of the notes button, while the notes are hidden. */
  showNotes: 'Show speaker notes',
  /** The name of the notes button, while the notes are showing. */
  hideNotes: 'Hide speaker notes',
  /** The notes button's tooltip, while the notes are hidden. */
  showNotesHint: 'Speaker notes (N)',
  /** The notes button's tooltip, while the notes are showing. */
  hideNotesHint: 'Hide notes (N)',
  /** The name of the button that holds the background still. */
  holdBackground: 'Hold background still',
  /** That button's tooltip, while the background moves. */
  holdBackgroundHint: 'Hold background still (M)',
  /** That button's tooltip, while the background is held. */
  moveBackgroundHint: 'Move background (M)',
  /** The name of the fullscreen button, outside fullscreen. */
  enterFullscreen: 'Enter fullscreen',
  /** The name of the fullscreen button, in fullscreen. */
  exitFullscreen: 'Exit fullscreen',
  /** The fullscreen button's tooltip, outside fullscreen. */
  enterFullscreenHint: 'Fullscreen (F)',
  /** The fullscreen button's tooltip, in fullscreen. */
  exitFullscreenHint: 'Exit fullscreen (F)',
  /** The heading of the notes panel. */
  notes: 'Speaker notes',
  /** In the notes panel, on a slide that has none. */
  noNotes: 'No notes on this slide.',
  /** In the list of keys: what → and Space do. */
  keyNext: 'Next',
  /** In the list of keys: beside →. */
  keyNextDescription: 'Advance one slide, wrapping at the end',
  /** In the list of keys: beside Space. */
  keyNextAlsoDescription: 'Advance one slide, as → does',
  /** In the list of keys: what ← does. */
  keyPrevious: 'Previous',
  /** In the list of keys: beside ←. */
  keyPreviousDescription: 'Go back one slide, wrapping at the start',
  /** In the list of keys: what F does. */
  keyFullscreen: 'Fullscreen',
  /** In the list of keys: beside F. */
  keyFullscreenDescription: 'Toggle fullscreen on the deck frame',
  /** In the list of keys: what N does. */
  keyNotes: 'Notes',
  /** In the list of keys: beside N. */
  keyNotesDescription: 'Toggle the presenter panel — bound only when a slide carries notes',
  /** In the list of keys: what M does. */
  keyMotion: 'Motion',
  /** In the list of keys: beside M. */
  keyMotionDescription: 'Hold the background still, or let it move — bound only when a slide has one',
};
