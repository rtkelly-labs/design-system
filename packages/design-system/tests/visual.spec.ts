import { expect, test } from '@playwright/test';
import { waitForStoryRendered } from './story-ready';
import { CONTROL_ROW_STORIES, PHONE_STORIES, measureControlRows } from './control-rows';

/**
 * The visual suite: the asserted stories, and the visual checks that need no golden image.
 *
 * **No baseline image is committed** (ADR 0009). The tables below are the stories this system
 * asserts — `test:a11y`, `test:edges`, `check:visual-coverage` and story selection all enrol from
 * them — and the screenshot cases render each one. The screenshots are taken only under
 * `DS_EVIDENCE=1`, which `pr-evidence.yml` sets when it renders a PR's merge base and then its head:
 * the merge base's renders are the "before", and every case the head renders differently is the
 * PR's visual change, posted as evidence. Nothing is gated on it and nothing is re-baselined.
 *
 * What runs in CI is what needs no image: the application-shape check and the control-row geometry
 * check at the bottom, which compare things rendered in the same run, and every case's non-image assertions — the narrow viewport's
 * on-screen bounds and compositor-layer check, focus and an open listbox, the sticky header's paint
 * order. A case with nothing to assert but its picture skips without `DS_EVIDENCE`.
 *
 * Linux only, because font rasterisation differs by OS.
 */

test.skip(process.platform !== 'linux', 'Visual tests run on Linux CI');

/** Rendering for PR evidence (`pr-evidence.yml`); without it no screenshot is taken. */
const EVIDENCE = process.env.DS_EVIDENCE === '1';
const EVIDENCE_ONLY = 'Screenshot cases render for PR evidence only (DS_EVIDENCE=1): no baselines are committed (ADR 0009)';

/**
 * A fixed delay used to be the only wait here, which is how every baseline in
 * this suite came to be a screenshot of Storybook's "No Preview" panel: the
 * page had painted, so the shot succeeded, but no story had rendered.
 */
async function waitForStoryReady(page: import('@playwright/test').Page, storyId: string) {
  await waitForStoryRendered(page, storyId);
  await page.waitForTimeout(300);
}

interface VisualCase {
  /** Storybook story id, as it appears in `index.json`. */
  id: string;
  /** The render's filename in PR evidence. Stable — renaming one shows the case as new. */
  snapshot: string;
  fullPage?: boolean;
  /**
   * A selector that must lie wholly inside the viewport before the capture —
   * for the floating elements, whose failure mode is rendering off-screen.
   * A screenshot of a clipped popup is still a screenshot, so the bounds are
   * asserted as numbers rather than left for a reviewer to notice.
   */
  onScreen?: string;
  /** Scroll the tab strip beneath the sticky banner, then assert its paint order. */
  scrollUnderHeader?: boolean;
}

/**
 * The suite is a table rather than a test per story so that adding a component
 * means adding a row. It covered five stories while being a required check,
 * which made "visual regression passed" mean very little.
 *
 * One representative story per component, not every story: each row is a
 * render a reviewer reads in PR evidence whenever it changes, and a story the
 * a11y and edge suites scan, so breadth across components is worth more than
 * depth within one.
 */
