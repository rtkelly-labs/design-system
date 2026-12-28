import manifest from '../../package.json' with { type: 'json' };

export interface PackageInfo {
  readonly name: string;
  readonly version: string;
}

/**
 * The name and version, or an error that says which is missing. There is no fallback on purpose: a
 * page that prints a stale or empty version looks right, so nobody would find it.
 */
export function readPackageInfo(source: { name?: unknown; version?: unknown }): PackageInfo {
  const { name, version } = source;
  if (typeof name !== 'string' || !/^(@[a-z0-9-]+\/)?[a-z0-9][a-z0-9._-]*$/.test(name)) {
    throw new Error(`package.json must give a package \`name\`; got ${JSON.stringify(name)}`);
  }
  if (typeof version !== 'string' || !/^\d+\.\d+\.\d+(-[\w.]+)?$/.test(version)) {
    throw new Error(`package.json must give a \`version\` such as 1.2.3; got ${JSON.stringify(version)}`);
  }
  return { name, version };
}

/** This package, as its package.json has it now. Print this in stories and reports; never type either by hand. */
export const PACKAGE = readPackageInfo(manifest);
