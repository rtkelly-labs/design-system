import manifest from '../../../../../../packages/design-system/package.json' with { type: 'json' };

/** The design system, as its package.json has it now: what a story prints for a name or a version. */
export const PACKAGE: { readonly name: string; readonly version: string } = { name: manifest.name, version: manifest.version };