const CASES: readonly VisualCase[] = [
  { id: 'components-actions-forms-colorfield--nearest-role', snapshot: 'colorfield-nearest-role.png' },
  { id: 'components-actions-forms-colorfield--with-an-error', snapshot: 'colorfield-with-an-error.png' },
  { id: 'components-actions-forms-button--default', snapshot: 'button-default.png' },
  { id: 'components-content-card--default', snapshot: 'card-default.png' },
  // DESIGN.md §6: a quiet page with one strong card and one primary action.
  { id: 'components-content-card--emphasis-budget', snapshot: 'card-emphasis-budget.png' },
  { id: 'presentation-slidedeck--default-deck', snapshot: 'slidedeck-default.png' },
  { id: 'blog-loremipsumpost--foundational-blog-post', snapshot: 'blog-post-foundational.png', fullPage: true },

  { id: 'components-content-badge--emphasis', snapshot: 'badge-emphasis.png' },
  { id: 'foundations-swatch--group', snapshot: 'swatch-group.png' },
  { id: 'components-content-badge--intent', snapshot: 'badge-intent.png' },
  { id: 'components-content-tag--row', snapshot: 'tag-row.png' },
  { id: 'components-layout-divider--between-sections', snapshot: 'divider-between-sections.png' },
  // Generated backgrounds: one behind text, and a gallery of a family. Stills, so
  // the pictures are the same every time.
  { id: 'components-layout-generatedbackground--default', snapshot: 'generatedbackground-default.png' },
  { id: 'components-layout-generatedbackground--isometric', snapshot: 'generatedbackground-isometric.png', fullPage: true },
  { id: 'components-layout-pagetitle--with-subtitle', snapshot: 'pagetitle-with-subtitle.png' },
  { id: 'components-layout-pagestate--intents', snapshot: 'pagestate-intents.png' },
  { id: 'components-layout-pageheader--with-children', snapshot: 'pageheader-with-children.png' },
  { id: 'components-content-noteblock--all-types', snapshot: 'noteblock-all-types.png' },
  { id: 'components-content-tldr--default', snapshot: 'tldr-default.png' },
  { id: 'components-overlays-modal--with-footer', snapshot: 'modal-with-footer.png' },
  { id: 'components-overlays-alertdialog--destructive', snapshot: 'alertdialog-destructive.png' },
  { id: 'components-overlays-drawer--from-the-right', snapshot: 'drawer-from-the-right.png' },
  { id: 'components-feedback-toast--all-intents', snapshot: 'toast-all-intents.png' },
  // The application shell (issue 247), asked to open its sidebar and at a
  // width where it must not: the persistent column, no drawer. The same story
  // is in `MOBILE_CASES` below with the drawer open, so the pair asserts the
  // desktop and off-canvas layouts as one component.
  // The shell with no permanent chrome (DESIGN.md §10): a page with nothing to keep
  // on screen, one with a bar for what it does, one that fills the window, and
  // the index itself.
  { id: 'components-layout-appshell--default', snapshot: 'appshell-default.png' },
  { id: 'components-layout-appshell--with-context', snapshot: 'appshell-with-context.png' },
  { id: 'components-layout-appshell--panes', snapshot: 'appshell-panes.png' },
  { id: 'components-layout-appshell--index-open', snapshot: 'appshell-index-open.png' },
  { id: 'components-layout-appshell--index-with-everything', snapshot: 'appshell-index-with-everything.png' },
  // Longer than its window, so the line that says there is more is showing.
  { id: 'components-layout-appshell--more-below', snapshot: 'appshell-more-below.png' },
  { id: 'components-layout-appshell--launcher', snapshot: 'appshell-launcher.png' },
  { id: 'components-layout-appshell--launcher-current', snapshot: 'appshell-launcher-current.png' },
  { id: 'components-layout-appshell--launcher-long-text', snapshot: 'appshell-launcher-long-text.png' },
  { id: 'components-layout-appshell--dock', snapshot: 'appshell-dock.png' },
  { id: 'components-layout-appshell--dock-raised', snapshot: 'appshell-dock-raised.png' },
  { id: 'components-layout-appshell--sections', snapshot: 'appshell-sections.png' },
  { id: 'components-layout-appshell--stepped-in', snapshot: 'appshell-stepped-in.png' },
  { id: 'components-layout-appshell--footer-with-options', snapshot: 'appshell-footer-with-options.png' },
  { id: 'components-layout-appshell--footer-in-the-corner', snapshot: 'appshell-footer-in-the-corner.png' },
  // The floating set (#166), each open on load: a tooltip, popover or menu
  // asserted closed asserts nothing — the trap #132 names for press states.
  { id: 'components-overlays-tooltip--on-an-icon-button', snapshot: 'tooltip-on-an-icon-button.png' },
  { id: 'components-overlays-popover--open', snapshot: 'popover-open.png' },
  { id: 'components-overlays-a11ymenu--open', snapshot: 'a11ymenu-open.png' },
  { id: 'components-actions-forms-displaysettings--changed', snapshot: 'displaysettings-changed.png' },
  { id: 'components-overlays-displaypanel--open', snapshot: 'displaypanel-open.png' },
  { id: 'components-overlays-menu--actions', snapshot: 'menu-actions.png' },
  { id: 'components-overlays-contextmenu--on-a-row', snapshot: 'contextmenu-on-a-row.png' },
  { id: 'components-overlays-contextmenu--nested-areas', snapshot: 'contextmenu-nested-areas.png' },
  // `fullPage`: the report frame is a page, and the part most likely to drift
  // — the header strip against the body rhythm — is only visible whole.
  { id: 'components-reports-reportdocument--name-as-title', snapshot: 'reportdocument-name-as-title.png' },
  {
    id: 'components-reports-reportdocument--quality-gate',
    snapshot: 'reportdocument-quality-gate.png',
    fullPage: true,
  },
  { id: 'components-navigation-pagination--middle-page', snapshot: 'pagination-middle-page.png' },
  { id: 'components-navigation-tablepagination--default', snapshot: 'tablepagination-default.png' },
  { id: 'components-navigation-tablepagination--how-many', snapshot: 'tablepagination-how-many.png' },
  // The ellipsis form, which `MiddlePage`'s five pages never reach: first,
  // last, a window around current and both gaps, at the fixed seven slots.
  // In navigation mode deliberately — `MiddlePage` is callback mode, so the
  // two rows put both of Pagination's element trees in front of axe as well.
  { id: 'components-navigation-pagination--as-links-many-pages', snapshot: 'pagination-as-links-many-pages.png' },
  // The general tab set, not the code one: `docs-content-codetabs--merged` below asserts
  // the same tablist wearing `CodeTabs`, and the pair is what shows the
  // extraction rendering identically in both places.
  { id: 'components-navigation-tabs--default', snapshot: 'tabs-default.png' },
  // The editor drawing: closable tabs whose close button sits beside the tab, hidden from
  // assistive technology at tabIndex -1, which is what axe has to see pass.
  { id: 'components-navigation-tabs--editor', snapshot: 'tabs-editor.png' },
  // The site chrome (issue 246), on the four sites the issue says the same
  // four components must build unmodified: each is a whole page — header,
  // main, footer — so a prop that one site needed and another broke shows up
  // here. The desktop row; the narrow-viewport half is in MOBILE_CASES.
  { id: 'components-navigation-siteheader--portfolio', snapshot: 'siteheader-portfolio.png' },
  { id: 'components-navigation-siteheader--blog', snapshot: 'siteheader-blog.png' },
  { id: 'components-navigation-siteheader--marketing', snapshot: 'siteheader-marketing.png' },
  { id: 'components-navigation-siteheader--project-site', snapshot: 'siteheader-project-site.png' },
  { id: 'components-navigation-siteheader--sticky-tabs', snapshot: 'siteheader-sticky-tabs.png', scrollUnderHeader: true },
  // A group open on load: the `Menu` its links open in, anchored to the nav.
  { id: 'components-navigation-sitenav--with-children', snapshot: 'sitenav-with-children.png' },
  { id: 'components-navigation-sitefooter--columns', snapshot: 'sitefooter-columns.png' },
  // The marketing sections (issue 248), one row per section, each a layout
  // holding only the fixture copy its story passes it.
  { id: 'components-marketing-hero--default', snapshot: 'hero-default.png' },
  { id: 'components-marketing-featuregrid--default', snapshot: 'featuregrid-default.png', fullPage: true },
  { id: 'components-marketing-pricinggrid--default', snapshot: 'pricinggrid-default.png', fullPage: true },
  { id: 'components-marketing-ctasection--default', snapshot: 'ctasection-default.png' },
  { id: 'components-layout-sectioncontainer--default', snapshot: 'sectioncontainer-default.png' },

  { id: 'docs-layout-breadcrumbs--default', snapshot: 'breadcrumbs-default.png' },
  { id: 'docs-content-codeblock--with-title-and-language', snapshot: 'codeblock-with-title-and-language.png' },
  { id: 'docs-content-codeblock--from-shiki', snapshot: 'codeblock-from-shiki.png' },
  { id: 'docs-content-codeblock--one-long-line', snapshot: 'codeblock-one-long-line.png' },
  { id: 'docs-content-codeblock--long-path-and-line', snapshot: 'codeblock-long-path-and-line.png' },
  { id: 'docs-content-codetabs--merged', snapshot: 'codetabs-merged.png' },
  { id: 'docs-content-prose--default', snapshot: 'prose-default.png', fullPage: true },
  { id: 'docs-content-prose--whole-article', snapshot: 'prose-whole-article.png', fullPage: true },
  { id: 'docs-content-prose--dense-page', snapshot: 'prose-dense-page.png', fullPage: true },
  { id: 'docs-content-anchorheading--levels', snapshot: 'anchorheading-levels.png' },
  { id: 'docs-layout-tableofcontents--default', snapshot: 'tableofcontents-default.png' },
  { id: 'docs-layout-docpager--both', snapshot: 'docpager-both.png' },
  { id: 'docs-layout-docpager--long-titles', snapshot: 'docpager-long-titles.png' },
  { id: 'docs-layout-docsheader--with-search', snapshot: 'docsheader-with-search.png' },
  { id: 'docs-layout-docssidebar--default', snapshot: 'docssidebar-default.png' },
  { id: 'docs-layout-docssidebar--dense', snapshot: 'docssidebar-dense.png' },
  { id: 'docs-layout-docssidebar--long-names', snapshot: 'docssidebar-long-names.png' },

  { id: 'blog-blogpost--full-metadata', snapshot: 'blogpost-full-metadata.png', fullPage: true },
  // The author card as data and as a slot (issue 250): a guest's derived
  // initials, link and bio; an `Avatar` in the initials' place; and the
  // `authorCard` slot replacing the card. The default card is the row above.
  { id: 'blog-blogpost--long-everything', snapshot: 'blogpost-long-everything.png', fullPage: true },
  { id: 'blog-blogpost--guest-author', snapshot: 'blogpost-guest-author.png', fullPage: true },
  { id: 'blog-blogpost--with-avatar', snapshot: 'blogpost-with-avatar.png', fullPage: true },
  { id: 'blog-blogpost--custom-author-card', snapshot: 'blogpost-custom-author-card.png', fullPage: true },
  { id: 'presentation-slide--with-subtitle', snapshot: 'slide-with-subtitle.png' },
  { id: 'showcase-experimentsview--default', snapshot: 'experimentsview-default.png', fullPage: true },

  // Terminal telemetry and editorial foundations
  { id: 'foundations-gauge--default', snapshot: 'gauge-default.png' },
  { id: 'foundations-telemetrygauge--default', snapshot: 'telemetrygauge-default.png' },
  { id: 'foundations-tickertape--default', snapshot: 'tickertape-default.png' },
  { id: 'blog-metadatagrid--default', snapshot: 'metadatagrid-default.png' },
  { id: 'blog-trackcard--default', snapshot: 'trackcard-default.png' },
  { id: 'blog-colophoncard--default', snapshot: 'colophoncard-default.png' },

  // The remaining components, so that every component in the index has a
  // representative here and `check:visual-coverage` can demand that as the rule
  // rather than budgeting the gap.
  { id: 'components-content-avatar--default', snapshot: 'avatar-default.png' },
  { id: 'components-actions-forms-input--default-input', snapshot: 'input-default.png' },
  // The booleans, one row each and both on their `AllStates` story: box,
  // mark, track, thumb travel, disabled treatment and error border in a
  // single reviewed PNG rather than eight almost-identical ones.
  { id: 'components-actions-forms-checkbox--all-states', snapshot: 'checkbox-all-states.png' },
  { id: 'components-actions-forms-a11ysettings--changed', snapshot: 'a11ysettings-changed.png' },
  { id: 'components-actions-forms-a11ysettings--large-targets', snapshot: 'a11ysettings-large-targets.png' },
  { id: 'components-actions-forms-segmentedcontrol--default', snapshot: 'segmentedcontrol-default.png' },
  { id: 'components-actions-forms-filedrop--with-staged-files', snapshot: 'filedrop-with-staged-files.png' },
  { id: 'components-actions-forms-filedrop--with-an-error', snapshot: 'filedrop-with-an-error.png' },
  { id: 'components-actions-forms-switch--all-states', snapshot: 'switch-all-states.png' },
  // The groups (#239), on their `AllStates` stories for the same reason: the
  // legend, the group message, the invalid border and group- and option-level
  // disabled in one reviewed PNG each. `Fieldset`'s row is a checkbox set and
  // an input pair, so the frame is asserted around something other than radios.
  { id: 'components-actions-forms-radiogroup--all-states', snapshot: 'radiogroup-all-states.png' },
  // `Select` at rest (#164): chosen, placeholder, invalid, disabled, native
  // and a second accent. The open list is an interaction row below, since a
  // list that is open on mount would steal focus on the docs page.
  { id: 'components-actions-forms-select--all-states', snapshot: 'select-all-states.png' },
  // The controls of the readiness audit. The date picker and the palette are
  // open on load; the combobox's list is an interaction row, as `Select`'s is.
  { id: 'components-actions-forms-slider--default', snapshot: 'slider-default.png' },
  { id: 'components-actions-forms-slider--with-error', snapshot: 'slider-with-error.png' },
  { id: 'components-actions-forms-slider--range', snapshot: 'slider-range.png' },
  { id: 'components-actions-forms-slider--all-states', snapshot: 'slider-all-states.png' },
  { id: 'components-content-accordion--default', snapshot: 'accordion-default.png' },
  { id: 'components-content-accordion--multiple', snapshot: 'accordion-multiple.png' },
  { id: 'components-content-accordion--disabled-item', snapshot: 'accordion-disabled-item.png' },
  { id: 'components-actions-forms-combobox--default', snapshot: 'combobox-default.png' },
  { id: 'components-actions-forms-combobox--chosen', snapshot: 'combobox-chosen.png' },
  { id: 'components-actions-forms-combobox--grouped', snapshot: 'combobox-grouped.png' },
  { id: 'components-actions-forms-combobox--several', snapshot: 'combobox-several.png' },
  { id: 'components-actions-forms-combobox--fetched-as-you-type', snapshot: 'combobox-fetched.png' },
  { id: 'components-actions-forms-combobox--with-error', snapshot: 'combobox-with-error.png' },
  { id: 'components-actions-forms-combobox--all-states', snapshot: 'combobox-all-states.png' },
  { id: 'components-actions-forms-datepicker--default', snapshot: 'datepicker-default.png' },
  { id: 'components-actions-forms-datepicker--limited', snapshot: 'datepicker-limited.png' },
  { id: 'components-actions-forms-datepicker--with-error', snapshot: 'datepicker-with-error.png' },
  { id: 'components-actions-forms-datepicker--open', snapshot: 'datepicker-open.png' },
  { id: 'components-actions-forms-datepicker--with-a-time', snapshot: 'datepicker-with-a-time.png' },
  { id: 'components-actions-forms-datepicker--with-a-time-open', snapshot: 'datepicker-with-a-time-open.png' },
  { id: 'components-actions-forms-daterangepicker--default', snapshot: 'daterangepicker-default.png' },
  { id: 'components-actions-forms-daterangepicker--with-error', snapshot: 'daterangepicker-with-error.png' },
  { id: 'components-actions-forms-daterangepicker--disabled', snapshot: 'daterangepicker-disabled.png' },
  { id: 'components-actions-forms-daterangepicker--open', snapshot: 'daterangepicker-open.png' },
  { id: 'components-data-treeview--default', snapshot: 'treeview-default.png' },
  { id: 'components-data-treeview--closed', snapshot: 'treeview-closed.png' },
  { id: 'components-data-treeview--with-details', snapshot: 'treeview-with-details.png' },
  { id: 'components-data-treeview--checkable', snapshot: 'treeview-checkable.png' },
  { id: 'components-data-treeview--fetched-on-opening', snapshot: 'treeview-fetched.png' },
  { id: 'components-data-treeview--loading-and-failed', snapshot: 'treeview-loading-and-failed.png' },
  { id: 'components-overlays-commandpalette--default', snapshot: 'commandpalette-default.png' },
  { id: 'components-overlays-commandpalette--loading', snapshot: 'commandpalette-loading.png' },
  { id: 'components-overlays-commandpalette--empty', snapshot: 'commandpalette-empty.png' },
  { id: 'components-overlays-commandpalette--from-a-button', snapshot: 'commandpalette-from-a-button.png' },
  { id: 'components-actions-forms-fieldset--all-states', snapshot: 'fieldset-all-states.png' },
  { id: 'components-actions-forms-wizard--part-of-the-way', snapshot: 'wizard-part-of-the-way.png' },
  { id: 'components-actions-forms-wizard--with-little-room', snapshot: 'wizard-with-little-room.png' },
  // The form layer's proof (issue 50): one account-settings form holding every
  // control, a disabled one, required ones, helper text and field errors, in
  // the state after a failed save — so `ErrorSummary` is asserted with focus
  // on it and five links, and the a11y suite axes the error state, which is
  // the one that fails. `fullPage`: the form runs past the fold.
  {
    id: 'components-actions-forms-errorsummary--account-settings',
    snapshot: 'errorsummary-account-settings.png',
    fullPage: true,
  },
  // The disabled treatment #252 gave `Button`: an enabled and two disabled
  // buttons side by side, so the sunken ground and the missing shadow are
  // asserted against the resting button they replace.
  { id: 'components-actions-forms-button--disabled', snapshot: 'button-disabled.png' },
  // `pending`, between enabled and disabled: the held press, the spinner over
  // the label's box, and the width it keeps — asserted against both.
  { id: 'components-actions-forms-button--pending', snapshot: 'button-pending.png' },
  // `InlineAction` in the table cells it was made for: the button form, a
  // disabled one, and the `href` form side by side.
  { id: 'components-actions-forms-inlineaction--in-table', snapshot: 'inlineaction-in-table.png' },
  // `Link` in three sizes of text, the arrow on one that leaves, and beside the action it must match.
  { id: 'components-actions-forms-link--in-sentence', snapshot: 'link-in-sentence.png' },
  { id: 'components-actions-forms-link--external', snapshot: 'link-external.png' },
  { id: 'components-actions-forms-link--beside-an-action', snapshot: 'link-beside-an-action.png' },
  // The weight ladder: quiet, secondary, primary, inverse in one row.
  // Baseline to be generated with `/update-snapshots` on the PR.
  { id: 'components-actions-forms-button--variants', snapshot: 'button-variants.png' },
  // A quiet cancel beside a danger confirm — what a ButtonGroup asks for.
  // Baseline to be generated with `/update-snapshots` on the PR.
  { id: 'components-actions-forms-button-group--danger-beside-quiet', snapshot: 'buttongroup-danger-beside-quiet.png' },
  // The account flows (#252), every state a reader meets on the way through:
  // each flow at rest and after a failed submit, the reset flow's middle step,
  // and the settings page in `AppShell`. The a11y suite reads these ids, so
  // this list is also what puts the error states in front of axe.
  { id: 'saas-account-flows--sign-in', snapshot: 'account-flows-sign-in.png' },
  { id: 'saas-account-flows--sign-in-rejected', snapshot: 'account-flows-sign-in-rejected.png' },
  { id: 'saas-account-flows--create-account', snapshot: 'account-flows-create-account.png', fullPage: true },
  {
    id: 'saas-account-flows--create-account-failed',
    snapshot: 'account-flows-create-account-failed.png',
    fullPage: true,
  },
  { id: 'saas-account-flows--reset-password', snapshot: 'account-flows-reset-password.png' },
  { id: 'saas-account-flows--reset-password-sent', snapshot: 'account-flows-reset-password-sent.png' },
  {
    id: 'saas-account-flows--reset-password-mismatch',
    snapshot: 'account-flows-reset-password-mismatch.png',
  },
  { id: 'saas-account-flows--account-settings', snapshot: 'account-flows-account-settings.png', fullPage: true },
  {
    id: 'saas-account-flows--account-settings-failed',
    snapshot: 'account-flows-account-settings-failed.png',
    fullPage: true,
  },
  { id: 'components-data-sparkline--against-a-baseline', snapshot: 'sparkline-against-a-baseline.png' },
  { id: 'components-data-sparkline--beside-its-delta', snapshot: 'sparkline-beside-its-delta.png' },
  { id: 'components-data-sparkline--baseline-edge-cases', snapshot: 'sparkline-baseline-edge-cases.png' },
  { id: 'components-data-statcard--system-health', snapshot: 'statcard-system-health.png' },
  { id: 'components-data-datatable--virtualized', snapshot: 'datatable-virtualized.png' },
  // The semantics at rest (#245): a caption, a row-header column in the body
  // cell's geometry, and a sorted column's icon. Also the a11y suite's sorted,
  // non-virtualized case, since that suite reads its story list from here.
  { id: 'components-data-datatable--sorted-with-caption', snapshot: 'datatable-sorted-with-caption.png' },
  // The pager under a paginated body (issue 276): the table and `Pagination` together.
  { id: 'components-data-datatable--paginated', snapshot: 'datatable-paginated.png' },
  // Row selection: a selected row, a refused (disabled) row, and the header box mixed.
  { id: 'components-data-datatable--selectable', snapshot: 'datatable-selectable.png' },
  { id: 'foundations-semantic-tokens--roles', snapshot: 'semantic-tokens-roles.png', fullPage: true },
  { id: 'docs-layout-docslayout--default', snapshot: 'docslayout-default.png', fullPage: true },
  { id: 'docs-layout-portal--full-portal', snapshot: 'portal-full.png', fullPage: true },

  // The one case where a single screenshot is worth more than the others put
  // together: every rung side by side. The gated suite otherwise asserts one
  // level, so a token change that reads well on `slate` and is unusable on
  // `sketch` passes everything. This is AGENTS.md rule 7's worked example and the
  // gap its own § *Screenshot Walkthrough* calls out.
  { id: 'foundations-theme-ladder--all-levels', snapshot: 'theme-ladder-all-levels.png', fullPage: true },

  // Controls composed on one line, every step of the control scale on both
  // Levels (docs/adr/0011-one-control-height-scale.md). The `Control rows`
  // check below measures them; the pictures are what a reviewer reads.
  { id: 'foundations-control-rows--scale', snapshot: 'control-rows-scale.png', fullPage: true },
  { id: 'foundations-control-rows--composites', snapshot: 'control-rows-composites.png', fullPage: true },
  { id: 'foundations-control-rows--pagination-row', snapshot: 'control-rows-pagination.png' },
  { id: 'foundations-control-rows--sample-rows', snapshot: 'control-rows-sample-rows.png', fullPage: true },
  { id: 'foundations-control-rows--composition', snapshot: 'control-rows-composition.png', fullPage: true },
  { id: 'foundations-control-rows--in-context', snapshot: 'control-rows-in-context.png', fullPage: true },

  // The composition layer (ADR 0012): a row, a column and a toolbar that own
  // the control step, the gap and the line. Layout only, so one Level each.
  { id: 'foundations-inline--default', snapshot: 'inline-default.png' },
  { id: 'foundations-stack--default', snapshot: 'stack-default.png' },
  { id: 'foundations-toolbar--default', snapshot: 'toolbar-default.png' },
  { id: 'foundations-fieldaction--default', snapshot: 'field-action-default.png' },

  // The type roles (ADR 0017): one panel in each set, from the same markup.
  { id: 'foundations-type-roles--in-use', snapshot: 'type-roles-in-use.png' },

  // The two page-level shells, on both levels now that there are two rather
  // than four. `DimMode` is gone: with `dim` collapsed into `midnight` it
  // rendered exactly what `DarkMode` renders, so asserting both was asserting
  // the same pixels twice under two names.
  // Two admin applications on one `AppShell` (issue 249), in place of
  // `AdminDashboardLayout`'s pinned-Level pair: the finance console it
  // shipped, now a story fixture, and an unrelated CMS. Neither pins a Level,
  // so the a11y suite axes both on both, at both widths.
  { id: 'saas-admindashboard--finance-console', snapshot: 'admin-finance-console.png', fullPage: true },
  // The developer-tooling pages: a comparison tool's report and a pull request under review.
  { id: 'saas-reviewreport--default', snapshot: 'review-report-default.png', fullPage: true },
  { id: 'saas-reviewreport--sketch-theme', snapshot: 'review-report-sketch.png', fullPage: true },
  { id: 'saas-pullrequest--default', snapshot: 'pull-request-default.png', fullPage: true },
  { id: 'saas-pullrequest--sketch-theme', snapshot: 'pull-request-sketch.png', fullPage: true },
  // The parts for inspecting code, on one selection.
  { id: 'saas-code-inspector--circular-use', snapshot: 'code-inspector-circular-use.png', fullPage: true },
  { id: 'saas-code-inspector--circle', snapshot: 'code-inspector-circle.png', fullPage: true },
  { id: 'saas-code-inspector--hotspots', snapshot: 'code-inspector-hotspots.png', fullPage: true },
  { id: 'saas-admindashboard--content-studio', snapshot: 'admin-content-studio.png', fullPage: true },
  // The first application shape (docs/adr/0008-application-shapes.md): a record-list page with its
  // content, and the same page as its shape. The shape's render changes only when the page's
  // structure, spacing or tokens do — never its copy — and the suite below proves that.
  { id: 'saas-recordlist--content', snapshot: 'recordlist-content.png', fullPage: true },
  { id: 'saas-recordlist--shape', snapshot: 'recordlist-shape.png', fullPage: true },
  { id: 'saas-landingpage--dark-mode', snapshot: 'saas-landing-midnight.png', fullPage: true },
  { id: 'saas-landingpage--sketch-mode', snapshot: 'saas-landing-sketch.png', fullPage: true },
  // Two more landing pages from the same sections as `SaasLandingPage` (issue
  // 248): a different order and a different set, one with pricing and one
  // without. Neither pins a Level, so the a11y suite axes both on both.
  { id: 'saas-landingpage--product-launch', snapshot: 'saas-landing-product-launch.png', fullPage: true },
  { id: 'saas-landingpage--project-site', snapshot: 'saas-landing-project-site.png', fullPage: true },

  // Chart Primitives
  { id: 'components-data-barchart--vertical', snapshot: 'barchart-vertical.png' },
  { id: 'components-data-barchart--responsive', snapshot: 'barchart-responsive.png' },
  { id: 'components-data-barchart--negative-values', snapshot: 'barchart-negative.png' },
  { id: 'components-data-barchart--negative-values-horizontal', snapshot: 'barchart-negative-horizontal.png' },
  { id: 'components-data-barchart--part-way', snapshot: 'barchart-part-way.png' },
  { id: 'components-data-barchart--side-by-side', snapshot: 'barchart-side-by-side.png' },
  { id: 'components-data-barchart--stacked', snapshot: 'barchart-stacked.png' },
  { id: 'components-data-barchart--different-things', snapshot: 'barchart-different-things.png' },
  { id: 'components-data-barchart--good-or-bad', snapshot: 'barchart-good-or-bad.png' },
  { id: 'components-data-barchart--one-that-matters', snapshot: 'barchart-one-that-matters.png' },
  { id: 'components-data-barchart--six-parts', snapshot: 'barchart-six-parts.png' },
  { id: 'components-data-barchart--with-a-target', snapshot: 'barchart-with-a-target.png' },
  { id: 'components-data-sparkline--primary-trend', snapshot: 'sparkline-primary-trend.png' },
  { id: 'components-data-bulletchart--primary-benchmark', snapshot: 'bulletchart-primary-benchmark.png' },
  { id: 'components-data-charttooltip--primary', snapshot: 'charttooltip-primary.png' },
  { id: 'components-data-tracewaterfall--checkout', snapshot: 'tracewaterfall-checkout.png' },
  { id: 'components-data-traceviewer--checkout', snapshot: 'traceviewer-checkout.png' },
  { id: 'components-data-traceviewer--agent-run', snapshot: 'traceviewer-agent-run.png' },
  { id: 'components-data-toolcall--group', snapshot: 'toolcall-group.png' },
  { id: 'components-feedback-workingline--states', snapshot: 'workingline-states.png' },
  { id: 'components-data-runtree--waiting', snapshot: 'runtree-waiting.png' },
  { id: 'components-data-pipeline--default', snapshot: 'pipeline-default.png' },
  { id: 'components-data-pipeline--fork', snapshot: 'pipeline-fork.png' },
  { id: 'components-data-pipeline--narrow', snapshot: 'pipeline-narrow.png' },
  { id: 'components-data-pipeline--compact', snapshot: 'pipeline-compact.png' },
  { id: 'components-data-pipeline--detail', snapshot: 'pipeline-detail.png' },
  { id: 'components-data-pipeline--detail-horizontal', snapshot: 'pipeline-detail-horizontal.png' },
  { id: 'components-data-pipeline--nested', snapshot: 'pipeline-nested.png' },
  { id: 'components-data-pipeline--skipped', snapshot: 'pipeline-skipped.png' },
  { id: 'components-data-pipeline--horizontal', snapshot: 'pipeline-horizontal.png' },
  { id: 'components-data-pipeline--horizontal-compact', snapshot: 'pipeline-horizontal-compact.png' },
  { id: 'components-data-timerangepicker--last-hour', snapshot: 'timerangepicker-last-hour.png' },
  { id: 'components-feedback-severitybadge--log-levels', snapshot: 'severitybadge-log-levels.png' },
  { id: 'components-feedback-severitybadge--severity-with-state', snapshot: 'severitybadge-severity-with-state.png' },
  { id: 'components-data-timeserieschart--latency', snapshot: 'timeserieschart-latency.png' },
  { id: 'components-data-timeserieschart--usual-range', snapshot: 'timeserieschart-usual-range.png' },
  { id: 'components-data-latencyhistogram--checkout', snapshot: 'latencyhistogram-checkout.png' },
  { id: 'components-data-latencyheatmap--bimodal', snapshot: 'latencyheatmap-bimodal.png' },
  { id: 'components-data-logviewer--tail', snapshot: 'logviewer-tail.png' },
  { id: 'components-data-filterbar--default', snapshot: 'filterbar-default.png' },
  // A pressed chip. The a11y suite reads these ids, and its text was too faint before it had one.
  { id: 'components-data-filterbar--editing-a-chip', snapshot: 'filterbar-editing-a-chip.png' },
  { id: 'components-data-servicemap--checkout', snapshot: 'servicemap-checkout.png' },
  { id: 'components-data-dependencycircle--files', snapshot: 'dependencycircle-files.png' },
  { id: 'components-data-dependencycircle--selected', snapshot: 'dependencycircle-selected.png' },
  { id: 'components-code-codeview--finding', snapshot: 'codeview-finding.png' },
  { id: 'components-code-codeview--excerpts', snapshot: 'codeview-excerpts.png' },
  { id: 'components-code-codeview--range', snapshot: 'codeview-range.png' },
  { id: 'components-code-referencelist--uses', snapshot: 'referencelist-uses.png' },
  { id: 'components-code-referencelist--folded', snapshot: 'referencelist-folded.png' },
  { id: 'components-code-dependencylink--each-other', snapshot: 'dependencylink-each-other.png' },
  { id: 'components-code-dependencylink--not-confirmed', snapshot: 'dependencylink-not-confirmed.png' },
  { id: 'components-code-symbolcard--class', snapshot: 'symbolcard-class.png' },
  { id: 'components-code-symbolcard--long-signature', snapshot: 'symbolcard-long-signature.png' },
  { id: 'components-code-symbolpopover--in-code', snapshot: 'symbolpopover-in-code.png' },
  { id: 'components-code-dependencyneighbours--file', snapshot: 'dependencyneighbours-file.png' },
  { id: 'components-code-dependencyneighbours--systems', snapshot: 'dependencyneighbours-systems.png' },
  { id: 'components-code-dependencyneighbours--one-side', snapshot: 'dependencyneighbours-one-side.png' },
  { id: 'components-code-filestrips--uses', snapshot: 'filestrips-uses.png' },
  { id: 'components-code-filestrips--findings', snapshot: 'filestrips-findings.png' },
  { id: 'components-code-dependencylayers--broken', snapshot: 'dependencylayers-broken.png' },
  { id: 'components-code-dependencylayers--next-layer-only', snapshot: 'dependencylayers-next-layer-only.png' },
  { id: 'components-data-boxplot--default', snapshot: 'boxplot-default.png' },
  { id: 'components-data-boxplot--few-numbers', snapshot: 'boxplot-few-numbers.png' },
  { id: 'components-data-boxplot--one-far-out', snapshot: 'boxplot-one-far-out.png' },
  { id: 'components-data-heatgrid--default', snapshot: 'heatgrid-default.png' },
  { id: 'components-data-heatgrid--hours-of-the-week', snapshot: 'heatgrid-hours-of-the-week.png' },
  { id: 'components-data-heatgrid--long-names', snapshot: 'heatgrid-long-names.png' },
  { id: 'components-data-heatgrid--with-missing-cells', snapshot: 'heatgrid-with-missing-cells.png' },
  { id: 'components-data-rankchart--default', snapshot: 'rankchart-default.png' },
  { id: 'components-data-rankchart--with-emphasis', snapshot: 'rankchart-with-emphasis.png' },
  { id: 'components-data-rankchart--coming-and-going', snapshot: 'rankchart-coming-and-going.png' },
  { id: 'components-data-boxplot--violins', snapshot: 'boxplot-violins.png' },
  { id: 'components-data-boxplot--ridges', snapshot: 'boxplot-ridges.png' },
  { id: 'components-data-boxplot--each-number', snapshot: 'boxplot-each-number.png' },
  { id: 'components-data-dumbbellchart--default', snapshot: 'dumbbellchart-default.png' },
  { id: 'components-data-dumbbellchart--one-missing', snapshot: 'dumbbellchart-one-missing.png' },
  { id: 'components-data-dumbbellchart--with-little-room', snapshot: 'dumbbellchart-with-little-room.png' },
  { id: 'components-data-waterfallchart--default', snapshot: 'waterfallchart-default.png' },
  { id: 'components-data-waterfallchart--under-zero', snapshot: 'waterfallchart-under-zero.png' },
  { id: 'components-data-waterfallchart--with-little-room', snapshot: 'waterfallchart-with-little-room.png' },
  { id: 'components-data-funnelchart--default', snapshot: 'funnelchart-default.png' },
  { id: 'components-data-funnelchart--with-little-room', snapshot: 'funnelchart-with-little-room.png' },
  { id: 'components-data-sankeychart--default', snapshot: 'sankeychart-default.png' },
  { id: 'components-data-sankeychart--following', snapshot: 'sankeychart-following.png' },
  { id: 'components-data-sankeychart--with-little-room', snapshot: 'sankeychart-with-little-room.png' },
  { id: 'components-data-treemap--default', snapshot: 'treemap-default.png' },
  { id: 'components-data-treemap--many-small', snapshot: 'treemap-many-small.png' },
  { id: 'components-data-treemap--with-little-room', snapshot: 'treemap-with-little-room.png' },
  { id: 'components-data-slopechart--default', snapshot: 'slopechart-default.png' },
  { id: 'components-data-slopechart--close-together', snapshot: 'slopechart-close-together.png' },
  { id: 'components-data-slopechart--with-little-room', snapshot: 'slopechart-with-little-room.png' },
  { id: 'components-data-calendargrid--default', snapshot: 'calendargrid-default.png' },
  { id: 'components-data-calendargrid--a-year', snapshot: 'calendargrid-a-year.png' },
  { id: 'components-data-calendargrid--with-little-room', snapshot: 'calendargrid-with-little-room.png' },
  { id: 'components-data-heatgrid--both-ways-from-zero', snapshot: 'heatgrid-both-ways-from-zero.png' },
  { id: 'components-data-scatterchart--sizes', snapshot: 'scatterchart-sizes.png' },
  { id: 'components-data-scatterchart--hotspots', snapshot: 'scatterchart-hotspots.png' },
  { id: 'components-data-scatterchart--requests', snapshot: 'scatterchart-requests.png' },
  { id: 'components-data-scatterchart--many-points', snapshot: 'scatterchart-many-points.png' },
  { id: 'components-data-scatterchart--trend', snapshot: 'scatterchart-trend.png' },
  { id: 'components-layout-splitpane--horizontal', snapshot: 'splitpane-horizontal.png' },
  { id: 'components-layout-splitpane--vertical', snapshot: 'splitpane-vertical.png' },
  { id: 'components-layout-splitpane--stacked', snapshot: 'splitpane-stacked.png' },
  // `ItemList` with columns, in a pane that has no room for them, and with no groups.
  { id: 'components-data-itemlist--grouped', snapshot: 'itemlist-grouped.png' },
  { id: 'components-data-itemlist--in-a-narrow-pane', snapshot: 'itemlist-in-a-narrow-pane.png' },
  { id: 'components-data-itemlist--under-a-heading', snapshot: 'itemlist-under-a-heading.png' },
  { id: 'components-data-alertlist--mixed', snapshot: 'alertlist-mixed.png' },
  { id: 'components-data-alertlist--long-name-with-actions', snapshot: 'alertlist-long-name-with-actions.png' },
  { id: 'components-data-alertlist--filtered', snapshot: 'alertlist-filtered.png' },
  { id: 'components-data-incidenttimeline--resolved', snapshot: 'incidenttimeline-resolved.png' },
  { id: 'components-feedback-freshnessindicator--fresh', snapshot: 'freshnessindicator-fresh.png' },
  { id: 'components-data-idchip--in-table', snapshot: 'idchip-in-table.png' },
  { id: 'saas-observabilityconsole--checkout-incident', snapshot: 'observabilityconsole-checkout-incident.png', fullPage: true },
  { id: 'components-icons-icons--all', snapshot: 'icons-all.png' },
  { id: 'components-icons-socialicon--brand-marks', snapshot: 'socialicon-brand-marks.png' },

  // System feedback. Each row is the state that rots unseen — a loading card
  // nobody looks at until the network is slow, an empty table nobody looks at
  // until the filter matches nothing.
  //
  // The two animated ones are captured at rest by construction:
  // `animations: 'disabled'` resets an infinite animation to its first frame,
  // so `Spinner`'s mark and the indeterminate sweep are the same pixels every
  // run. The representative chosen for each is therefore the one with the most
  // structure rather than the one that moves least.
  { id: 'components-feedback-spinner--sizes', snapshot: 'spinner-sizes.png' },
  { id: 'components-feedback-skeleton--loading-card', snapshot: 'skeleton-loading-card.png' },
  { id: 'components-feedback-progress--accents', snapshot: 'progress-accents.png' },
  { id: 'components-feedback-emptystate--first-run', snapshot: 'emptystate-first-run.png' },
  // The stale state: a warning above data kept from an earlier load — the one
  // that draws both halves of the component at once.
  { id: 'components-feedback-resourcestate--stale', snapshot: 'resourcestate-stale.png' },
  // The page-level states (issue 251), all five: the two presets and the
  // three recipes, each on the frame it is normally served in. The 404 and
  // the 401 inside the site chrome (`fullPage`, header to footer); the 500,
  // maintenance and offline standalone, as the whole document. The a11y suite
  // reads these ids, so each page's single `<h1>` and its landmark are axed
  // on both Levels.
  { id: 'components-feedback-notfoundpage--in-site-chrome', snapshot: 'notfoundpage-in-site-chrome.png', fullPage: true },
  { id: 'components-feedback-servererrorpage--standalone', snapshot: 'servererrorpage-standalone.png' },
  { id: 'components-feedback-statuspage--maintenance', snapshot: 'statuspage-maintenance.png' },
  { id: 'components-feedback-statuspage--offline', snapshot: 'statuspage-offline.png' },
  { id: 'components-feedback-statuspage--unauthorized', snapshot: 'statuspage-unauthorized.png', fullPage: true },
  // mdxcn-derived documentation visuals. Each renderer gets a representative
  // capture on both levels. Compositions prove that related visuals share one frame.
  { id: 'docs-figures-figureframe--editorial-figure', snapshot: 'figureframe-editorial.png' },
  { id: 'docs-figures-figureframe--sketch-theme', snapshot: 'figureframe-sketch.png' },
  { id: 'docs-figures-flowdiagram--optimistic-ui', snapshot: 'flowdiagram-optimistic.png' },
  { id: 'docs-figures-flowdiagram--sketch-theme', snapshot: 'flowdiagram-sketch.png' },
  { id: 'docs-figures-timeline--shipped', snapshot: 'timeline-shipped.png' },
  { id: 'docs-figures-timeline--long-dates', snapshot: 'timeline-long-dates.png' },
  { id: 'docs-figures-timeline--sketch-theme', snapshot: 'timeline-sketch.png' },
  { id: 'docs-figures-changesummary--default', snapshot: 'changesummary-default.png' },
  { id: 'docs-figures-changesummary--sketch-theme', snapshot: 'changesummary-sketch.png' },
  { id: 'docs-figures-beforeafter--default', snapshot: 'beforeafter-default.png' },
  { id: 'docs-figures-beforeafter--long-names', snapshot: 'beforeafter-long-names.png' },
  { id: 'docs-figures-beforeafter--sketch-theme', snapshot: 'beforeafter-sketch.png' },
  { id: 'docs-figures-uptimestrip--default', snapshot: 'uptimestrip-default.png' },
  { id: 'docs-figures-uptimestrip--sketch-theme', snapshot: 'uptimestrip-sketch.png' },
  { id: 'docs-figures-treediagram--default', snapshot: 'treediagram-default.png' },
  { id: 'docs-figures-treediagram--sketch-theme', snapshot: 'treediagram-sketch.png' },
  { id: 'docs-figures-filechangetree--default', snapshot: 'filechangetree-default.png' },
  { id: 'docs-figures-filechangetree--long-names', snapshot: 'filechangetree-long-names.png' },
  { id: 'docs-figures-filechangetree--sketch-theme', snapshot: 'filechangetree-sketch.png' },
  { id: 'docs-figures-drawingsheet--change-review', snapshot: 'drawingsheet-change-review.png' },
  { id: 'docs-figures-drawingsheet--sketch-theme', snapshot: 'drawingsheet-sketch.png' },
  { id: 'docs-figures-indexedsection--default', snapshot: 'indexedsection-default.png' },
  { id: 'docs-figures-indexedsection--sketch-theme', snapshot: 'indexedsection-sketch.png' },
  { id: 'docs-figures-activitygrid--blog-posting-cadence', snapshot: 'activitygrid-blog.png' },
  { id: 'docs-figures-activitygrid--sketch-theme', snapshot: 'activitygrid-sketch.png' },
  { id: 'docs-figures-ganttchart--editorial-calendar', snapshot: 'ganttchart-editorial.png' },
  { id: 'docs-figures-ganttchart--on-a-phone', snapshot: 'ganttchart-on-a-phone.png' },
  { id: 'docs-figures-ganttchart--sketch-theme', snapshot: 'ganttchart-sketch.png' },
  { id: 'docs-figures-commitgraph--branches-and-merges', snapshot: 'commitgraph-branches.png' },
  { id: 'docs-figures-commitgraph--pull-request-stack', snapshot: 'commitgraph-stack.png' },
  { id: 'docs-figures-commitgraph--sketch-theme', snapshot: 'commitgraph-sketch.png' },
  { id: 'components-reports-comparisonpoint--merge-base', snapshot: 'comparisonpoint-merge-base.png' },
  { id: 'components-reports-comparisonpoint--earlier-record', snapshot: 'comparisonpoint-earlier-record.png' },
  { id: 'components-reports-comparisonpoint--target', snapshot: 'comparisonpoint-target.png' },
  { id: 'components-reports-comparisonpoint--not-compared', snapshot: 'comparisonpoint-not-compared.png' },
  { id: 'components-reports-comparisonpoint--sketch-theme', snapshot: 'comparisonpoint-sketch.png' },
  { id: 'docs-figures-swatchcompare--default', snapshot: 'swatchcompare-default.png' },
  { id: 'docs-figures-swatchcompare--sketch-theme', snapshot: 'swatchcompare-sketch.png' },
  { id: 'docs-figures-metricstrip--default', snapshot: 'metricstrip-default.png' },
  { id: 'docs-figures-metricstrip--sketch-theme', snapshot: 'metricstrip-sketch.png' },
  { id: 'docs-figures-tokentable--default', snapshot: 'tokentable-default.png' },
  { id: 'docs-figures-tokentable--sketch-theme', snapshot: 'tokentable-sketch.png' },
  { id: 'docs-figures-decision--default', snapshot: 'decision-default.png' },
  { id: 'docs-figures-decision--sketch-theme', snapshot: 'decision-sketch.png' },
  { id: 'docs-figures-termgrid--default', snapshot: 'termgrid-default.png' },
  { id: 'docs-figures-termgrid--sketch-theme', snapshot: 'termgrid-sketch.png' },
  { id: 'docs-figures-figurecompositions--incident-report', snapshot: 'figurecompositions-incident.png' },
  { id: 'docs-figures-figurecompositions--editorial-plan', snapshot: 'figurecompositions-editorial.png' },
  { id: 'components-data-terminal--session', snapshot: 'terminal-session.png' },
  { id: 'components-data-terminal--running', snapshot: 'terminal-running.png' },
  { id: 'docs-content-terminaloutput--default', snapshot: 'terminal-output-default.png' },
  { id: 'docs-content-terminaloutput--failure', snapshot: 'terminal-output-failure.png' },
  { id: 'docs-content-terminaloutput--ansi-colours', snapshot: 'terminal-output-ansi.png' },
  { id: 'docs-content-terminaloutput--sketch-theme', snapshot: 'terminal-output-sketch.png' },
  { id: 'docs-content-steps--default', snapshot: 'steps-default.png' },
  { id: 'docs-content-steps--sketch-theme', snapshot: 'steps-sketch.png' },
  // The review family. Each has its main story and its `sketch` twin, which is the level
  // where tinted diff grounds and dashed could-not-tell marks are most likely to fade.
  { id: 'components-reports-statusmark--all-vocabularies', snapshot: 'statusmark-all-vocabularies.png' },
  { id: 'components-reports-statusmark--sketch-theme', snapshot: 'statusmark-sketch.png' },
  { id: 'components-reports-verdictband--all-outcomes', snapshot: 'verdictband-all-outcomes.png' },
  { id: 'components-reports-verdictband--sketch-theme', snapshot: 'verdictband-sketch.png' },
  { id: 'components-reports-provenancestrip--default', snapshot: 'provenancestrip-default.png' },
  { id: 'components-reports-provenancestrip--sketch-theme', snapshot: 'provenancestrip-sketch.png' },
  { id: 'components-reports-deltavalue--states', snapshot: 'deltavalue-states.png' },
  { id: 'components-reports-deltavalue--sketch-theme', snapshot: 'deltavalue-sketch.png' },
  { id: 'components-reports-changecount--with-bar', snapshot: 'changecount-with-bar.png' },
  { id: 'components-reports-changecount--sketch-theme', snapshot: 'changecount-sketch.png' },
  { id: 'components-reports-changebar--shared-scale', snapshot: 'changebar-shared-scale.png' },
  { id: 'components-reports-changebar--sketch-theme', snapshot: 'changebar-sketch.png' },
  { id: 'components-reports-changeindex--default', snapshot: 'changeindex-default.png' },
  { id: 'components-reports-changeindex--sketch-theme', snapshot: 'changeindex-sketch.png' },
  { id: 'components-reports-diffview--default', snapshot: 'diffview-default.png' },
  { id: 'components-reports-diffview--sketch-theme', snapshot: 'diffview-sketch.png' },
  { id: 'components-reports-keyeddiff--default', snapshot: 'keyeddiff-default.png' },
  { id: 'components-reports-keyeddiff--sketch-theme', snapshot: 'keyeddiff-sketch.png' },

  // The prototypes of table search, paging and small charts: a story for each part, since each is a component to be.
  { id: 'showcase-dataview--quiet', snapshot: 'dataview-quiet.png' },
  { id: 'showcase-dataview--explore', snapshot: 'dataview-explore.png', fullPage: true },
  { id: 'showcase-dataview--loud', snapshot: 'dataview-loud.png', fullPage: true },
  { id: 'showcase-dataview--pager-charts', snapshot: 'dataview-pager-charts.png' },
  { id: 'showcase-dataview--pager-counts', snapshot: 'dataview-pager-counts.png', fullPage: true },
  { id: 'showcase-smallcharts--together', snapshot: 'smallcharts-together.png', fullPage: true },
  { id: 'showcase-smallcharts--strip-rows', snapshot: 'smallcharts-strip-rows.png', fullPage: true },
  { id: 'showcase-smallcharts--distributions', snapshot: 'smallcharts-distributions.png', fullPage: true },
  { id: 'showcase-smallcharts--share-bars', snapshot: 'smallcharts-share-bars.png' },
  { id: 'showcase-smallcharts--ranked', snapshot: 'smallcharts-ranked.png', fullPage: true },
  { id: 'showcase-smallcharts--column-summaries', snapshot: 'smallcharts-column-summaries.png', fullPage: true },
];

