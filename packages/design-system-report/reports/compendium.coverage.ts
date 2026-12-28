/**
 * What the compendium has to cover. The classification itself lives in the design system
 * (`src/slots/exports.ts`), where the slot contract uses it too, so there is one answer to "what is a
 * standalone component, and what is a part of one"; this file adds only what is the compendium's own:
 * the exemptions. `BACKLOG` is in compendium.backlog.ts.
 */

export { analyse, isComponentExport } from '../../design-system/src/slots/exports';
export type { Analysis, ExportClass, ExportInfo, PartBasis } from '../../design-system/src/slots/exports';

/**
 * Components that deliberately get no plate. Typed, reasoned, and small on purpose: adding to this
 * list is a design decision, not a way to make the test pass. Everything a spike has merely not
 * got to yet belongs in BACKLOG, not here.
 */
export type ExemptionKind = 'kitchen-sink' | 'deprecated-alias' | 'client-only';
export const EXEMPT: Readonly<Record<string, { kind: ExemptionKind; reason: string }>> = {
  AsciiDivider: {
    kind: 'deprecated-alias',
    reason: 'The old name for Divider, kept for existing call sites. Its plate would repeat Divider under a name nobody should start using.',
  },
  DesignSandbox: {
    kind: 'kitchen-sink',
    reason: 'Renders every other component several screens tall; its plate would duplicate the compendium inside itself.',
  },
  CommandPalette: {
    kind: 'client-only',
    reason: 'A dialog and nothing else: it portals to the page body on the client, so a static page has no markup of it, not even a trigger.',
  },
  ObservabilityConsole: {
    kind: 'kitchen-sink',
    reason: 'A whole ops console composing every observability component, each of which has its own plate; at several screens per rung its plate would repeat them inside itself.',
  },
};

/**
 * Parts whose plate cannot show them, because a static render never draws them. The plate must
 * still use the part; only the check for its slot in the markup is waived, and an entry whose slot
 * does turn up fails, so it comes off.
 */
export const CLIENT_ONLY_PARTS: Readonly<Record<string, string>> = {
  ShellPanel: 'Adds itself to the index in an effect and draws through a portal into it.',
};
