/**
 * What a component looks like in one small box: the pictures beside the docs site's index.
 *
 * They are the compendium's own drawings, so a component is drawn from its stories once and shown
 * in both. `CHOSEN` is for the ones a sheet of paper and a box of 256 by 176 pixels show
 * differently: a table of every state is too small to read there, a whole page has to be seen
 * whole, and what opens over a page has to be open. `apps/site/scripts/generate-pictures.mjs`
 * writes them out as markup.
 */

import type { ReactNode } from 'react';

import * as AlertDialogStories from '../../design-system/src/stories/AlertDialog.stories';
import * as ButtonStories from '../../design-system/src/stories/Button.stories';
import * as CardStories from '../../design-system/src/stories/Card.stories';
import * as CheckboxStories from '../../design-system/src/stories/Checkbox.stories';
import * as CommandPaletteStories from '../../design-system/src/stories/CommandPalette.stories';
import * as ContextMenuStories from '../../design-system/src/stories/ContextMenu.stories';
import * as DocsLayoutStories from '../../design-system/src/stories/DocsLayout.stories';
import * as DocsPortalStories from '../../design-system/src/stories/DocsPortal.stories';
import * as DrawerStories from '../../design-system/src/stories/Drawer.stories';
import * as FigureCompositionsStories from '../../design-system/src/stories/FigureCompositions.stories';
import * as FileChangeTreeStories from '../../design-system/src/stories/FileChangeTree.stories';
import * as IdChipStories from '../../design-system/src/stories/IdChip.stories';
import * as IconsStories from '../../design-system/src/stories/Icons.stories';
import * as InputStories from '../../design-system/src/stories/Input.stories';
import * as MenuStories from '../../design-system/src/stories/Menu.stories';
import * as MobileNavStories from '../../design-system/src/stories/MobileNav.stories';
import * as ModalStories from '../../design-system/src/stories/Modal.stories';
import * as NoteBlockStories from '../../design-system/src/stories/NoteBlock.stories';
import * as PopoverStories from '../../design-system/src/stories/Popover.stories';
import * as RadioGroupStories from '../../design-system/src/stories/RadioGroup.stories';
import * as ResourceStateStories from '../../design-system/src/stories/ResourceState.stories';
import * as SelectStories from '../../design-system/src/stories/Select.stories';
import * as SemanticTokensStories from '../../design-system/src/stories/SemanticTokens.stories';
import * as SkeletonStories from '../../design-system/src/stories/Skeleton.stories';
import * as StatusMarkStories from '../../design-system/src/stories/StatusMark.stories';
import * as SwitchStories from '../../design-system/src/stories/Switch.stories';
import * as SymbolPopoverStories from '../../design-system/src/stories/SymbolPopover.stories';
import * as ThemeLadderStories from '../../design-system/src/stories/ThemeLadder.stories';
import * as ToastStories from '../../design-system/src/stories/Toast.stories';
import * as ToolbarStories from '../../design-system/src/stories/Toolbar.stories';
import * as TooltipStories from '../../design-system/src/stories/Tooltip.stories';
import { fromStories, orderedPlates, type StoryModule } from './compendium.registry';

export interface Picture {
  /** What this one shows: "Destructive". */
  label: string;
  render: () => ReactNode;
  /** The width of the page it is laid out for, in pixels: `IndexShellPreview`'s. */
  width?: number;
  /** It opens over the page: the `data-slot` of the part to show, taken from the opened story. */
  opens?: string;
}

const words = (id: string) => {
  const spaced = id.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[-_]/g, ' ').toLowerCase();
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
};

const stories = (mod: StoryModule, names: readonly string[], look: Pick<Picture, 'width' | 'opens'> = {}): Picture[] =>
  fromStories(mod, names).map((state) => ({ label: words(state.id), render: state.render, ...look }));

/** A page on a laptop, and a column of one. */
const PAGE = 1024;
const COLUMN = 640;