/**
 * Interaction states, which the table above never reaches.
 *
 * Every case above renders a component **at rest**, and the aesthetic this
 * package exists for is an interaction one. `Button`'s `PRESS` constant declares
 * three states in one string and is shared across every accent *specifically* so
 * they cannot drift apart — a guarantee with nothing behind it while only the
 * resting state is captured.
 *
 * The focus row is the one that closes a known hole. `src/focus-ring.test.ts`
 * scans source for `outline-none` and says plainly why it is not the assertion
 * this deserves:
 *
 *   > Reading the resolved outline off a keyboard-focused control is the
 *   > assertion this deserves, and it is not available here: the cascade that
 *   > decides it lives in the Tailwind output generated at build time, which
 *   > jsdom never loads.
 *
 * Playwright does load it. `focus-visible` needs a *keyboard* focus rather than
 * `.focus()`, which is why these press `Tab` instead of calling it — a
 * programmatic focus does not match `:focus-visible` and would bake a ring-less
 * baseline while appearing to test the ring.
 *
 * Deliberately few. Each is a render a reviewer reads on every change, so
 * this covers the two states the system's identity rests on and the one that is
 * an accessibility guarantee — not every state of every component.
 */
interface InteractionCase extends VisualCase {
  /**
   * What to do before capturing. `target` is resolved inside the story frame.
   * `open` focuses the target and presses ArrowDown, then `keys` — the
   * keyboard path, so what is highlighted does not depend on where the
   * pointer happens to rest.
   */
  act: 'hover' | 'keyboard-focus' | 'press' | 'open';
  /** CSS selector for the control to drive. */
  target: string;
  /** Pressed after an `open`, inside the list. */
  keys?: readonly string[];
  /**
   * The Level to render on, for a surface whose whole point is that it is
   * painted by the Level. Omitted, the story's default (`slate`).
   */
  level?: 'sketch';
}

