import { definePackage } from '../src/preset.mjs';

export default definePackage({
  commands: ['src/cli.ts'],
  utilities: true,
  assets() {
    globalThis.console.log('assets copied');
  },
});
