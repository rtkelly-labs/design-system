import type { Plugin } from 'esbuild';
import type { Options } from 'tsup';

/** What a package says about itself. Everything else about the build is the same for all of them. */
export interface PackageBuild {
  /** The package's folder. `tsup` runs there, so that is the default. */
  root?: string;
  /** What a consumer imports, relative to `root`. Each gets a declaration file. Default: `src/index.ts`. */
  entries?: string[];
  /** The sources of `package.json`'s `bin`. */
  commands?: string[];
  /** Modules reached only by `new Worker(new URL(...))`. */
  workers?: string[];
  /**
   * The package has components of its own, styled by Tailwind utilities. Writes `dist/styles.css`, the one line that
   * has a consumer's Tailwind read their classes, and `package.json` exports it as `./styles.css`.
   */
  utilities?: boolean;
  /** Copy what is not a module into `dist`: stylesheets, fonts, files shipped as readable source. */
  assets?: (dist: string) => void | Promise<void>;
}

export function definePackage(options?: PackageBuild): Options;
/** What `utilities` writes. */
export const UTILITIES: string;
export const UTILITIES_EXPORT: { key: string; target: string };
export function preserveModules(src: string): Plugin;