const INTERACTIONS: readonly InteractionCase[] = [
  {
    id: 'components-actions-forms-button--default',
    snapshot: 'button-hover.png',
    act: 'hover',
    target: '#storybook-root button',
  },
  {
    id: 'components-actions-forms-button--default',
    snapshot: 'button-pressed.png',
    act: 'press',
    target: '#storybook-root button',
  },
  {
    id: 'components-actions-forms-input--default-input',
    snapshot: 'input-keyboard-focus.png',
    act: 'keyboard-focus',
    target: '#storybook-root input',
  },
  // `Select`'s open list (#164), the surface the operating system used to
  // paint. Opened on the chosen row, then one ArrowDown, so a single frame
  // holds all four row states: the chosen row's mark, the highlighted fill
  // (the next row), the disabled row it stepped over, and plain rows. Both
  // Levels, because being drawn by the Level is the issue.
  {
    id: 'components-actions-forms-select--disabled-option',
    snapshot: 'select-open-midnight.png',
    act: 'open',
    target: '#storybook-root [role="combobox"]',
    keys: ['ArrowDown'],
  },
  {
    id: 'components-actions-forms-select--disabled-option',
    snapshot: 'select-open-sketch.png',
    act: 'open',
    target: '#storybook-root [role="combobox"]',
    keys: ['ArrowDown'],
    level: 'sketch',
  },
  {
    id: 'components-actions-forms-combobox--chosen',
    snapshot: 'combobox-open.png',
    act: 'open',
    target: '#storybook-root [role="combobox"]',
    keys: ['ArrowDown'],
  },
  {
    id: 'components-actions-forms-combobox--several',
    snapshot: 'combobox-several-open.png',
    act: 'open',
    target: '#storybook-root [role="combobox"]',
    keys: ['ArrowDown'],
  },
];