/** Pictures by component, for the ones that are not simply the compendium's drawing. */
const CHOSEN: Readonly<Record<string, () => Picture[]>> = {
  // A control is read at its own size: its kinds, then its states one at a time.
  Button: () => stories(ButtonStories, ['Variants', 'Sizes', 'Danger', 'Pending', 'Disabled']),
  Checkbox: () => stories(CheckboxStories, ['Checked', 'Indeterminate', 'WithDescription', 'WithError', 'Disabled']),
  Input: () => stories(InputStories, ['DefaultInput', 'InputWithError', 'TextAreaStory']),
  RadioGroup: () => stories(RadioGroupStories, ['Default', 'WithDescriptions', 'WithError', 'Disabled']),
  Select: () => stories(SelectStories, ['Default', 'WithPlaceholder', 'WithError', 'Native']),
  Switch: () => stories(SwitchStories, ['On', 'Off', 'WithDescription', 'WithError', 'Disabled']),
  NoteBlock: () => stories(NoteBlockStories, ['Note', 'Tip', 'Warning', 'Important']),

  // The compendium's one is a sheet of them, or says little by itself.
  Card: () => stories(CardStories, ['Default', 'Panel']),
  IdChip: () => stories(IdChipStories, ['Linked', 'InTable']),
  ResourceState: () => stories(ResourceStateStories, ['Failed', 'Stale', 'Loading']),
  Skeleton: () => stories(SkeletonStories, ['LoadingCard', 'LoadingTable'], { width: 416 }),
  StatusMark: () => stories(StatusMarkStories, ['Default', 'AllVocabularies']),

  // What opens over a page is shown open.
  AlertDialog: () => stories(AlertDialogStories, ['Destructive'], { opens: 'alert-dialog' }),
  CommandPalette: () => stories(CommandPaletteStories, ['Default', 'Empty'], { opens: 'command-palette' }),
  ContextMenu: () => stories(ContextMenuStories, ['OnARow'], { opens: 'menu' }),
  Drawer: () => stories(DrawerStories, ['FromTheRight'], { opens: 'drawer' }),
  Menu: () => stories(MenuStories, ['Actions', 'Choice'], { opens: 'menu' }),
  MobileNav: () => stories(MobileNavStories, ['Open'], { opens: 'drawer' }),
  Modal: () => stories(ModalStories, ['Open', 'WithFooter'], { opens: 'modal' }),
  Popover: () => stories(PopoverStories, ['Open'], { opens: 'popover' }),
  SymbolPopover: () => stories(SymbolPopoverStories, ['InText'], { opens: 'popover' }),
  Toast: () => stories(ToastStories, ['AllIntents', 'WithAction'], { opens: 'toast-viewport' }),
  Tooltip: () => stories(TooltipStories, ['OnAnIconButton'], { opens: 'tooltip' }),

  // Documented as pages of their own, and not in the compendium.
  // Its own stories draw both themes whatever the reader's is, so this is the same row from Toolbar's.
  ControlRows: () => stories(ToolbarStories, ['Default']),
  DocsLayout: () => stories(DocsLayoutStories, ['Default'], { width: PAGE }),
  FigureCompositions: () => stories(FigureCompositionsStories, ['IncidentReport', 'EditorialPlan', 'ReleaseOverview']),
  FileChangeTree: () => stories(FileChangeTreeStories, ['Default'], { width: PAGE }),
  Icons: () => stories(IconsStories, ['Sizes', 'All']),
  Portal: () => stories(DocsPortalStories, ['FullPortal'], { width: PAGE }),
  SemanticTokens: () => stories(SemanticTokensStories, ['AppliedToComponents', 'Roles']),
  ThemeLadder: () => stories(ThemeLadderStories, ['AllLevels'], { width: PAGE }),
};

/** Whole pages, and what runs the width of one. */
const PAGES = new Set(['AlertList', 'AppShell', 'BlogPost', 'DependencyCircle', 'DependencyNeighbours', 'FeatureGrid', 'GeneratedBackground', 'Hero', 'IndexShell', 'NotFoundPage', 'PricingGrid', 'ServerErrorPage', 'SiteFooter', 'SiteHeader', 'StatusPage', 'TraceViewer']);

/** These have a row of the compendium to themselves and read larger, and as well, without it. */
const OWN_SIZE = new Set(['DataTable', 'Divider', 'DocPager', 'FilterBar', 'PageHeader', 'Pagination', 'SymbolCard', 'Tabs', 'TokenTable', 'ToolCall', 'VerdictBand']);

/** The compendium says what one of its drawings is by another name than the index. */
const NAMED: Readonly<Record<string, string>> = { TypeSpecimen: 'TypeRoles' };

/** The compendium gives a drawing a row to itself when it needs the width, and so it does here. */
const widthOf = (component: string, layout: string) => {
  if (PAGES.has(component)) return PAGE;
  return component === 'SwatchCompare' || (layout === 'stack' && !OWN_SIZE.has(component)) ? COLUMN : undefined;
};

/** Every component's, by its name without spaces, as the index has it. */
export function pictures(): Map<string, Picture[]> {
  const all = new Map<string, Picture[]>();
  for (const { component, states, layout } of orderedPlates()) {
    // Every background at once is most of a megabyte of paths; one says what it is.
    const shown = component === 'GeneratedBackground' ? states.slice(0, 1) : states;
    all.set(NAMED[component] ?? component, shown.map((state) => ({ label: words(state.id), render: state.render, width: widthOf(component, layout) })));
  }
  for (const [name, chosen] of Object.entries(CHOSEN)) all.set(name, chosen());
  return all;
}
