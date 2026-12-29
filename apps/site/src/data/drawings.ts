/**
 * A small drawing of every component in the catalogue. `Thumbnail` paints them.
 *
 * Each is a drawing and not a render: at this size a real component is unreadable, and what tells two
 * apart is their shape. So each is a few strokes in the system's own roles, and follows the theme.
 *
 * One entry per catalogue name, on a 104 by 78 grid. Each value is SVG path data for one kind of
 * mark. Marks are painted in the order they are listed here, so a `box` covers a `tint`, and `onFill`
 * is a word on a filled button. When a component changes shape, change its drawing.
 */

/** In the order they are painted. */
export const MARKS = {
  fill: 'fill-edge-default stroke-none',
  tint: 'fill-edge-default stroke-none opacity-40',
  dashed: 'fill-none stroke-edge-default [stroke-width:1.5] [stroke-dasharray:3_3]',
  box: 'fill-surface-raised stroke-edge-strong [stroke-width:1.5]',
  shade: 'fill-edge-default stroke-none opacity-25',
  inkFill: 'fill-content-primary stroke-none',
  line: 'fill-none stroke-edge-default [stroke-width:1.5]',
  /** Words, as a thick stroke. */
  text: 'fill-none stroke-edge-default [stroke-width:3]',
  /** Words that name something. */
  name: 'fill-none stroke-content-primary [stroke-width:4]',
  title: 'fill-none stroke-content-primary [stroke-width:7]',
  icon: 'fill-none stroke-content-primary [stroke-width:2]',
  accent: 'fill-none stroke-accent-primary [stroke-width:2.5]',
  accentFill: 'fill-accent-primary stroke-none',
  secondary: 'fill-none stroke-accent-secondary [stroke-width:2.5]',
  secondaryFill: 'fill-accent-secondary stroke-none',
  success: 'fill-none stroke-intent-success [stroke-width:2.5]',
  successFill: 'fill-intent-success stroke-none',
  warning: 'fill-none stroke-intent-warning [stroke-width:2.5]',
  warningFill: 'fill-intent-warning stroke-none',
  danger: 'fill-none stroke-intent-danger [stroke-width:2.5]',
  dangerFill: 'fill-intent-danger stroke-none',
  onFill: 'fill-none stroke-surface-raised [stroke-width:3]',
} as const;

export type Mark = keyof typeof MARKS;
export type Drawing = Partial<Record<Mark, string>>;

const boxes = (...rects: [x: number, y: number, width: number, height: number][]) => rects.map(([x, y, w, h]) => `M${x} ${y}h${w}v${h}h${-w}z`).join('');
/** The rim of a circle with a gap between one group and the next. */
const RIM = 'M52 8A31 31 0 0 1 81 28M83 36A31 31 0 0 1 58 69.5M50 70A31 31 0 0 1 21 42M21.5 34A31 31 0 0 1 45 8.8';
/** The dashed frame every docs figure has, with its title in the top edge. */
const FIGURE = { dashed: 'M38 12H8V68H96V12H66', accent: 'M43 12H61' };