/**
 * The narrow viewport, where behaviour exists that the desktop set cannot reach.
 *
 * Every other case in this file is Desktop Chrome at 1280x720, so the docs
 * sidebar toggle, its scrim, the bar every `ShellPage` has there and the responsive type and
 * padding steps were asserted nowhere. `walkthrough` captures them, and
 * `AGENTS.md` says plainly that it is not a gate and its report is "nobody's job
 * to look" at.
 *
 * Deliberately thirty-three, not forty-three. Each is a render a reviewer reads on
 * every change, and the point is the layout that *differs* at this width — a
 * second copy of a component that renders identically is cost without evidence.
 * `Drawer` is the seventh and the clearest case for the rule: it is the one
 * component in the package whose reason for existing is this viewport.
 *
 * The `-mobile` filenames are load-bearing: `snapshotPathTemplate` carries no
 * `{projectName}`, so both projects resolve to the same path. Naming them here
 * avoided renaming 44 existing baselines to add a segment.
 */
const MOBILE_CASES: readonly VisualCase[] = [
  { id: 'docs-layout-docslayout--mobile-drawer', snapshot: 'docs-layout-mobile.png', fullPage: true, onScreen: '[data-slot="drawer"]' },
  // The two admin applications collapsed (issue 249): no sidebar column, the
  // toggle at the head of the topbar, the stat row in one column.
  { id: 'saas-admindashboard--finance-console', snapshot: 'admin-finance-console-mobile.png', fullPage: true },
  { id: 'saas-admindashboard--content-studio', snapshot: 'admin-content-studio-mobile.png', fullPage: true },
  { id: 'saas-landingpage--dark-mode', snapshot: 'saas-landing-mobile.png', fullPage: true },
  // Its title bar holds more than a phone is wide, so the bar scrolls and has to take focus.
  { id: 'saas-recordlist--shape', snapshot: 'recordlist-shape-mobile.png', fullPage: true },
  { id: 'components-layout-pageheader--default', snapshot: 'pageheader-mobile.png' },
  { id: 'components-content-card--default', snapshot: 'card-mobile.png' },
  // The drawer, at the width it exists for. The desktop row above captures a
  // 384px panel against 1280px of backdrop; at 412px it is most of the screen,
  // which is the layout a mobile nav actually ships as. Asserting only the
  // desktop one would assert the case nobody meets.
  { id: 'components-overlays-drawer--from-the-left', snapshot: 'drawer-from-the-left-mobile.png' },
  // The application shell's other layout (issue 247). Collapsed: no sidebar
  // column, the toggle at the head of the topbar. Open: the desktop row's
  // story again, where the same request now puts the sidebar in a left
  // drawer — `onScreen` asserts the panel is actually in the viewport.
  // The index shell where every page has the bar (DESIGN.md §10), and its index in
  // one column with the page's edge still in view.
  { id: 'components-layout-appshell--default', snapshot: 'appshell-default-mobile.png' },
  { id: 'components-layout-appshell--index-open', snapshot: 'appshell-index-open-mobile.png' },
  { id: 'components-layout-appshell--launcher', snapshot: 'appshell-launcher-mobile.png' },
  { id: 'components-layout-appshell--launcher-long-text', snapshot: 'appshell-launcher-long-text-mobile.png' },
  { id: 'components-layout-appshell--stepped-in', snapshot: 'appshell-stepped-in-mobile.png' },
  { id: 'components-layout-appshell--footer-with-options', snapshot: 'appshell-footer-with-options-mobile.png' },
  // No room for the panel, so the pictures are on the entries.
  { id: 'components-layout-appshell--with-previews', snapshot: 'appshell-with-previews-mobile.png' },
  // Pagination's degraded form. At this width the seven-slot page list gives
  // way to `7 of 20` instead of wrapping onto a second line —
  // behaviour that exists only in a narrow container, so asserting it anywhere else
  // would be assuming it.
  { id: 'components-navigation-pagination--many-pages', snapshot: 'pagination-many-pages-mobile.png' },
  { id: 'components-navigation-tablepagination--default', snapshot: 'tablepagination-default-mobile.png' },
  // Collision (#166). Each trigger sits hard against the right edge asking to
  // open rightward, which at 412px has no room: the positioning engine must
  // flip or shift it back on-screen, and `onScreen` asserts that it did rather
  // than trusting the library to.
  {
    id: 'components-overlays-tooltip--at-the-viewport-edge',
    snapshot: 'tooltip-at-the-viewport-edge-mobile.png',
    onScreen: '[data-slot="tooltip"]',
  },
  {
    id: 'components-overlays-popover--at-the-viewport-edge',
    snapshot: 'popover-at-the-viewport-edge-mobile.png',
    onScreen: '[data-slot="popover"]',
  },
  {
    id: 'components-overlays-menu--at-the-viewport-edge',
    snapshot: 'menu-at-the-viewport-edge-mobile.png',
    onScreen: '[data-slot="menu"]',
  },
  {
    id: 'components-actions-forms-datepicker--open',
    snapshot: 'datepicker-open-mobile.png',
    onScreen: '[data-slot="date-picker-popup"]',
  },
  {
    id: 'components-overlays-commandpalette--default',
    snapshot: 'commandpalette-default-mobile.png',
    onScreen: '[data-slot="command-palette"]',
  },
  // The site chrome's breakpoint (issue 246), which is the whole point of
  // `MobileNav`: a desktop-only baseline asserts none of it. The marketing
  // header closed — the row gone, the `MENU` trigger in its place — and two
  // pages with the drawer open, one of them holding a group's `Menu` trigger.
  // The a11y suite reads these ids too, so the nav is axed open and closed.
  { id: 'components-navigation-siteheader--marketing', snapshot: 'siteheader-marketing-mobile.png' },
  {
    id: 'components-navigation-mobilenav--open',
    snapshot: 'mobilenav-open-mobile.png',
    onScreen: '[data-slot="drawer"]',
  },
  {
    id: 'components-navigation-mobilenav--with-group',
    snapshot: 'mobilenav-with-group-mobile.png',
    onScreen: '[data-slot="drawer"]',
  },
  // The account-settings proof (issue 50) at a phone's width: the profile row's
  // two columns stack, and the summary's links and the long field errors wrap —
  // a layout the desktop row never reaches.
  {
    id: 'components-actions-forms-errorsummary--account-settings',
    snapshot: 'errorsummary-account-settings-mobile.png',
    fullPage: true,
  },
  // The account flows (#252) at a phone's width: a signed-out panel with its
  // summary and field errors wrapping, the longest signed-out form, and the
  // settings page with its sidebar collapsed behind the topbar's toggle.
  {
    id: 'saas-account-flows--sign-in-rejected',
    snapshot: 'account-flows-sign-in-rejected-mobile.png',
    fullPage: true,
  },
  {
    id: 'saas-account-flows--create-account-failed',
    snapshot: 'account-flows-create-account-failed-mobile.png',
    fullPage: true,
  },
  {
    id: 'saas-account-flows--account-settings',
    snapshot: 'account-flows-account-settings-mobile.png',
    fullPage: true,
  },
  // The marketing sections' breakpoint (issue 248): every grid drops to one
  // column below `md` and the hero's actions wrap. Both composed pages, since
  // the point of the issue is that two different pages survive this width.
  { id: 'saas-landingpage--product-launch', snapshot: 'saas-landing-product-launch-mobile.png', fullPage: true },
  { id: 'saas-landingpage--project-site', snapshot: 'saas-landing-project-site-mobile.png', fullPage: true },
  // The page-level states (issue 251) at a phone's width: the code steps down
  // a size, the actions wrap under the prose, and inside the chrome the header
  // has become the `MENU` trigger. One in the chrome, one standalone, and the
  // recipe with two actions.
  { id: 'components-feedback-notfoundpage--in-site-chrome', snapshot: 'notfoundpage-in-site-chrome-mobile.png', fullPage: true },
  { id: 'components-feedback-servererrorpage--standalone', snapshot: 'servererrorpage-standalone-mobile.png' },
  { id: 'components-feedback-statuspage--unauthorized', snapshot: 'statuspage-unauthorized-mobile.png', fullPage: true },
  // The figures that overflow into a horizontal scroll at this width and at no
  // other. Listing them here is also what puts them in the pull-request a11y
  // scan at this width (`scannedIn` in a11y.spec.ts): left out, their missing
  // keyboard access to that scroll failed only on `main`, nine days running.
  { id: 'docs-figures-swatchcompare--default', snapshot: 'swatchcompare-default-mobile.png' },
  { id: 'docs-figures-tokentable--default', snapshot: 'tokentable-default-mobile.png' },
  { id: 'showcase-dataview--explore', snapshot: 'dataview-explore-mobile.png', fullPage: true },
  { id: 'showcase-smallcharts--strip-rows', snapshot: 'smallcharts-strip-rows-mobile.png', fullPage: true },
];

test.describe('Design System Visual Regression - Narrow viewport', () => {
  for (const { id, snapshot, fullPage, onScreen } of MOBILE_CASES) {
    test(`${id} — mobile`, { tag: '@mobile-only' }, async ({ page }, testInfo) => {
      test.skip(testInfo.project.name !== 'mobile', 'Narrow-viewport cases run in the mobile project');
      await page.goto(`/iframe.html?id=${id}&viewMode=story`);
      await waitForStoryReady(page, id);
      if (onScreen) {
        const box = await page.locator(onScreen).boundingBox();
        const viewport = page.viewportSize();
        expect(box, `${onScreen} rendered`).not.toBeNull();
        expect(viewport).not.toBeNull();
        if (box && viewport) {
          expect(box.x).toBeGreaterThanOrEqual(0);
          expect(box.y).toBeGreaterThanOrEqual(0);
          expect(box.x + box.width).toBeLessThanOrEqual(viewport.width);
          expect(box.y + box.height).toBeLessThanOrEqual(viewport.height);
        }
      }
      // The precondition #293 broke. This project renders at a device pixel
      // ratio of 2.625, where Floating UI puts `will-change: transform` on
      // every positioner, and a compositor layer is drawn on the browser's
      // schedule — resampled at a sub-pixel offset on some runs and not on
      // others. `floatingSurface.ts` forces it off; this names the element if
      // anything puts one back, instead of leaving a 215-pixel diff that
      // passes on retry.
      const layered = await page.evaluate(() =>
        Array.from(document.body.querySelectorAll('*'))
          .filter((el) => getComputedStyle(el).willChange !== 'auto')
          .map((el) => `<${el.tagName.toLowerCase()} data-slot="${el.getAttribute('data-slot') ?? ''}">`),
      );
      expect(layered, 'elements promoted to their own compositor layer').toEqual([]);
      // The bounds and the layer check above need no image, so they run in `test:visual` too.
      if (EVIDENCE) await expect(page).toHaveScreenshot(snapshot, fullPage ? { fullPage: true } : undefined);
    });
  }
});

test.describe('Design System Visual Regression - Interaction states', () => {
  for (const { id, snapshot, act, target, keys, level } of INTERACTIONS) {
    test(`${id} — ${act}${level ? ` — ${level}` : ''}`, { tag: '@chromium-only' }, async ({ page }, testInfo) => {
      // A hover or a press asserts nothing but its picture; focus and an open list assert state.
      test.skip(!EVIDENCE && (act === 'hover' || act === 'press'), EVIDENCE_ONLY);
      test.skip(testInfo.project.name !== 'chromium', 'Interaction cases are the chromium project');
      await page.goto(`/iframe.html?id=${id}&viewMode=story${level ? `&globals=level:${level}` : ''}`);
      await waitForStoryReady(page, id);

      /*
       * Suppress transitions before driving anything. `Button` carries
       * `transition-all duration-200`, so a press captured immediately after
       * `mouse.down()` lands *mid-interpolation* — measured at rest-to-pressed
       * 23% of the way through, with a 0.93px shadow offset that is a different
       * number on every run. That is exactly the race
       * `docs/testing.md` tells consumers to suppress, and this
       * suite is one of the consumers it is written for.
       *
       * Scoped to `#storybook-root` for a related reason: the iframe carries
       * four `button` elements, and the first in document order is Storybook's
       * own chrome, which has no bounding box and cannot be hovered.
       */
      await page.addStyleTag({
        content: '*,*::before,*::after{transition:none!important;animation:none!important}',
      });
      const el = page.locator(target).first();

      if (act === 'hover') {
        await el.hover();
      } else if (act === 'keyboard-focus') {
        // Tab, not `.focus()` — `:focus-visible` does not match a programmatic
        // focus, so calling it would capture a ring-less baseline and look like
        // a passing test of the ring.
        await page.keyboard.press('Tab');
        await expect(el).toBeFocused();
      } else if (act === 'open') {
        // `.focus()` rather than Tab: the trigger's own ring is not in this
        // frame (focus moves into the list), and Tab raced the story mounting
        // often enough locally to be the flake this suite cannot afford.
        await el.focus();
        await expect(el).toBeFocused();
        await page.keyboard.press('ArrowDown');
        await expect(page.getByRole('listbox')).toBeVisible();
        for (const key of keys ?? []) await page.keyboard.press(key);
      } else {
        await el.hover();
        await page.mouse.down();
      }

      if (EVIDENCE) await expect(page).toHaveScreenshot(snapshot);
      if (act === 'press') await page.mouse.up();
    });
  }
});

test('SlideDeck is no wider than a narrow page', { tag: '@chromium-only' }, async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'chromium', 'Layout checks run in the chromium project');
  const id = 'presentation-slidedeck--with-speaker-notes';
  await page.setViewportSize({ width: 305, height: 700 });
  await page.goto(`/iframe.html?id=${id}&viewMode=story`);
  await waitForStoryReady(page, id);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
});

