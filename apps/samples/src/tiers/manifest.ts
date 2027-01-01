/**
 * The tiers, and which tier each component of the design system, and of the packages beside it, sits on.
 *
 * Atomic Design's five tiers, with tokens added underneath because here they
 * are a real layer (a Level is nothing but token values). The test for a tier
 * is what a thing is allowed to know:
 *
 * - a token knows a role, not a component;
 * - an atom knows tokens, and nothing about the product;
 * - a molecule knows a few atoms and has one job;
 * - an organism knows a section of a screen and may hold state;
 * - a template knows where organisms go, and no content;
 * - a page is a template with real content in it.
 *
 * Every name is checked against the packages' exports by the type below, so a
 * component that is renamed or removed fails `pnpm typecheck` here.
 */
type Exported =
  | keyof typeof import('@umbound/design-system')
  | keyof typeof import('@umbound/design-system-report')
  | keyof typeof import('@umbound/design-system-site-kit');

export const TIERS = [
  {
    id: 'tokens',
    title: 'Tokens',
    knows: 'A role, never a component.',
    rule: 'Named for what it is for (surface.raised), not what it looks like.',
  },
  {
    id: 'atoms',
    title: 'Atoms',
    knows: 'Tokens. Nothing about the product.',
    rule: 'Cannot be split further and still be useful.',
  },
  {
    id: 'molecules',
    title: 'Molecules',
    knows: 'A few atoms, and one job.',
    rule: 'The first tier you can name by what it does.',
  },
  {
    id: 'organisms',
    title: 'Organisms',
    knows: 'A section of a screen. May hold state.',
    rule: 'Could be lifted onto another page and still make sense.',
  },
  {
    id: 'templates',
    title: 'Templates',
    knows: 'Where organisms go. No content.',
    rule: 'Still reads correctly with every word replaced by a grey bar.',
  },
  {
    id: 'pages',
    title: 'Pages',
    knows: 'Everything: real content in a template.',
    rule: 'The only tier a user ever sees, and the only one worth judging blind.',
  },
] as const;

export type TierId = (typeof TIERS)[number]['id'];

export const COMPONENT_TIERS = {
  atoms: [
    'Button', 'InlineAction', 'Badge', 'Tag', 'Avatar', 'Input', 'TextArea', 'Select', 'Checkbox', 'Switch', 'Radio',
    'Spinner', 'Skeleton', 'Progress', 'Divider', 'NerdIcon', 'Glyph', 'Swatch', 'StatusMark',
    'DeltaValue', 'ChangeCount', 'Link', 'SiteLink', 'Tooltip', 'Legend',
    'GeneratedBackground',
  ],
  molecules: [
    'ButtonGroup', 'Card', 'StatCard', 'NoteBlock', 'TLDR', 'Fieldset', 'RadioGroup', 'ErrorSummary', 'Pagination',
    'Tabs', 'Menu', 'Popover', 'EmptyState', 'SwatchGroup', 'VerdictBand', 'ProvenanceStrip', 'ChangeBar', 'PageTitle',
    'PageHeader', 'SiteNavItem', 'SegmentedControl', 'Feature', 'PricingTier', 'Table',
  ],
  organisms: [
    'DataTable', 'Modal', 'AlertDialog', 'Drawer', 'SiteHeader', 'SiteNav', 'MobileNav',
    'SiteFooter', 'Hero', 'FeatureGrid', 'PricingGrid', 'CTASection', 'DiffView', 'KeyedDiff', 'ChangeIndex',
    'ReportSection',
  ],
  templates: ['AppShell', 'ReportDocument', 'StatusPage', 'SectionContainer'],
  pages: ['ReviewReportPage', 'NotFoundPage', 'ServerErrorPage'],
} as const satisfies Record<Exclude<TierId, 'tokens'>, readonly Exported[]>;
