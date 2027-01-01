import { definePackage } from '@umbound/design-system-packaging';
import { defineConfig } from 'tsup';

// How it is built is the same for every published package (ADR 0022). This names only what is this package's own.
export default defineConfig(definePackage({ utilities: true }));