test.describe('Design System Visual Regression - Components', () => {
  for (const { id, snapshot, fullPage, scrollUnderHeader } of CASES) {
    test(`${id}`, { tag: '@chromium-only' }, async ({ page }, testInfo) => {
      // Only the sticky-header row asserts anything besides its picture (its paint order).
      test.skip(!EVIDENCE && !scrollUnderHeader, EVIDENCE_ONLY);
      test.skip(testInfo.project.name !== 'chromium', 'Desktop cases are the chromium project');
      await page.goto(`/iframe.html?id=${id}&viewMode=story`);
      await waitForStoryReady(page, id);
      if (scrollUnderHeader) {
        const header = page.locator('[data-slot="site-header"]');
        const tab = page.getByRole('tab', { name: '24H' });
        await tab.evaluate((element) => {
          const banner = document.querySelector('[data-slot="site-header"]')!;
          const bannerBox = banner.getBoundingClientRect();
          const tabBox = element.getBoundingClientRect();
          window.scrollBy({
            top: tabBox.top - bannerBox.height / 2 + tabBox.height / 2,
            behavior: 'instant',
          });
        });
        const coveredByHeader = await tab.evaluate((element) => {
          const box = element.getBoundingClientRect();
          return Boolean(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2)
            ?.closest('[data-slot="site-header"]'));
        });
        await expect(header).toBeVisible();
        expect(coveredByHeader, 'Sticky banner paints above the scrolled selected tab').toBe(true);
      }
      if (EVIDENCE) await expect(page).toHaveScreenshot(snapshot, fullPage ? { fullPage: true } : undefined);
    });
  }
});

/**
 * An application shape does not depend on its content (docs/adr/0008-application-shapes.md).
 *
 * The record-list page is rendered as its shape twice, with two content sets that share a structure
 * and nothing else, and the two captures must be the same image. No baseline is involved: both are
 * taken in this run, so the claim holds wherever the suite runs, and a failure means a component
 * let its content's size through a placeholder. The content renders are compared too, and must
 * differ, so the test cannot pass by capturing two empty frames.
 */
test.describe('Application shapes', () => {
  // `story`, not `id`: the edge gate counts every `id:` in this file as a visual case.
  const capture = async (page: import('@playwright/test').Page, story: string) => {
    await page.goto(`/iframe.html?id=${story}&viewMode=story`);
    await waitForStoryReady(page, story);
    return page.screenshot({ fullPage: true, animations: 'disabled' });
  };

  test('a record list has one shape, whatever it says', { tag: '@chromium-only' }, async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'chromium', 'Desktop shapes are the chromium project');
    const content = await capture(page, 'saas-recordlist--content');
    const long = await capture(page, 'saas-recordlist--long-content');
    expect(long.equals(content), 'the two content sets render differently').toBe(false);

    const shape = await capture(page, 'saas-recordlist--shape');
    const shapeOfLong = await capture(page, 'saas-recordlist--shape-of-long-content');
    expect(shapeOfLong.equals(shape), 'the shape of the long content is the shape of the typical content').toBe(true);
  });
});

/** Read from the rendered page: jsdom has no stylesheet, so a unit test could only match class names. */
test('FreshnessIndicator stays on its line when it goes stale', { tag: '@chromium-only' }, async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'chromium', 'Geometry checks run in the chromium project');
  const id = 'components-feedback-freshnessindicator--going-stale-in-a-narrow-pane';
  await page.goto(`/iframe.html?id=${id}&viewMode=story`);
  await waitForStoryReady(page, id);
  const heights = await page.getByTestId('row').evaluateAll((rows) => rows.map((row) => Math.round(row.getBoundingClientRect().height)));
  expect(heights).toHaveLength(2);
  expect(heights[1]).toBe(heights[0]);
});

test('PullRequestPage is no wider than a narrow page', { tag: '@chromium-only' }, async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'chromium', 'Layout checks run in the chromium project');
  const id = 'saas-pullrequest--sketch-theme';
  await page.setViewportSize({ width: 305, height: 700 });
  await page.goto(`/iframe.html?id=${id}&viewMode=story`);
  await waitForStoryReady(page, id);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
});

test('FileChangeTree\'s buttons wrap in a narrow sheet', { tag: '@chromium-only' }, async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'chromium', 'Layout checks run in the chromium project');
  const id = 'docs-figures-drawingsheet--strong';
  await page.setViewportSize({ width: 305, height: 700 });
  await page.goto(`/iframe.html?id=${id}&viewMode=story`);
  await waitForStoryReady(page, id);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
});

test.describe('Dividers', () => {
  for (const [level, style] of [['slate', 'solid'], ['sketch', 'dashed']] as const) {
    test(`a divider is a hairline, ${style} on ${level}`, { tag: '@chromium-only' }, async ({ page }) => {
      const story = 'components-layout-divider--between-sections';
      await page.goto(`/iframe.html?id=${story}&viewMode=story&globals=level:${level}`);
      await waitForStoryReady(page, story);
      const rule = page.locator('[data-slot="divider"]').first();
      await expect(rule).toHaveCSS('border-top-width', '1px');
      await expect(rule).toHaveCSS('border-top-style', style);
    });
  }
});

test('Pagination stays on one line in a sidebar, on the first page and the last', { tag: '@chromium-only' }, async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'chromium', 'Geometry checks run in the chromium project');
  const id = 'components-navigation-pagination--first-and-last-in-a-sidebar';
  await page.goto(`/iframe.html?id=${id}&viewMode=story`);
  await waitForStoryReady(page, id);
  const rows = await page.locator('[data-slot="pagination-nav"]').evaluateAll((navs) => navs.map((nav) => {
    const [status, ...ends] = ['pagination-status', 'pagination-end'].flatMap((slot) => [...nav.querySelectorAll(`[data-slot="${slot}"]`)]);
    return { tops: new Set([status!, ...ends].map((item) => Math.round(item.getBoundingClientRect().top))).size, status: Math.round(status!.getBoundingClientRect().width) };
  }));
  expect(rows.map((row) => row.tops)).toEqual([1, 1]);
  expect(rows[1]!.status).toBe(rows[0]!.status);
});

test.describe('UptimeStrip', () => {
  test('an outage is the one filled mark, in the danger colour', { tag: '@chromium-only' }, async ({ page }) => {
    const story = 'docs-figures-uptimestrip--default';
    await page.goto(`/iframe.html?id=${story}&viewMode=story`);
    await waitForStoryReady(page, story);
    const { danger, filled } = await page.locator('[data-slot="uptime-strip"]').evaluate((strip) => {
      const probe = strip.appendChild(document.createElement('i'));
      const clear = getComputedStyle(probe).backgroundColor;
      probe.style.backgroundColor = 'var(--ds-intent-danger)';
      const danger = getComputedStyle(probe).backgroundColor;
      const filled = [...strip.querySelectorAll('[data-slot="figure-tick"]')]
        .map((tick) => ({ mark: tick.textContent, fill: getComputedStyle(tick).backgroundColor }))
        .filter(({ fill }) => fill !== clear);
      return { danger, filled };
    });
    expect(filled).toEqual([{ mark: '✕', fill: danger }]);
  });
});

test.describe('CommitGraph', () => {
  for (const [part, story, selector] of [
    ['branch name', 'branches-and-merges', '[data-slot="commit-graph-ref"]'],
    ['id', 'branches-and-merges', '[data-slot="commit-graph-commit"] p > span:last-child'],
    ['note', 'sketch-theme', '[data-slot="commit-graph-note"]'],
  ] as const) {
    test(`a long ${part} wraps inside a narrow figure`, { tag: '@chromium-only' }, async ({ page }) => {
      const id = `docs-figures-commitgraph--${story}`;
      await page.goto(`/iframe.html?id=${id}&viewMode=story`);
      await waitForStoryReady(page, id);
      const past = await page.locator('[data-slot="commit-graph"]').evaluate((figure, selector) => {
        figure.style.width = '240px';
        const element = figure.querySelector(selector)!;
        element.textContent = 'x'.repeat(80);
        const text = document.createRange();
        text.selectNodeContents(element);
        return Math.max(0, Math.round(text.getBoundingClientRect().right - figure.getBoundingClientRect().right));
      }, selector);
      expect(past).toBe(0);
    });
  }
});

// A half-width panel on a desktop still gets a desktop viewport. Constrain
// the component itself so a viewport breakpoint cannot mask a cramped column.
interface NarrowCase {
  story: string;
  root: string;
  width: number;
  phone?: boolean;
  required: string;
  minWidth: number;
  wideGrid?: string;
  /** How many columns `wideGrid` has with room and without. Five and two when left out. */
  columns?: readonly [wide: number, narrow: number];
  /** Hidden to try content that needs far less than the wide layout's 31.25rem. */
  shorten?: string;
}

const NARROW_CASES: NarrowCase[] = [
  {
    story: 'components-data-alertlist--mixed',
    root: '[data-slot="alert-list"]',
    width: 360,
    required: '[data-slot="alert-list-name"], [data-slot="alert-list-service"], [data-slot="alert-list-summary"]',
    minWidth: 20,
    wideGrid: '[data-slot="alert-list-item"] > :first-child',
    columns: [4, 1],
    shorten: '[data-slot="alert-list-name"], [data-slot="alert-list-service"], [data-slot="alert-list-summary"], [data-slot="alert-list-value"]',
  },
  {
    story: 'components-data-incidenttimeline--resolved',
    root: '[data-slot="incident-timeline"]',
    width: 360,
    wideGrid: '[data-slot="incident-timeline-summary"]',
    shorten: '[data-slot="incident-timeline-header"], [data-slot="incident-timeline-event"]',
    required: '[data-slot="incident-timeline-summary"] dt, [data-slot="incident-timeline-summary"] dd',
    minWidth: 100,
  },
  {
    story: 'saas-reviewreport--default',
    root: '[data-slot="review-report-page"]',
    width: 390,
    phone: true,
    required: 'header h1',
    minWidth: 240,
  },
  {
    // The bars, not the icons beside the names: at a phone's width they had none left (#591).
    story: 'components-data-traceviewer--agent-run',
    root: '[data-slot="trace-viewer"]',
    width: 360,
    required: '[data-slot="trace-waterfall"] [role="treeitem"] > svg',
    minWidth: 80,
  },
  {
    // The pane's width decides, not the window's: here the page list would run out of it.
    story: 'components-navigation-pagination--in-a-narrow-pane',
    root: '[data-slot="pagination"]',
    width: 326,
    required: '[data-slot="pagination-status"], [data-slot="pagination-end"]',
    minWidth: 40,
  },
];

test('Card keeps its size and its text keeps its place at any weight or accent', { tag: '@chromium-only' }, async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'chromium', 'Geometry checks run in the chromium project');
  const id = 'components-content-card--same-size-at-any-weight';
  await page.goto(`/iframe.html?id=${id}&viewMode=story`);
  await waitForStoryReady(page, id);
  for (const variant of ['panel', 'card']) {
    // Height, then where the description starts from the card's own corner.
    const measure = () => page.getByTestId(variant).evaluate((row) => [...row.children].map((card) => {
      const box = card.getBoundingClientRect();
      const text = card.querySelector('p')!.getBoundingClientRect();
      return [box.height, text.left - box.left, text.top - box.top].map((value) => Math.round(value * 10) / 10);
    }));
    await expect.poll(async () => new Set((await measure()).map(String)).size, variant).toBe(1);
    expect(await measure()).toHaveLength(4);
    const tops = await page.getByTestId(variant).evaluate((row) => [...row.children].map((card) => card.getBoundingClientRect().top));
    expect(new Set(tops).size, `${variant}: side by side where there is room`).toBe(1);
  }
});

// jsdom has no `:focus-visible`, which is how Base UI tells a press from a key.
test('a toast closed by a press gives focus back to the page, with others still open', { tag: '@chromium-only' }, async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'chromium', 'Focus checks run in the chromium project');
  const id = 'components-feedback-toast--interactive';
  await page.goto(`/iframe.html?id=${id}&viewMode=story`);
  await waitForStoryReady(page, id);
  const show = page.getByRole('button', { name: 'With action' });
  await show.click();
  await show.click();
  const toasts = page.locator('[data-slot="toast"]');
  await expect(toasts).toHaveCount(2);
  await page.keyboard.press('Tab');
  await expect(toasts.first()).toBeFocused();
  await toasts.last().locator('[data-slot="toast-close"]').click();
  await expect(toasts).toHaveCount(1);
  await expect(show).toBeFocused();
});

test('NoteBlock keeps an address inside its frame', { tag: '@chromium-only' }, async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'chromium', 'Geometry checks run in the chromium project');
  const id = 'components-content-noteblock--long-address';
  await page.goto(`/iframe.html?id=${id}&viewMode=story`);
  await waitForStoryReady(page, id);
  const notes = page.locator('[data-slot="note-block"]');
  await expect(notes).toHaveCount(2);
  const past = await notes.evaluateAll((all) =>
    all.map((note) => {
      const text = document.createRange();
      text.selectNodeContents(note.lastElementChild!);
      const edge = note.getBoundingClientRect().right;
      const column = note.closest('.grid')!.getBoundingClientRect().right;
      return Math.max(0, Math.round(text.getBoundingClientRect().right - edge), Math.round(edge - column));
    }),
  );
  expect(past).toEqual([0, 0]);
});

// One rule in the heading roles, so these stand for every title: a card's, a dialog's, a section's, an article's.
for (const [story, title] of [
  ['components-feedback-emptystate--title-only', '[data-slot="empty-state-title"]'],
  ['components-marketing-pricinggrid--default', '[data-slot="pricing-grid"] h2'],
  ['components-data-traceviewer--checkout', '[data-slot="trace-viewer"] h3'],
  ['docs-content-prose--default', '[data-slot="prose"] h2'],
  // A compact stage's title is a label, and says so for itself.
  ['components-data-pipeline--compact', '[data-slot="pipeline-stage"] .type-label'],
] as const) {
  test(`${story} — a word longer than the line stays on a phone`, { tag: '@chromium-only' }, async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'chromium', 'Geometry checks run in the chromium project');
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto(`/iframe.html?id=${story}&viewMode=story`);
    await waitForStoryReady(page, story);
    const heading = page.locator(title).first();
    for (const word of ['Rechtsschutzversicherungsgesellschaften', 'acme.billing.release.checks.accessibility.keyboard.navigation']) {
      const over = await heading.evaluate(async (el, text) => {
        await document.fonts.ready;
        el.textContent = text;
        return [el.scrollWidth - el.clientWidth, document.documentElement.scrollWidth - innerWidth].map((px) => Math.max(0, px));
      }, word);
      expect(over, word).toEqual([0, 0]);
    }
  });
}

