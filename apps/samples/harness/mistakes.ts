/**
 * Mistakes an app can make with the design system, and whether `ds-lint` finds them.
 *
 * `mistakes.test.ts` plants each one in every sample page and runs the command an app runs. So this list says what the
 * rules are worth, on real code, and it is where they get better. How: `packages/design-system/docs/testing.md`,
 * "Rules for an app".
 *
 *   held   a rule finds it. Losing that fails.
 *   open   nothing finds it yet. Finding it fails too, until it is marked held.
 *   fine   not a mistake, and close enough to one that a rule has to leave it alone.
 */

/** Where a mistake goes: a class or an attribute on an element of the page, code after it, or a stylesheet. */
type Planted = { cls: string } | { attr: string } | { code: string } | { css: string };

export type Mistake = Planted &
  ({ state: 'held'; rule: string } | { state: 'open'; why: string } | { state: 'fine' });

const IMPORTS = "import { Button, Card, SearchIcon, TabsPanel } from '@umbound/design-system'";

export const MISTAKES: readonly Mistake[] = [
  { state: 'held', rule: 'tailwindSize', cls: 'text-sm' },
  { state: 'held', rule: 'tailwindWeight', cls: 'font-semibold' },
  { state: 'held', rule: 'arbitraryType', cls: 'text-[13px]' },
  { state: 'held', rule: 'inlineStyle', attr: 'style={{ fontSize: 13 }}' },
  { state: 'held', rule: 'cssSize', css: '.a { font-size: 13px }' },
  { state: 'held', rule: 'cssWeight', css: '.a { font-weight: 600 }' },
  { state: 'held', rule: 'cssShorthand', css: '.a { font: 600 13px/1.4 sans-serif }' },

  { state: 'held', rule: 'hex', cls: 'shadow-[2px_2px_0_#000]' },
  { state: 'held', rule: 'hex', attr: 'color="#fff"' },
  { state: 'held', rule: 'hex', attr: "style={{\n  backgroundColor: '#f43f5e',\n}}" },
  { state: 'held', rule: 'rawPalette', cls: 'bg-blue-500' },
  { state: 'held', rule: 'legacyAlias', cls: 'text-brutalist-cyan' },
  { state: 'held', rule: 'darkVariant', cls: 'dark:bg-surface-base' },
  { state: 'held', rule: 'rawPalette', cls: 'fill-red-500' },
  { state: 'held', rule: 'rawPalette', cls: 'border-t-zinc-900' },
  { state: 'held', rule: 'colourNumbers', attr: "style={{ borderColor: 'rgba(255,255,255,0.12)' }}" },
  { state: 'held', rule: 'colourNumbers', css: '.a { color: oklch(0.7 0.1 200) }' },
  { state: 'held', rule: 'colourNumbers', css: '.a { color: hsl(-30 100% 50%) }' },
  { state: 'open', why: 'a colour by its CSS name, which is also a word', attr: "style={{ color: 'red' }}" },

  { state: 'held', rule: 'radius', cls: 'rounded-full' },
  { state: 'held', rule: 'blur', cls: 'backdrop-blur-sm' },
  { state: 'held', rule: 'softShadow', cls: 'shadow-[0_4px_12px_var(--ds-edge-strong)]' },
  { state: 'held', rule: 'gradient', cls: 'bg-linear-to-r from-surface-base to-surface-raised' },
  { state: 'held', rule: 'scrimText', cls: 'bg-surface-overlay text-content-primary' },
  { state: 'held', rule: 'glidingLoop', cls: 'animate-pulse' },
  { state: 'held', rule: 'fontStack', attr: "style={{ fontFamily: 'Inter, sans-serif' }}" },
  { state: 'held', rule: 'typedIcon', code: '<button aria-label="Close">×</button>' },
  { state: 'held', rule: 'foreignIcon', code: "null;\nimport { X } from 'lucide-react'" },
  { state: 'held', rule: 'emojiHeading', code: '<h2>🚀 Deployments</h2>' },
  { state: 'held', rule: 'typedCapitals', code: '<Badge>FAILED</Badge>' },
  { state: 'held', rule: 'terminalMarks', code: '<p>[ status ]</p>' },
  { state: 'held', rule: 'exclamation', code: '<p>Your report is ready!</p>' },
  { state: 'held', rule: 'marketing', code: '<p>A seamless import.</p>' },

  { state: 'held', rule: 'setVariable', cls: '[--ds-space-4:0]' },
  { state: 'held', rule: 'setVariable', css: ':root { --ds-control-sm-height: 2.75rem }' },
  { state: 'held', rule: 'restyledPart', cls: '[&>[data-slot=card]]:bg-surface-raised' },
  { state: 'held', rule: 'restyledPart', css: '.a > [data-slot=button] { padding: 4px }' },
  { state: 'held', rule: 'restyledComponent', code: `<Button className="ml-auto border-0">Save</Button>;\n${IMPORTS}` },
  { state: 'held', rule: 'restyledComponent', code: `<Card className={cn('mt-4', open && 'p-4')} />;\n${IMPORTS}` },
  { state: 'open', why: 'a component restyled by a class worked out elsewhere', code: `<Card className={look} />;\nconst look = 'p-4';\n${IMPORTS}` },
  { state: 'open', why: 'a component restyled by its style attribute', code: `<Card style={{ padding: 4 }} />;\n${IMPORTS}` },

  { state: 'open', why: 'a size off the spacing scale', cls: 'h-[200px]' },

  { state: 'fine', cls: 'type-body type-strong text-content-secondary' },
  { state: 'fine', cls: 'fill-current stroke-2 border-t-2 ring-accent-primary' },
  { state: 'fine', cls: '[&>[data-slot=card]]:max-w-none' },
  { state: 'fine', code: `<Button className="ml-auto w-full max-sm:hidden">Save</Button>;\n${IMPORTS}` },
  { state: 'fine', code: `<SearchIcon className="size-4 text-content-muted" />;\n${IMPORTS}` },
  { state: 'fine', code: `<TabsPanel value="a" className="pt-4">Words</TabsPanel>;\n${IMPORTS}` },
  { state: 'fine', code: `<Card title={<b className="px-4">Words</b>} />;\n${IMPORTS}` },
  { state: 'fine', cls: '[--ds-role-body-size:1.125rem]' },
  { state: 'fine', attr: 'style={{ width: 4 }} title="border"' },
  { state: 'fine', attr: 'href="#add"' },
  { state: 'fine', attr: 'mask="url(#fade)"' },
  { state: 'fine', cls: 'rounded-none shadow-hard-md' },
  { state: 'fine', code: '<p>Sent over HTTPS to the API</p>' },
  { state: 'fine', code: '<p>Closes #247 (#306)</p>' },
  { state: 'fine', css: '.a { color: var(--ds-text-primary); background: rgba(0, 0, 0, 0) }' },
];