export const DRAWINGS: Readonly<Record<string, Drawing>> = {
  // Foundations
  AsciiGauge: { line: 'M14 31H10V47H14M76 31H80V47H76', accentFill: boxes([17, 34, 9, 10], [28, 34, 9, 10], [39, 34, 9, 10]), tint: boxes([50, 34, 9, 10], [61, 34, 9, 10]), name: 'M85 39H97' },
  'Control Rows': { box: boxes([8, 10, 34, 13], [46, 10, 26, 13], [8, 33, 20, 13], [32, 33, 20, 13], [56, 33, 40, 13], [32, 56, 64, 13]), accentFill: boxes([76, 10, 20, 13], [8, 56, 20, 13]), text: 'M13 16.5H30M51 16.5H64M13 39.5H23M37 39.5H47M61 39.5H82M37 62.5H70', onFill: 'M81 16.5H91M13 62.5H23' },
  FieldAction: { name: 'M8 22H28', box: boxes([8, 29, 56, 20]), accentFill: boxes([68, 29, 28, 20]), text: 'M15 39H42M8 58H46', onFill: 'M75 39H89' },
  Inline: { box: boxes([6, 31, 34, 16], [70, 31, 12, 16], [86, 31, 12, 16]), accentFill: boxes([44, 31, 22, 16]), text: 'M11 39H28M74 39H78M90 39H94', onFill: 'M50 39H60' },
  'Semantic Tokens': { accentFill: boxes([10, 10, 16, 16]), successFill: boxes([10, 31, 16, 16]), warningFill: boxes([10, 52, 16, 16]), secondaryFill: boxes([56, 10, 16, 16]), dangerFill: boxes([56, 31, 16, 16]), fill: boxes([56, 52, 16, 16]), text: 'M31 18H48M31 39H46M31 60H50M77 18H94M77 39H92M77 60H90' },
  Stack: { name: 'M24 11H40M24 37H46', box: boxes([24, 16, 56, 13], [24, 42, 56, 13]), text: 'M29 22.5H56', accentFill: boxes([54, 60, 26, 12]), onFill: 'M60 66H74' },
  Swatch: { accentFill: boxes([12, 24, 30, 30]), name: 'M50 33H88', text: 'M50 45H78' },
  TelemetryGauge: { box: boxes([6, 28, 92, 22]), successFill: boxes([10, 32, 24, 14], [61, 35, 16, 8]), onFill: 'M15 39H29', name: 'M39 39H52', line: 'M60 33H57V45H60M90 33H93V45H90', shade: boxes([79, 35, 10, 8]) },
  'Theme Ladder': { inkFill: boxes([8, 8, 42, 62]), box: boxes([54, 8, 42, 62]), onFill: 'M14 19H34M14 29H42M14 36H36', name: 'M60 19H80', text: 'M60 29H88M60 36H82', accentFill: boxes([14, 48, 18, 12], [60, 48, 18, 12]) },
  TickerTape: { box: boxes([6, 28, 92, 22]), name: 'M12 39H27', accentFill: boxes([32, 36, 5, 6]), shade: boxes([40, 36, 5, 6], [48, 36, 5, 6]), text: 'M58 39H77', line: 'M83 28V50M88 34L94 39L88 44Z' },
  Toolbar: { box: boxes([6, 31, 28, 16], [37, 31, 14, 16], [60, 31, 16, 16]), accentFill: boxes([79, 31, 19, 16]), text: 'M11 39H25M41 39H47M64 39H72', onFill: 'M84 39H93' },
  'Type Roles': { title: 'M8 15H60', line: 'M8 25H96M8 42H96M8 62H96', name: 'M8 34H48', text: 'M8 49H80M8 56H62M8 69H34' },

  // Components / Actions & Forms
  A11ySettings: { name: 'M8 17H26M8 39H30M8 61H24', box: boxes([42, 10, 54, 14], [54, 32, 42, 14], [54, 54, 42, 14]), inkFill: boxes([42, 10, 18, 14], [54, 32, 14, 14], [54, 54, 14, 14]), text: 'M65 17H74M82 17H91M73 39H79M86 39H92M73 61H79M86 61H92' },
  Button: { accentFill: boxes([22, 27, 60, 24]), onFill: 'M36 39H68' },
  'Button Group': { box: boxes([6, 30, 28, 18], [38, 30, 28, 18]), name: 'M12 39H28M44 39H60', accentFill: boxes([70, 30, 28, 18]), onFill: 'M76 39H92' },
  Checkbox: { box: boxes([14, 29, 20, 20]), accent: 'M18 39L23 44L30 34', name: 'M42 39H88' },
  ErrorSummary: { box: boxes([8, 10, 88, 58]), name: 'M16 22H58', danger: `${boxes([8, 10, 88, 58])}M16 36H64M16 47H52M16 58H60` },
  Fieldset: { name: 'M10 12H40', box: boxes([10, 22, 12, 12], [10, 40, 12, 12], [10, 58, 12, 12]), accentFill: boxes([10, 22, 12, 12]), onFill: 'M12.5 28L15 30.5L19.5 25.5', text: 'M30 28H64M30 46H78M30 64H58' },
  InlineAction: { text: 'M8 28H96M8 40H30M66 40H96M8 54H48', accent: 'M36 39H60M36 45H60' },
  Input: { name: 'M12 20H42', box: boxes([12, 28, 80, 21]), text: 'M19 38.5H52M12 58H62' },
  RadioGroup: { name: 'M10 12H46', box: boxes([10, 22, 12, 12], [10, 40, 12, 12], [10, 58, 12, 12]), accentFill: boxes([13, 43, 6, 6]), text: 'M30 28H56M30 46H70M30 64H60' },
  SegmentedControl: { box: boxes([8, 29, 88, 20]), inkFill: boxes([8, 29, 30, 20]), onFill: 'M15 39H31', line: 'M67 29V49', text: 'M46 39H60M75 39H89' },
  Select: { name: 'M12 20H46M19 38.5H54', box: boxes([12, 28, 80, 21]), line: 'M78 36L82.5 41L87 36', text: 'M12 58H50' },
  Switch: { box: boxes([12, 29, 38, 20]), accentFill: boxes([31, 32, 16, 14]), name: 'M58 39H92' },

  // Components / Content
  Avatar: { box: boxes([33, 20, 38, 38]), accent: 'M41 47V31H49V47M41 40H49M55 31H61V38H63V47H55ZM55 38H62' },
  Badge: { box: boxes([24, 28, 56, 22]), accent: `${boxes([24, 28, 56, 22])}M35 39H69` },
  Card: { box: boxes([14, 8, 76, 62]), accent: boxes([21, 14, 20, 9]), name: 'M21 33H56', text: 'M21 42H82M21 49H64', accentFill: boxes([21, 55, 24, 10]) },
  NoteBlock: { box: boxes([8, 18, 88, 42]), accent: `${boxes([8, 18, 88, 42])}M15 30A4 4 0 1 0 23 30A4 4 0 1 0 15 30M29 30H50`, text: 'M16 42H86M16 51H68' },
  TLDR: { box: boxes([8, 18, 88, 42]), secondary: `${boxes([8, 18, 88, 42])}M21 24L16 31H22L18 37M29 30H48`, text: 'M16 45H86M16 53H60' },
  Tag: { secondaryFill: boxes([22, 28, 60, 22]), onFill: 'M34 39H70' },

  // Components / Feedback
  EmptyState: { box: boxes([10, 8, 84, 62]), line: 'M46 21A5 5 0 1 0 56 21A5 5 0 1 0 46 21M55 25L59 29', name: 'M36 38H68', text: 'M26 46H78', accentFill: boxes([28, 54, 22, 10], [54, 54, 22, 10]) },
  FreshnessIndicator: { successFill: boxes([14, 26, 8, 8]), text: 'M28 30H54M60 30H80', warningFill: boxes([14, 45, 8, 8]), warning: 'M28 49H54M60 49H90' },
  NotFoundPage: { line: 'M8 17H96', name: 'M8 10H26M34 51H70', box: boxes([16, 23, 72, 47]), text: 'M36 30V37H43M43 30V43M49 30H56V43H49ZM62 30V37H69M69 30V43', accentFill: boxes([41, 57, 22, 9]) },
  Progress: { name: 'M12 27H48', text: 'M80 27H92', box: boxes([12, 36, 80, 13]), accentFill: boxes([12, 36, 54, 13]) },
  ResourceState: { box: boxes([8, 8, 88, 18], [8, 30, 88, 18], [8, 52, 88, 18]), shade: boxes([13, 13, 60, 8]), danger: 'M15 39H52', warning: 'M15 61H46', text: 'M68 39H88M68 61H88' },
  ServerErrorPage: { box: boxes([10, 10, 84, 58]), text: 'M43 20H36V26H43V33H36M49 20H56V33H49ZM62 20H69V33H62Z', name: 'M30 43H74', accentFill: boxes([40, 52, 24, 10]) },
  StatusPage: { box: boxes([10, 10, 84, 58]), text: 'M43 20H36V26H43V33H36M49 20H56V33H49ZM62 20H69V33H62M63 26H69M28 48H76', name: 'M26 41H78', accentFill: boxes([38, 54, 28, 9]) },
  SeverityBadge: { box: boxes([8, 21, 26, 15], [39, 21, 26, 15], [70, 21, 26, 15]), text: 'M14 28.5H28M45 28.5H59', accent: `${boxes([70, 21, 26, 15])}M77 28.5H89`, warningFill: boxes([8, 42, 26, 15]), dangerFill: boxes([39, 42, 26, 15], [70, 42, 26, 15]), onFill: 'M14 49.5H28M45 49.5H59M76 49.5H90' },
  Skeleton: { tint: boxes([10, 10, 50, 9], [10, 25, 84, 6], [10, 35, 62, 6], [10, 48, 84, 20]) },
  Spinner: { box: boxes([37, 24, 30, 30]), accentFill: boxes([52, 24, 15, 15]) },
  Toast: { box: boxes([22, 8, 74, 18], [22, 30, 74, 18], [22, 52, 74, 18]), danger: boxes([22, 8, 74, 18]), warning: boxes([22, 30, 74, 18]), success: boxes([22, 52, 74, 18]), name: 'M28 14H52M28 36H48M28 58H54', text: 'M28 21H66M28 43H72M28 65H62', line: 'M86 13L91 18M91 13L86 18M86 35L91 40M91 35L86 40M86 57L91 62M91 57L86 62' },
  WorkingLine: { accentFill: boxes([13, 11, 6, 6]), line: boxes([10, 11, 9, 9]), text: 'M26 15H64M74 15H86M26 47H62M72 47H86', warningFill: boxes([10, 27, 8, 8]), warning: 'M26 31H76', success: 'M10 47L13.5 51L19 43', dangerFill: boxes([10, 59, 8, 8]), danger: 'M26 63H82' },

  // Components / Overlays
  A11yMenu: { box: boxes([82, 6, 14, 14], [18, 24, 78, 46], [58, 42, 32, 9], [58, 56, 32, 9]), line: 'M89 11V16M85.5 11.5H92.5M89 14L87 18M89 14L91 18M18 37H96', name: 'M25 31H50', text: 'M25 46.5H44M25 60.5H48', inkFill: boxes([58, 42, 11, 9], [58, 56, 11, 9]) },
  AlertDialog: { tint: boxes([6, 6, 92, 66]), box: boxes([18, 16, 68, 46], [40, 51, 18, 8]), name: 'M25 24H54', line: 'M18 31H86M18 47H86', text: 'M25 39H72', danger: boxes([62, 51, 18, 8]) },
  Drawer: { tint: boxes([8, 8, 88, 62]), box: boxes([50, 8, 46, 62], [76, 59, 14, 8]), name: 'M57 16H76', line: 'M50 23H96M50 56H96M86 13L91 18M91 13L86 18', text: 'M57 32H84M57 40H78M57 48H88' },
  Menu: { box: boxes([20, 8, 32, 13], [20, 25, 58, 45]), name: 'M27 14.5H45', accent: boxes([20, 25, 58, 45]), text: 'M27 33H54M27 41H60M27 49H50', line: 'M20 55H78', danger: 'M27 62.5H50' },
  Modal: { tint: boxes([6, 6, 92, 66]), box: boxes([18, 16, 68, 46], [64, 52, 16, 7]), name: 'M25 24H54', line: 'M18 31H86M18 48H86M74 16V31M77.5 21L82.5 26M82.5 21L77.5 26', text: 'M25 38H76M25 44H58' },
  Popover: { box: boxes([14, 7, 32, 13], [14, 24, 76, 46]), name: 'M21 13.5H39M21 32H46', line: 'M14 39H90M79 29L84 34M84 29L79 34', text: 'M21 47H80M21 54H62', accent: 'M21 62H48' },
  Tooltip: { box: boxes([20, 16, 64, 18], [43, 42, 18, 18]), name: 'M29 25H75', line: 'M48 48H56M48 51.5H56M48 55H53' },

  // Components / Navigation
  MobileNav: { tint: boxes([56, 8, 40, 62]), box: boxes([8, 8, 48, 62]), name: 'M14 16H32', line: 'M8 24H56M46 13L51 18M51 13L46 18', shade: boxes([8, 29, 48, 11]), accentFill: boxes([8, 29, 3, 11]), accent: 'M16 34.5H34', text: 'M16 47H40M16 58H36' },
  Pagination: { box: boxes([6, 30, 28, 18], [42, 30, 20, 18]), text: 'M12 39H28', name: 'M47 39H57', secondaryFill: boxes([70, 30, 28, 18]), onFill: 'M77 39H91' },
  SiteFooter: { tint: boxes([16, 14, 44, 7], [16, 27, 68, 4], [16, 35, 54, 4]), line: boxes([8, 6, 88, 66]), box: boxes([8, 54, 88, 18]), text: 'M15 63H44M72 63H89' },
  SiteHeader: { tint: boxes([16, 36, 44, 7], [16, 49, 68, 4], [16, 57, 54, 4]), line: boxes([8, 6, 88, 66]), box: boxes([8, 6, 88, 18], [72, 10, 19, 10]), name: 'M15 15H36', text: 'M77 15H86' },
  SiteNav: { accent: 'M10 33H30M10 42H30', text: 'M42 33H62M74 33H94', line: 'M4 50H100' },
  Tabs: { box: boxes([8, 14, 88, 50]), line: 'M8 31H96', accentFill: boxes([8, 14, 28, 17]), onFill: 'M14 22.5H30', text: 'M42 22.5H60M68 22.5H86M16 43H80M16 52H62' },

  // Components / Layout
  AppShell: { box: boxes([8, 8, 88, 62]), line: 'M8 20H96M30 20V70', name: 'M13 14H34', accentFill: boxes([78, 11, 14, 6]), accent: 'M13 28H25', text: 'M13 37H26M13 46H23M13 55H25', shade: boxes([35, 25, 56, 16], [35, 46, 26, 19], [65, 46, 26, 19]) },
  Divider: { tint: boxes([8, 12, 88, 5], [8, 22, 60, 5], [8, 51, 88, 5], [8, 61, 70, 5]), icon: 'M8 39H96' },
  GeneratedBackground: { line: 'M0 10C24 -2 44 22 104 6M0 20C26 8 46 34 104 16M0 30C28 18 48 46 104 26M0 40C28 30 50 58 104 37M0 50C28 42 52 68 104 48M0 60C28 54 54 76 104 59M0 70C28 66 54 84 104 69', title: 'M16 33H62', name: 'M16 46H78' },
  IndexShell: { box: boxes([8, 8, 88, 62], [77, 11, 15, 6]), line: 'M8 20H96M20 8V20M11 12H17M11 16H17M14 26H90M14 35H90M14 44H90M14 53H90M14 62H90M14 26V70M90 26V70M40 26V70', name: 'M25 14H46M18 30.5H32M45 30.5H62', text: 'M18 39.5H30M45 39.5H76M18 48.5H33M45 48.5H68M18 57.5H29M45 57.5H80M18 66H31M45 66H70' },
  PageHeader: { box: boxes([8, 18, 88, 42]), title: 'M17 34H64', text: 'M17 48H78' },
  PageTitle: { title: 'M12 34H82', line: 'M12 46H92' },
  SectionContainer: { dashed: boxes([24, 8, 56, 62]), line: 'M4 39H20M9 35L4 39L9 43M84 39H100M95 35L100 39L95 43', name: 'M31 19H56', text: 'M31 30H73M31 38H66M31 46H73M31 54H58' },

  // Components / Icons
  Icons: { icon: 'M12 17H24M19 12L24 17L19 22M35 17L40 22L48 12M59 12L69 22M69 12L59 22M86 11V23M80 17H92M12 38A5 5 0 1 0 22 38A5 5 0 1 0 12 38M21 42L25 46M43 32L37 40H45L40 47M58 34H63L65 37H72V46H58ZM80 46V40M86 46V32M92 46V36M12 61A6 6 0 1 0 24 61A6 6 0 1 0 12 61M18 57V61H21M35 56H47M35 61H47M35 66H47M61 55L67 61L61 67M86 54L93 61L86 68L79 61Z' },
  NerdIcon: { box: boxes([8, 12, 42, 24], [54, 12, 42, 24], [8, 42, 42, 24], [54, 42, 42, 24]), accent: 'M16 18V30M24 18V22L16 26M61 19L66 24L61 29M67 29H73M15 48H25V60H15ZM15 54H25M65 49L60 54L65 59M69 49L74 54L69 59', text: 'M31 24H44M79 24H91M31 54H44M80 54H91' },
  SocialIcon: { box: boxes([8, 25, 88, 28]), accent: 'M17 34L25 44M25 34L17 44M36 39A5 5 0 1 0 46 39A5 5 0 1 0 36 39M57 34H69V44H57ZM57 35L63 40L69 35M79 34H89V44H79ZM82 38V42M86 38V42' },

  // Components / Marketing
  CTASection: { box: boxes([8, 13, 88, 52]), title: 'M28 28H76', text: 'M22 40H82', secondaryFill: boxes([27, 48, 23, 11]), inkFill: boxes([54, 48, 23, 11]), onFill: 'M33 53.5H44M60 53.5H71' },
  FeatureGrid: { title: 'M32 13H72', box: boxes([8, 25, 26, 45], [39, 25, 26, 45], [70, 25, 26, 45]), accentFill: boxes([13, 31, 7, 7], [44, 31, 7, 7], [75, 31, 7, 7]), name: 'M13 46H29M44 46H58M75 46H90', text: 'M13 54H28M13 61H24M44 54H60M44 61H56M75 54H91M75 61H84' },
  Hero: { secondary: boxes([41, 7, 22, 10]), title: 'M18 30H86', accent: 'M26 42H78', secondaryFill: boxes([27, 52, 23, 13]), inkFill: boxes([54, 52, 23, 13]), onFill: 'M33 58.5H44M60 58.5H71' },
  PricingGrid: { box: boxes([8, 8, 26, 62], [39, 8, 26, 62], [70, 8, 26, 62]), accent: boxes([39, 8, 26, 62]), text: 'M13 16H25M44 16H58M75 16H86M13 39H29M13 46H26M44 39H60M44 46H57M75 39H91M75 46H88', title: 'M13 28H23M44 28H58M75 28H90', shade: boxes([13, 56, 16, 9], [75, 56, 16, 9]), accentFill: boxes([44, 56, 16, 9]) },

  // Components / Reports
  ChangeBar: { box: boxes([10, 31, 84, 16]), successFill: boxes([10, 31, 46, 16]), dangerFill: boxes([56, 31, 22, 16]) },
  ChangeCount: { success: 'M12 39H22M17 34V44M27 39H46', danger: 'M58 39H68M73 39H92' },
  ChangeIndex: { name: 'M8 12H42M8 44H36', text: 'M13 23H54M13 33H46M13 55H58M13 65H42', line: boxes([70, 20, 26, 6], [70, 30, 26, 6], [70, 52, 26, 6], [70, 62, 26, 6]), successFill: boxes([70, 20, 12, 6], [70, 30, 5, 6], [70, 52, 16, 6], [70, 62, 6, 6]), dangerFill: boxes([82, 20, 8, 6], [75, 30, 4, 6], [86, 52, 10, 6]) },
  DeltaValue: { text: 'M8 39H30', line: 'M37 39H49M45 35L49 39L45 43', name: 'M56 39H78', successFill: 'M84 44L90 34L96 44Z' },
  DiffView: { box: boxes([8, 8, 88, 62]), line: 'M8 20H96M22 20V70', name: 'M14 14H50', successFill: boxes([78, 12, 8, 4]), dangerFill: boxes([86, 12, 5, 4]), text: 'M12 28H18M28 28H76M12 55H18M28 55H70M12 63H18M28 63H84', danger: 'M12 37H18M28 37H80', success: 'M12 46H18M15 43V49M28 46H88' },
  KeyedDiff: { text: 'M8 11H22M34 11H52M82 11H96M82 26H96M82 43H96M82 60H96', line: 'M8 18H96M8 34H96M8 51H96M8 68H96', accent: 'M8 26H24', success: 'M8 43H24', danger: 'M8 60H24', name: 'M34 26H72M34 43H64M34 60H68' },
  ProvenanceStrip: { line: 'M8 10H96M8 68H96', text: 'M8 20H22M40 20H58M72 20H86M8 44H20M40 44H62M72 44H90', name: 'M8 29H32M40 29H60M72 29H96M72 55H92', box: boxes([40, 50, 22, 11]), accent: boxes([8, 50, 22, 11]) },
  ReportDocument: { box: boxes([20, 5, 64, 68]), title: 'M27 16H58', text: 'M27 25H74M27 46H37M46 46H56M65 46H75M33 60H64', line: 'M27 31H77', name: 'M27 39H35M46 39H54M65 39H71', accent: boxes([27, 52, 50, 15]) },
  StatusMark: { box: boxes([16, 28, 72, 22]), accent: `${boxes([16, 28, 72, 22])}M24 35H30V39H27V42M27 44V46M39 39H79` },
  VerdictBand: { box: boxes([6, 21, 92, 36]), success: `${boxes([12, 30, 28, 18])}M16 39L19 42L24 36M29 39H36`, name: 'M47 34H90', text: 'M47 44H82' },

  // Docs / Layout
  Breadcrumbs: { text: 'M8 39H26M42 39H60', line: 'M36 32L32 46M70 32L66 46', secondary: 'M76 39H96' },
  DocPager: { line: 'M8 20H96', box: boxes([8, 28, 42, 30], [54, 28, 42, 30]), secondary: 'M24 37H15M19 33L15 37L19 41M80 37H89M85 33L89 37L85 41', name: 'M15 49H40M64 49H89' },
  DocsHeader: { box: boxes([6, 27, 92, 24], [81, 32, 12, 14]), name: 'M13 39H40', line: 'M84 39A3 3 0 1 0 90 39A3 3 0 1 0 84 39' },
  DocsLayout: { box: boxes([8, 8, 88, 62]), line: 'M8 18H96M30 18V70M76 18V70', name: 'M13 13H32M36 27H58', accent: 'M13 42H26', text: 'M13 26H24M13 34H26M13 50H23M36 37H70M36 44H64M36 51H70M36 58H56M81 26H91M81 33H89' },
  DocsSidebar: { name: 'M12 12H36M12 67H42', line: 'M15 20V58', text: 'M23 25H52M23 53H48', shade: boxes([15, 32, 74, 13]), accentFill: boxes([15, 32, 3, 13]), accent: 'M23 38.5H58' },
  Portal: { box: boxes([8, 8, 88, 62], [66, 11, 26, 6]), line: 'M8 20H96M12 12H18M12 16H18', name: 'M24 14H42', secondary: 'M14 27H26', title: 'M14 37H60', text: 'M14 48H82M14 55H72M14 62H78' },
  TableOfContents: { name: 'M22 12H52', line: 'M22 20V70', accent: 'M22 30V41M30 35.5H72', text: 'M30 26H64M38 45H70M30 55H58M38 65H66' },

  // Docs / Content
  AnchorHeading: { accent: 'M13 35H28M12 43H27M19 29L16 49M25 29L22 49', title: 'M36 39H92' },
  CodeBlock: { box: boxes([8, 10, 88, 58]), secondary: 'M15 22H29M15 56H25', text: 'M34 22H56M22 33H40M22 44H34M58 44H74', accent: 'M61 22H86M45 33H80M39 44H53' },
  CodeTabs: { box: boxes([8, 14, 88, 50]), line: 'M8 30H96', accentFill: boxes([8, 14, 26, 16]), onFill: 'M14 22H28', text: 'M41 22H55M64 22H78', name: 'M16 47H36', accent: 'M42 47H78' },
  Prose: { name: 'M8 10H46', line: 'M8 17H96', text: 'M8 26H94M8 33H74M20 44H72M20 52H60M17 65H78', accentFill: boxes([10, 42, 4, 4], [10, 50, 4, 4]), secondaryFill: boxes([8, 59, 3, 12]) },
  Steps: { text: 'M12 14H20M28 22H74M28 45H80M12 60H20M28 68H66', name: 'M28 14H52M28 60H54', accent: 'M12 37H20M28 37H56', line: 'M16 20V31M16 43V54' },
  TerminalOutput: { ...FIGURE, box: boxes([15, 22, 74, 38]), accent: `${FIGURE.accent}M21 28L25 31L21 34`, name: 'M31 31H62', text: 'M21 41H68', success: 'M21 51L24 54L29 48M34 51H60' },

  // Docs / Figures
  ActivityGrid: { ...FIGURE, tint: boxes([14, 22, 6, 9], [30, 22, 6, 9], [46, 22, 6, 9], [78, 22, 6, 9], [22, 35, 6, 9], [38, 35, 6, 9], [62, 35, 6, 9], [86, 35, 6, 9], [14, 48, 6, 9], [54, 48, 6, 9], [70, 48, 6, 9]), accentFill: boxes([22, 22, 6, 9], [54, 22, 6, 9], [62, 22, 6, 9], [14, 35, 6, 9], [46, 35, 6, 9], [70, 35, 6, 9], [30, 48, 6, 9], [38, 48, 6, 9], [62, 48, 6, 9], [86, 48, 6, 9]), fill: boxes([38, 22, 6, 9], [70, 22, 6, 9], [86, 22, 6, 9], [30, 35, 6, 9], [54, 35, 6, 9], [78, 35, 6, 9], [22, 48, 6, 9], [46, 48, 6, 9], [78, 48, 6, 9]) },
  BeforeAfter: { ...FIGURE, text: 'M16 32H28M42 32H54M16 50H28M42 50H54', line: 'M60 32H70M66 28L70 32L66 36M60 50H70M66 46L70 50L66 54', name: 'M76 32H89M76 50H89' },
  ChangeSummary: { ...FIGURE, success: 'M16 25H23M19.5 21.5V28.5M28 25H56M80 25H88', danger: 'M16 35H23M28 35H50M80 35H88', text: 'M28 45H52M80 45H88', line: 'M16 52H88', name: 'M28 60H46M80 60H88' },
  Decision: { box: boxes([8, 8, 88, 62]), warning: boxes([8, 8, 88, 62]), name: 'M15 17H62M15 35H28M58 35H70', line: 'M8 26H96M52 26V58M8 58H96', shade: boxes([52, 26, 44, 32]), text: 'M15 44H44M15 51H36M58 44H88M58 51H78M15 64H62', success: boxes([76, 31, 15, 7]) },
  DrawingSheet: { line: `${boxes([6, 5, 92, 68], [13, 12, 78, 54])}M32 5V12M52 5V12M72 5V12M6 30H13M6 48H13M20 28H84`, box: boxes([20, 18, 64, 42]), inkFill: boxes([20, 18, 11, 11]), name: 'M36 23.5H62', text: 'M27 37H76M27 44H66M27 51H72' },
  FigureCompositions: { ...FIGURE, inkFill: boxes([16, 21, 5, 5]), accentFill: boxes([16, 33, 5, 5], [16, 51, 5, 11], [23, 51, 5, 11], [37, 51, 5, 11], [44, 51, 5, 11], [58, 51, 5, 11]), tint: boxes([30, 51, 5, 11], [51, 51, 5, 11]), line: 'M18.5 27V32M16 44H88', text: 'M28 23.5H38M46 23.5H78M28 35.5H38', name: 'M46 35.5H72M70 56.5H86' },
  FigureFrame: { ...FIGURE, text: 'M17 27H76M17 35H62M17 53H80', line: 'M17 44H87' },
  FileChangeTree: { line: 'M23 20V11H81V20M52 11V20M13 32V57H17M13 43H17M42 32V43H46M71 32V43H75', box: boxes([10, 20, 26, 12], [39, 20, 26, 12], [68, 20, 26, 12]), name: 'M16 26H30M45 26H59M74 26H88', successFill: boxes([17, 40, 6, 6], [75, 40, 6, 6]), fill: boxes([46, 40, 6, 6], [17, 54, 6, 6]), text: 'M27 43H36M56 43H65M85 43H95M27 57H36' },
  FlowDiagram: { ...FIGURE, text: 'M15 31H27M47 31H59M79 31H89M15 49H27M79 49H89', line: 'M31 31H42M38 27L42 31L38 35M63 31H74M70 27L74 31L70 35M31 49H42M38 45L42 49L38 53M63 49H74M70 45L74 49L70 53', accent: `${FIGURE.accent}M47 49H59` },
  GanttChart: { ...FIGURE, text: 'M14 24H25M14 35H28M14 46H24M14 57H26', accentFill: boxes([33, 21, 18, 7], [42, 32, 24, 7], [52, 43, 20, 7], [72, 54, 8, 7]), tint: boxes([72, 43, 12, 7], [80, 54, 10, 7]) },
  IndexedSection: { box: boxes([8, 8, 88, 62], [81, 11, 11, 10]), inkFill: boxes([8, 8, 16, 16]), onFill: 'M12 16H20', name: 'M31 16H60', line: 'M8 24H96', text: 'M16 34H86M16 42H72M16 50H80M16 58H56' },
  MetricStrip: { ...FIGURE, title: 'M15 35H28M43 35H58', successFill: boxes([73, 31, 9, 8]), line: 'M36 25V58M67 25V58', text: 'M15 49H30M43 49H60M73 49H89' },
  SwatchCompare: { ...FIGURE, dangerFill: boxes([15, 23, 12, 15], [15, 45, 12, 15]), warningFill: boxes([31, 23, 12, 15], [31, 45, 12, 15]), successFill: boxes([46, 23, 12, 15], [46, 45, 12, 15]), accentFill: boxes([61, 23, 12, 15], [61, 45, 12, 15]), secondaryFill: boxes([77, 23, 12, 15], [77, 45, 12, 15]) },
  TermGrid: { ...FIGURE, line: 'M52 20V62M16 41H88', name: 'M16 25H34M59 25H74M16 49H38M59 49H72', text: 'M16 33H45M59 33H86M16 57H41M59 57H88' },
  Timeline: { ...FIGURE, inkFill: boxes([16, 22, 6, 6]), accentFill: boxes([16, 38, 6, 6]), tint: boxes([16, 54, 6, 6]), line: 'M19 29V37M19 45V53', text: 'M30 25H42M30 41H42M30 57H42M50 57H76', name: 'M50 25H84', accent: `${FIGURE.accent}M50 41H88` },
  TokenTable: { ...FIGURE, line: 'M14 27H90M14 39H90M14 51H90', text: 'M14 21H26M48 21H60M76 21H88M59 33H69M76 33H88M59 45H69M76 45H86M59 57H69M76 57H88', name: 'M14 33H36M14 45H40M14 57H32', inkFill: boxes([48, 30, 7, 7]), fill: boxes([48, 42, 7, 7]), tint: boxes([48, 54, 7, 7]) },
  TreeDiagram: { ...FIGURE, accent: `${FIGURE.accent}M16 25H34`, line: 'M19 30V55H28M19 41H28', text: 'M33 41H68M33 55H60M79 41H89M79 55H89' },
  UptimeStrip: { ...FIGURE, accentFill: boxes([14, 22, 5, 15], [21, 22, 5, 15], [28, 22, 5, 15], [35, 22, 5, 15], [49, 22, 5, 15], [56, 22, 5, 15], [70, 22, 5, 15], [77, 22, 5, 15], [84, 22, 5, 15], [14, 56, 5, 6]), tint: boxes([42, 22, 5, 15], [63, 34, 5, 3], [44, 56, 5, 6]), accent: `${FIGURE.accent}M14 46H30`, text: 'M38 46H54M62 46H78M23 59H36M53 59H68' },

  // Components / Data
  AlertList: { box: boxes([8, 8, 88, 62]), line: 'M8 29H96M8 49H96', dangerFill: boxes([8, 8, 5, 21]), fill: boxes([8, 29, 5, 41]), name: 'M20 18H48M20 39H56M20 59H44', text: 'M72 18H88M72 39H88M72 59H88' },
  BarChart: { line: 'M10 68H96', fill: boxes([16, 40, 12, 28], [33, 26, 12, 42], [67, 34, 12, 34], [84, 48, 8, 20]), accentFill: boxes([50, 12, 12, 56]) },
  BulletChart: { tint: boxes([8, 14, 88, 18], [8, 46, 88, 18]), fill: boxes([8, 14, 56, 18], [8, 46, 62, 18]), accentFill: boxes([8, 20, 66, 6], [8, 52, 40, 6]), name: 'M80 13V33M72 45V65' },
  ChartTooltip: { line: 'M8 62L26 46L44 54L62 30L96 40M62 30V72', accentFill: boxes([59, 27, 6, 6]), box: boxes([20, 6, 34, 30]), name: 'M26 14H40', text: 'M26 22H48M26 29H44' },
  DataTable: { fill: boxes([8, 10, 88, 13]), box: 'M8 10H96V68H8Z', line: 'M8 23H96M8 38H96M8 53H96M40 10V68M68 10V68', name: 'M14 17H30M46 17H58M74 17H86', text: 'M14 31H34M46 31H60M74 31H88M14 46H28M46 46H62M74 46H84M14 61H32M46 61H56M74 61H88' },
  DependencyCircle: { line: 'M58 11Q52 39 79 30M80 44Q52 39 62 66M30 60Q52 39 23 34M34 17Q52 39 44 67M26 28Q52 39 76 53', accent: 'M24 46Q52 39 77 25', name: RIM },
  FilterBar: { box: boxes([8, 28, 88, 22], [14, 33, 28, 12]), accent: boxes([14, 33, 28, 12]), text: 'M19 39H36M50 39H62M68 39H86' },
  IdChip: { box: boxes([14, 28, 76, 22]), line: 'M70 28V50M76 36H82V44H76ZM79 36V33H85V41H82', name: 'M21 39H62' },
  IncidentTimeline: { line: 'M20 8V70', dangerFill: boxes([15, 11, 10, 10]), fill: boxes([15, 34, 10, 10], [15, 57, 10, 10]), name: 'M34 13H62M34 36H56M34 59H66', text: 'M34 21H88M34 44H80M34 67H84' },
  LatencyHeatmap: { tint: boxes([10, 10, 14, 14], [24, 24, 14, 14], [38, 10, 14, 14], [66, 24, 14, 14], [80, 10, 14, 14], [10, 52, 14, 14], [52, 24, 14, 14], [80, 38, 14, 14]), fill: boxes([10, 38, 14, 14], [24, 52, 14, 14], [38, 38, 14, 14], [52, 52, 14, 14], [66, 52, 14, 14], [80, 52, 14, 14]), accentFill: boxes([24, 38, 14, 14], [38, 52, 14, 14], [66, 38, 14, 14]) },
  LatencyHistogram: { fill: boxes([10, 52, 9, 16], [21, 30, 9, 38], [32, 14, 9, 54], [43, 24, 9, 44], [54, 42, 9, 26], [65, 54, 9, 14], [76, 60, 9, 8], [87, 64, 9, 4]), line: 'M8 68H98', accent: 'M70 10V68' },
  LogViewer: { box: boxes([8, 8, 88, 62]), text: 'M14 17H28M34 17H84M14 27H28M34 27H70M14 47H28M34 47H88M14 57H28M34 57H64', danger: 'M14 37H28M34 37H78' },
  Pipeline: { line: 'M26 39H40M54 39H62V20H70M62 39V58H70', box: boxes([10, 31, 16, 16], [40, 31, 16, 16], [72, 12, 20, 16], [72, 50, 20, 16]), accent: boxes([72, 12, 20, 16]), name: 'M15 39H21M45 39H51M77 20H87M77 58H87' },
  RunTree: { line: 'M14 18V62M14 34H24M30 40V50H40M14 62H24', box: boxes([9, 8, 10, 10], [24, 29, 10, 10], [40, 45, 10, 10], [24, 57, 10, 10]), name: 'M26 13H60M41 34H70', text: 'M57 50H84M41 62H64M80 13H94M80 34H94' },
  ServiceMap: { line: 'M32 39H40V20H66M40 39V58H66M68 20H72M68 58H72', box: boxes([6, 29, 26, 20], [70, 10, 28, 20], [70, 48, 28, 20]), fill: 'M70 20l-7 -4v8zM70 58l-7 -4v8z', name: 'M12 39H25M76 20H90', danger: boxes([70, 48, 28, 20]), text: 'M76 58H92' },
  Sparkline: { line: 'M8 60H96', accent: 'M8 50L20 44L32 52L44 30L56 36L68 20L80 26L94 12', accentFill: boxes([91, 9, 7, 7]) },
  StatCard: { box: boxes([14, 12, 76, 54]), text: 'M22 22H50M22 57H44', name: 'M22 36H58M22 40H58', accent: 'M54 58L62 52L70 55L82 46' },
  Terminal: { box: boxes([8, 10, 88, 58]), fill: boxes([8, 10, 88, 11]), accent: 'M15 31L20 35L15 39', name: 'M26 35H56', text: 'M15 47H74M15 56H60', accentFill: boxes([66, 53, 5, 8]) },
  TimeRangePicker: { box: boxes([8, 10, 88, 16], [8, 30, 88, 38]), name: 'M15 18H54', line: 'M84 15L88 20L92 15', accentFill: boxes([8, 40, 88, 10]), text: 'M15 36H46M15 57H50M15 64H40' },
  TimeSeriesChart: { line: 'M10 8V68H96M10 28H96M10 48H96', text: 'M10 56C24 52 30 58 44 50S70 44 96 46', accent: 'M10 44C24 40 32 20 46 26S72 38 96 14' },
  ToolCall: { box: boxes([8, 14, 88, 50]), line: 'M8 30H96M16 19L20 22L16 25', name: 'M27 22H58', text: 'M16 40H80M16 48H64M16 56H72', accentFill: boxes([82, 19, 7, 7]) },
  TraceViewer: { box: boxes([8, 8, 88, 62]), line: 'M66 8V70M8 20H66', name: 'M14 14H36M72 16H86', fill: boxes([14, 26, 44, 6], [30, 48, 20, 6]), accentFill: boxes([22, 37, 26, 6]), text: 'M36 61H56M72 26H90M72 34H86M72 42H90' },
  TraceWaterfall: { line: 'M34 8V70', text: 'M8 15H28M12 28H28M16 41H28M16 54H28M12 67H28', fill: boxes([38, 11, 58, 8], [42, 24, 30, 8], [60, 50, 12, 8], [76, 63, 18, 8]), accentFill: boxes([46, 37, 20, 8]) },
};