test('ExperimentsView is no wider than a narrow page', { tag: '@chromium-only' }, async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'chromium', 'Layout checks run in the chromium project');
  await page.setViewportSize({ width: 305, height: 700 });
  for (const id of ['showcase-experimentsview--custom-catalogue', 'showcase-experimentsview--default']) {
    await page.goto(`/iframe.html?id=${id}&viewMode=story`);
    await waitForStoryReady(page, id);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
  }
});

test('an arrow points along the line right to left, and not inside what stays left to right', { tag: '@chromium-only' }, async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'chromium', 'Geometry checks run in the chromium project');
  const id = 'components-icons-icons--in-text';
  await page.goto(`/iframe.html?id=${id}&viewMode=story`);
  await waitForStoryReady(page, id);
  const line = page.locator('p', { hasText: 'Read the guide' }).first();
  const turned = () => line.locator('svg').evaluate((el) => new DOMMatrix(getComputedStyle(el).transform).a * (parseFloat(getComputedStyle(el).scale) || 1) < 0);
  expect(await turned()).toBe(false);
  await page.evaluate(() => { document.documentElement.dir = 'rtl'; });
  expect(await turned()).toBe(true);
  await line.evaluate((el) => { el.dir = 'ltr'; });
  expect(await turned()).toBe(false);
});

test('a German title breaks at a syllable once hyphens are on, and never in code', { tag: '@chromium-only' }, async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'chromium', 'Geometry checks run in the chromium project');
  const id = 'foundations-type-roles--hyphens';
  await page.goto(`/iframe.html?id=${id}&viewMode=story`);
  await waitForStoryReady(page, id);
  // The letters on the first line of the title, which starts with a word longer than it.
  const firstLine = (region: string) => page.getByRole('region', { name: region }).getByRole('heading').evaluate(async (el) => {
    await document.fonts.ready;
    const text = el.firstChild as Text;
    const letter = document.createRange();
    const top = (at: number) => { letter.setStart(text, at); letter.setEnd(text, at + 1); return [...letter.getClientRects()].at(-1)!.top; };
    return [...text.data].filter((_, at) => top(at) === top(0)).join('');
  });
  await expect.poll(() => firstLine('auto')).toBe('Benachrichtigungseinstel');
  expect(await firstLine('manual')).toBe('Benachrichtigungseinstellu');
  await expect(page.getByRole('region', { name: 'auto' }).locator('code')).toHaveCSS('hyphens', 'manual');
});

test.describe('Narrow containers', () => {
  for (const entry of NARROW_CASES) {
    test(`${entry.story} — text fits at ${entry.width}px`, { tag: '@chromium-only' }, async ({ page }, testInfo) => {
      test.skip(testInfo.project.name !== 'chromium', 'Container checks run in the chromium project');
      if (entry.phone) await page.setViewportSize({ width: entry.width, height: 844 });
      await page.goto(`/iframe.html?id=${entry.story}&viewMode=story`);
      await waitForStoryReady(page, entry.story);
      const root = page.locator(entry.root);
      if (entry.wideGrid) {
        // Shrink-to-fit parents must still see the child's intrinsic width.
        await root.evaluate((el) => { el.style.width = 'fit-content'; });
        await expect.poll(() => root.evaluate((el) => el.getBoundingClientRect().width)).toBeGreaterThan(500);
        await root.evaluate((el) => { el.style.width = '600px'; });
        const grid = root.locator(entry.wideGrid).first();
        const [wideColumns, narrowColumns] = (entry.columns ?? [5, 2]).map((count) => new RegExp(`^(\\S+ ){${count - 1}}\\S+$`)) as [RegExp, RegExp];
        await expect(grid).toHaveCSS('grid-template-columns', wideColumns);
        // A parent sized by its content: the narrow layout must not hold it narrow.
        const room = (width: number) => root.evaluate((el, px) => {
          el.style.width = '';
          el.parentElement!.style.cssText = `display: flex; flex-direction: column; align-items: flex-start; width: ${px}px`;
        }, width);
        await room(1000);
        await expect(grid).toHaveCSS('grid-template-columns', wideColumns);
        await room(entry.width);
        await expect(grid).toHaveCSS('grid-template-columns', narrowColumns);
        await room(1000);
        await expect(grid).toHaveCSS('grid-template-columns', wideColumns);
        if (entry.shorten) {
          await root.locator(entry.shorten).evaluateAll((els: HTMLElement[]) => els.forEach((el) => { el.style.display = 'none'; }));
          await room(entry.width);
          await expect(grid).toHaveCSS('grid-template-columns', narrowColumns);
          await room(1000);
          await expect(grid).toHaveCSS('grid-template-columns', wideColumns);
          await root.locator(entry.shorten).evaluateAll((els: HTMLElement[]) => els.forEach((el) => { el.style.display = ''; }));
        }
        await root.evaluate((el) => { el.parentElement!.style.cssText = ''; });
      }
      if (!entry.phone) await root.evaluate((el, width) => { el.style.width = width + 'px'; }, entry.width);
      await expect.poll(() => root.evaluate(async (el, { required, minWidth, width, phone }) => {
        await document.fonts.ready;
        const issues: string[] = [];
        const bounds = el.getBoundingClientRect();
        if (bounds.width > width + 1) issues.push(`container grew to ${bounds.width}px`);
        // Something may stick out of the page and not show: a table's `sr-only` words did.
        const page = document.documentElement;
        if (phone && page.scrollWidth > page.clientWidth) issues.push(`page scrolls sideways to ${page.scrollWidth}px`);
        const labels = el.querySelectorAll<HTMLElement>(required);
        if (!labels.length) issues.push(`missing ${required}`);
        for (const label of labels) {
          const rect = label.getBoundingClientRect();
          if (rect.width < minWidth || !rect.height ||
              rect.left < bounds.left - 1 || rect.right > bounds.right + 1 ||
              label.scrollWidth > label.clientWidth + 1 || label.scrollHeight > label.clientHeight + 1) {
            issues.push(`${label.textContent} (${label.clientWidth} of ${label.scrollWidth}px)`);
          }
        }
        return issues;
      }, entry)).toEqual([]);
    });
  }

  // A query container has no width from its content, so in a flex row it fell to its padding. The least
  // is the content's own width and, for StatCard, its inset and edge.
  for (const [story, slot, least] of [
    ['components-data-statcard--in-a-flex-row', 'stat-card', 274],
    ['blog-metadatagrid--in-a-flex-row', 'metadata-grid', 448],
  ] as const) {
    test(`${story} — keeps a width, and stays inside a narrow parent`, { tag: '@chromium-only' }, async ({ page }, testInfo) => {
      test.skip(testInfo.project.name !== 'chromium', 'Container checks run in the chromium project');
      await page.goto(`/iframe.html?id=${story}&viewMode=story`);
      await waitForStoryReady(page, story);
      const root = page.locator(`[data-slot="${slot}"]`).first();
      const width = () => root.evaluate((el) => Math.round(el.getBoundingClientRect().width));
      await expect.poll(width).toBe(least);
      // Narrower than the width it asks for: the parent's wins, in a flex row and in a grid.
      for (const display of ['flex', 'grid']) {
        await root.evaluate((el, value) => { el.parentElement!.style.cssText = `display: ${value}; width: 180px`; }, display);
        await expect.poll(width).toBe(180);
      }
    });
  }

  // All beside their rows or all under them, whatever the names, and never on the row's border.
  for (const [story, viewport, width, below] of [
    ['with-actions', 390, 358, false], ['with-actions', 390, 390, false], ['with-actions', 1280, 600, true], ['with-actions', 1280, 700, false], ['with-actions', 1280, 1248, false],
    ['long-name-with-actions', 390, 390, false], ['long-name-with-actions', 1280, 600, true], ['long-name-with-actions', 1280, 800, false],
  ] as const) {
    test(`AlertList ${story} at ${width}px: actions sit ${below ? 'under' : 'beside'} the row`, { tag: '@chromium-only' }, async ({ page }, testInfo) => {
      test.skip(testInfo.project.name !== 'chromium', 'Container checks run in the chromium project');
      const id = `components-data-alertlist--${story}`;
      await page.setViewportSize({ width: viewport, height: 900 });
      await page.goto(`/iframe.html?id=${id}&viewMode=story`);
      await waitForStoryReady(page, id);
      const root = page.locator('[data-slot="alert-list"]');
      // The width of the list itself, whatever padding the story has.
      await root.evaluate((el, px) => { el.style.cssText = `position: absolute; left: 0; width: ${px}px`; }, width);
      await expect.poll(() => root.evaluate((el) => [...el.querySelectorAll<HTMLElement>('[data-slot="alert-list-actions"]')].map((actions) => {
        const row = actions.parentElement!.getBoundingClientRect();
        const text = actions.previousElementSibling!.getBoundingClientRect();
        const box = actions.getBoundingClientRect();
        const below = box.top >= text.bottom - 1;
        // Under the text: 4px clear of it for its focus outline, and 6px of the row's border, to half a pixel.
        return { below, clear: !below || (box.top - text.bottom >= 3.5 && row.bottom - box.bottom >= 5.5) };
      }))).toEqual([0, 1, 2].map(() => ({ below, clear: true })));
    });
  }

  test('AlertList keeps the longest times on one line', { tag: '@chromium-only' }, async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'chromium', 'Container checks run in the chromium project');
    const id = 'components-data-alertlist--mixed';
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto(`/iframe.html?id=${id}&viewMode=story`);
    await waitForStoryReady(page, id);
    const cell = page.locator('[data-slot="alert-list-duration"]').first();
    for (const text of ['resolved 23h 59m ago', 'acknowledged for 23h 59m', 'resolved 364d 23h ago']) {
      const slack = await cell.evaluate((el, words) => {
        el.textContent = words;
        const range = document.createRange();
        range.selectNodeContents(el);
        const lines = new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size;
        // A browser that sets the words a little wider must not wrap them either.
        el.style.whiteSpace = 'nowrap';
        const spare = el.getBoundingClientRect().width - range.getBoundingClientRect().width;
        el.style.whiteSpace = '';
        return { lines, roomy: spare >= 2 };
      }, text);
      expect(slack, text).toEqual({ lines: 1, roomy: true });
    }
  });

  test('AlertList counts its room in the text size', { tag: '@chromium-only' }, async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'chromium', 'Container checks run in the chromium project');
    const id = 'components-data-alertlist--mixed';
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto(`/iframe.html?id=${id}&viewMode=story`);
    await waitForStoryReady(page, id);
    const root = page.locator('[data-slot="alert-list"]');
    const grid = root.locator('[data-slot="alert-list-item"] > :first-child').first();
    await root.evaluate((el) => { el.style.width = '520px'; });
    // 520px holds four columns at 16px text and not at 20px.
    for (const [size, columns] of [['16px', /^(\S+ ){3}\S+$/], ['20px', /^\S+$/], ['16px', /^(\S+ ){3}\S+$/]] as const) {
      await page.evaluate((px) => { document.documentElement.style.fontSize = px; }, size);
      await expect(grid).toHaveCSS('grid-template-columns', columns);
    }
  });
});

/**
 * Controls that share a line share a height and a centre line
 * (docs/adr/0011-one-control-height-scale.md).
 *
 * Each `data-control-row` in the control-row stories is measured in this run and
 * compared against itself: every control in a line one border-box height and one
 * centre line, every label, badge or toggle beside them on that centre line, to
 * half a pixel — no baseline. `aligned` rows must produce no findings; `flagged`
 * rows, the sample applications' rows as they are written today, must produce
 * at least one, so the check cannot pass by measuring nothing. The measurements
 * are attached as JSON whatever the verdict: the numbers are data, and the
 * findings name each control and its height.
 */
test('Select is one width whatever is chosen', { tag: '@chromium-only' }, async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'chromium', 'Geometry checks run in the chromium project');
  const id = 'components-actions-forms-select--same-width-whatever-is-chosen';
  await page.goto(`/iframe.html?id=${id}&viewMode=story`);
  await waitForStoryReady(page, id);
  const widths = await page.locator('[data-slot="select-trigger"]').evaluateAll((triggers) => triggers.map((trigger) => Math.round(trigger.getBoundingClientRect().width)));
  expect(widths).toHaveLength(2);
  expect(widths[1]).toBe(widths[0]);
  // The longest option is whole.
  expect(await page.locator('[data-slot="select-value"]').last().evaluate((value) => value.scrollWidth - value.clientWidth)).toBe(0);
});

test.describe('Control rows', () => {
  for (const story of CONTROL_ROW_STORIES) {
    test(`${story} — one height and one centre line per row`, { tag: '@chromium-only' }, async ({ page }, testInfo) => {
      test.skip(testInfo.project.name !== 'chromium', 'Desktop rows are the chromium project');
      // The phone rows are measured at the width the owner reviews at, where
      // they wrap (ADR 0012): every line must still be one height and one centre.
      if (PHONE_STORIES.includes(story)) await page.setViewportSize({ width: 390, height: 844 });
      await page.goto(`/iframe.html?id=${story}&viewMode=story`);
      await waitForStoryReady(page, story);
      const rows = await measureControlRows(page);
      await testInfo.attach('control-rows.json', { body: JSON.stringify(rows, null, 2), contentType: 'application/json' });
      expect(rows.length, 'the story renders rows to measure').toBeGreaterThan(0);
      for (const row of rows) {
        if (row.expect !== 'flagged') expect.soft(row.findings, row.name).toEqual([]);
        else expect.soft(row.findings.length, `${row.name} is a known misalignment and must be flagged`).toBeGreaterThan(0);
      }
    });
  }
});

test.describe('Tab strips', () => {
  // A wrapping row sizes its items by their content, so it is where a strip would push its box wider.
  for (const story of ['default', 'controlled', 'underline', 'editor']) {
    test(`${story} scrolls in a narrow wrapping row, and does not widen it`, { tag: '@chromium-only' }, async ({ page }) => {
      const id = `components-navigation-tabs--${story}`;
      await page.goto(`/iframe.html?id=${id}&viewMode=story`);
      await waitForStoryReady(page, id);
      const found = await page.locator('[data-slot="tabs-list"]').first().evaluate((strip) => {
        const tabs = strip.closest('[data-slot="tabs"]')!;
        const row = document.createElement('div');
        row.style.cssText = 'display:flex;flex-wrap:wrap;width:150px';
        tabs.replaceWith(row);
        row.append(tabs);
        return { tabs: tabs.getBoundingClientRect().width, scrolls: strip.scrollWidth > strip.clientWidth, overflow: getComputedStyle(strip).overflowX };
      });
      expect(found.tabs).toBeLessThanOrEqual(150);
      expect(found).toMatchObject({ scrolls: true, overflow: 'auto' });
    });
  }
});

test('A Stack keeps wide content inside a narrow pane', { tag: '@chromium-only' }, async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'chromium', 'Geometry checks run in the chromium project');
  const id = 'foundations-stack--wide-content-in-a-narrow-pane';
  await page.goto(`/iframe.html?id=${id}&viewMode=story`);
  await waitForStoryReady(page, id);
  const past = await page.getByTestId('pane').evaluate((pane) => {
    const edge = pane.getBoundingClientRect().right;
    return ['table-container', 'empty-state', 'tabs'].map((slot) => {
      const item = pane.querySelector(`[data-slot="${slot}"]`);
      return item ? Math.max(0, Math.round(item.getBoundingClientRect().right - edge)) : `no ${slot}`;
    });
  });
  expect(past).toEqual([0, 0, 0]);
});

test.describe('Page shells', () => {
  // The footer waits below the shell's edge. A page's own script, or a page in a
  // frame, that scrolled something into view would bring it up and leave it there.
  test('nothing in a page scrolls AppShell itself', { tag: '@chromium-only' }, async ({ page }) => {
    const id = 'components-layout-appshell--footer-with-options';
    await page.goto(`/iframe.html?id=${id}&viewMode=story`);
    await waitForStoryReady(page, id);
    // The story opens with the index showing, and the footer with it.
    await page.keyboard.press('Escape');
    const footer = page.locator('[data-slot="app-shell-bar"]');
    await expect(footer).toBeHidden();
    const moved = await page.locator('[data-slot="app-shell"]').evaluate((shell) => {
      for (const one of shell.querySelectorAll('*')) {
        one.scrollIntoView({ behavior: 'instant', block: 'start' });
        if (shell.scrollTop > 0) return shell.scrollTop;
      }
      return 0;
    });
    expect(moved).toBe(0);
  });
});

/** The dock of an `AppShell` is under the edge until it is reached for, which only a browser can tell. */
test('TimeRangePicker keeps every preset inside a narrow pane', { tag: '@chromium-only' }, async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'chromium', 'Geometry checks run in the chromium project');
  const id = 'components-data-timerangepicker--in-a-sidebar';
  await page.goto(`/iframe.html?id=${id}&viewMode=story`);
  await waitForStoryReady(page, id);
  const { past, clipped } = await page.getByTestId('pane').evaluate((pane) => {
    const edge = pane.getBoundingClientRect().right;
    const presets = [...pane.querySelectorAll('[data-slot="time-range-presets"] > button')];
    return {
      past: Math.max(0, Math.round(presets.at(-1)!.getBoundingClientRect().right - edge)),
      clipped: presets.filter((preset) => preset.scrollWidth > preset.clientWidth).length,
    };
  });
  expect(past).toBe(0);
  expect(clipped).toBe(0);
});

test('Menu gives focus back when it was opened again before it had closed', { tag: '@chromium-only' }, async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'chromium', 'Focus checks run in the chromium project');
  const id = 'components-overlays-menu--actions';
  await page.goto(`/iframe.html?id=${id}&viewMode=story`);
  await waitForStoryReady(page, id);
  // The exit is as long as it is for a reader, or there is no time to open it again.
  await page.addStyleTag({ content: '[data-slot="menu"] { transition: opacity 300ms !important; } [data-slot="menu"][data-ending-style] { opacity: 0; }' });
  const opener = page.getByRole('button', { name: 'Actions' });
  await opener.press('ArrowDown');
  await expect(page.getByRole('menuitem').first()).toBeFocused();
  await page.keyboard.press('Tab');
  await opener.press('ArrowDown');
  await expect(page.getByRole('menuitem').first()).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('menu')).toHaveCount(0);
  await expect(opener).toBeFocused();
});

test('Popover gives focus back when it was opened again before it had closed', { tag: '@chromium-only' }, async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'chromium', 'Focus checks run in the chromium project');
  const id = 'components-overlays-popover--interactive';
  await page.goto(`/iframe.html?id=${id}&viewMode=story`);
  await waitForStoryReady(page, id);
  await page.addStyleTag({ content: '[data-slot="popover"] { transition: opacity 300ms !important; } [data-slot="popover"][data-ending-style] { opacity: 0; }' });
  const opener = page.getByRole('button', { name: 'What is a Level?' });
  const close = page.locator('[data-slot="popover-close"]');
  const at = (await opener.boundingBox())!;
  await opener.press('Enter');
  await expect(close).toBeFocused();
  const opened = () => page.getByRole('dialog').evaluate((popup) => Promise.all(popup.getAnimations().map(({ finished }) => finished)));
  await opened();
  await page.keyboard.press('Tab');
  // By a press: Base UI then gives focus to the popup that it has taken off the page.
  await page.mouse.click(at.x + at.width / 2, at.y + at.height / 2);
  await expect(close).toBeFocused();
  await opened();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(opener).toBeFocused();
});

for (const [when, isReopened] of [['', false], [' after it was opened again and an item chosen', true]] as const) test(`Menu does not take focus back from a Tab that leaves the page${when}`, { tag: '@chromium-only' }, async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'chromium', 'Focus checks run in the chromium project');
  const id = 'components-overlays-menu--actions';
  await page.goto(`/iframe.html?id=${id}&viewMode=story`);
  await waitForStoryReady(page, id);
  await page.addStyleTag({ content: '[data-slot="menu"] { transition: opacity 300ms !important; } [data-slot="menu"][data-ending-style] { opacity: 0; }' });
  const opener = page.getByRole('button', { name: 'Actions' });
  await opener.press('ArrowDown');
  await expect(page.getByRole('menuitem').first()).toBeFocused();
  await page.keyboard.press('Tab');
  if (isReopened) {
    await opener.press('ArrowDown');
    await expect(page.getByRole('menuitem').first()).toBeFocused();
    await page.keyboard.press('Enter');
  }
  // A browser without a window has nothing past the last stop and goes round to the first. With one, focus is off the page.
  await page.evaluate(() => (document.activeElement as HTMLElement).blur());
  await expect(page.getByRole('menu')).toHaveCount(0);
  await page.waitForTimeout(200);
  await expect(opener).not.toBeFocused();
});

test.describe('Dock', () => {
  const id = 'components-layout-appshell--dock';

  test('rises to the pointer and to Tab, goes on Escape, and gives focus back', { tag: '@chromium-only' }, async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'chromium', 'Only a wide screen with a mouse has a dock');
    await page.goto(`/iframe.html?id=${id}&viewMode=story`);
    await waitForStoryReady(page, id);
    const link = page.locator('[data-slot="app-shell-dock"] a').first();
    const inView = () => link.evaluate((one) => one.getBoundingClientRect().bottom <= window.innerHeight);
    const { width, height } = page.viewportSize()!;
    await expect(page.locator('[data-slot="app-shell-corner"]')).toBeHidden();
    expect(await inView()).toBe(false);
    await page.mouse.move(width / 2, height - 4);
    await expect.poll(inView).toBe(true);
    // Off the handle and along the gap under the dock, it stays.
    const at = (await link.boundingBox())!;
    await page.mouse.move(at.x + 10, height - 4, { steps: 8 });
    await page.mouse.move(at.x + 10, at.y + 10, { steps: 4 });
    expect(await inView()).toBe(true);
    await page.keyboard.press('Escape');
    await expect(link).toBeHidden();
    await page.mouse.move(20, 20);
    await expect.poll(inView).toBe(false);
    await link.focus();
    await expect.poll(inView).toBe(true);
    await page.getByRole('button', { name: 'Works menu' }).last().press('Enter');
    await expect(page.locator('[data-slot="app-shell-corner"]')).toHaveAttribute('aria-expanded', 'true');
    await page.keyboard.press('Escape');
    await expect(page.locator('[data-slot="app-shell-dock"] button')).toBeFocused();
  });
});

test('LogViewer keeps focus when the line that has it is scrolled away', { tag: '@chromium-only' }, async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'chromium', 'Focus checks run in the chromium project');
  const id = 'components-data-logviewer--large';
  await page.goto(`/iframe.html?id=${id}&viewMode=story`);
  await waitForStoryReady(page, id);
  const box = page.locator('[data-slot="log-viewer-scroll"]');
  await box.getByRole('button').last().press('Home');
  const first = box.locator('[aria-posinset="1"] button').first();
  await expect(first).toBeFocused();
  await box.evaluate((element) => { element.scrollTop = element.scrollHeight / 2; });
  await expect(first).toHaveCount(0);
  await expect(box).toBeFocused();
  // It stays where it was scrolled to, and the next key goes on from the line.
  expect(await box.evaluate((element) => element.scrollTop)).toBeGreaterThan(1000);
  await page.keyboard.press('ArrowDown');
  const second = box.locator('[aria-posinset="2"] button').first();
  await expect(second).toBeFocused();
  // Away and back again: the line is drawn, and `Tab` still leaves the list rather than going to it.
  await box.evaluate((element) => { element.scrollTop = element.scrollHeight / 2; });
  await expect(box).toBeFocused();
  await box.evaluate((element) => { element.scrollTop = 0; });
  await expect(second).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(box.locator(':focus')).toHaveCount(0);
  await expect(box).not.toBeFocused();
});

/**
 * A control in error has a red border, so its focus ring is red and joins it:
 * one outline, not a blue ring round a red border. Reached with `Tab`, and read
 * from the resolved style, so an override that brings the blue back is caught.
 */
test('StatCard keeps a long name inside its edge', { tag: '@chromium-only' }, async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'chromium', 'Geometry checks run in the chromium project');
  const id = 'components-data-statcard--long-name';
  await page.goto(`/iframe.html?id=${id}&viewMode=story`);
  await waitForStoryReady(page, id);
  const past = await page.locator('[data-slot="stat-card"]').evaluate((card) => {
    const text = document.createRange();
    text.selectNodeContents(card.querySelector('[data-slot="statcard-label"]')!);
    return Math.max(0, Math.round(text.getBoundingClientRect().right - card.getBoundingClientRect().right));
  });
  expect(past).toBe(0);
});

test.describe('Focus on a control in error', () => {
  for (const story of [
    'components-actions-forms-input--input-with-error',
    'components-actions-forms-checkbox--with-error',
    'components-actions-forms-switch--with-error',
    'components-actions-forms-radiogroup--with-error',
  ]) {
    test(`${story} — one red outline`, { tag: '@chromium-only' }, async ({ page }, testInfo) => {
      test.skip(testInfo.project.name !== 'chromium', 'One browser is enough for a colour');
      await page.goto(`/iframe.html?id=${story}&viewMode=story`);
      await waitForStoryReady(page, story);
      const invalid = page.locator('[data-invalid]:focus-visible, [aria-invalid="true"]:focus-visible');
      for (let press = 0; press < 40 && !(await invalid.count()); press += 1) await page.keyboard.press('Tab');
      await expect(invalid.first()).toBeVisible();
      await expect
        .poll(() => invalid.first().evaluate((element) => {
          const style = getComputedStyle(element);
          return { sameColour: style.outlineColor === style.borderTopColor, offset: style.outlineOffset, style: style.outlineStyle };
        }))
        .toEqual({ sameColour: true, offset: '0px', style: 'solid' });
    });
  }
});

/**
 * Forced colours (Windows High Contrast) replace every background that is not a
 * system colour, so a state drawn only as a fill vanishes. Each mark is compared
 * with what it sits on, in this run: the same colour means it cannot be seen.
 */
test.describe('Forced colours', () => {
  // `story`, not `id`: the edge gate counts every `id:` in this file as a visual case.
  const MARKS = [
    { story: 'components-actions-forms-switch--all-states', mark: '[data-slot="switch-thumb"]', count: 7 },
    { story: 'components-actions-forms-radiogroup--all-states', mark: '[data-slot="radio-indicator"]', count: 4 },
    { story: 'components-feedback-progress--accents', mark: '[data-slot="progress-indicator"]', count: 1 },
    { story: 'components-actions-forms-segmentedcontrol--default', mark: '[data-slot="segmented-control"] [role="radio"][data-checked]', count: 1 },
  ];
  for (const { story, mark, count } of MARKS) {
    test(`${story} — every mark can be told from its ground`, { tag: '@chromium-only' }, async ({ page }) => {
      await page.emulateMedia({ forcedColors: 'active' });
      await page.goto(`/iframe.html?id=${story}&viewMode=story`);
      await waitForStoryReady(page, story);
      const drawn = await page.locator(mark).evaluateAll((marks) =>
        marks.map((el) => {
          // The ground is the nearest ancestor that paints one: a transparent parent shows what is behind it.
          let behind = el.parentElement!;
          while (/^rgba.*, 0\)$/.test(getComputedStyle(behind).backgroundColor)) behind = behind.parentElement!;
          return { mark: getComputedStyle(el).backgroundColor, ground: getComputedStyle(behind).backgroundColor };
        }),
      );
      expect(drawn.length, 'the story draws marks to measure').toBeGreaterThanOrEqual(count);
      for (const { mark: fill, ground } of drawn) {
        expect.soft(fill, 'the mark paints something').not.toMatch(/^rgba.*, 0\)$/);
        expect.soft(fill).not.toBe(ground);
      }
    });
  }

  test('a switch that is on has a different track from one that is off', { tag: '@chromium-only' }, async ({ page }) => {
    const story = 'components-actions-forms-switch--all-states';
    await page.emulateMedia({ forcedColors: 'active' });
    await page.goto(`/iframe.html?id=${story}&viewMode=story`);
    await waitForStoryReady(page, story);
    const track = (name: string) =>
      page.getByRole('switch', { name, exact: true }).evaluate((el) => getComputedStyle(el).backgroundColor);
    expect(await track('On')).not.toBe(await track('Off'));
  });
});
