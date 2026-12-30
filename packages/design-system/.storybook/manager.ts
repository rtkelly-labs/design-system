import { addons } from 'storybook/manager-api';
import { GLOBALS_UPDATED, SET_GLOBALS, UPDATE_GLOBALS } from 'storybook/internal/core-events';

/**
 * Passes the toolbar's level on to the composed samples (`REFS` in `main.ts`).
 * Storybook sends the globals to its own stories only, so without this the
 * switch is there over a sample and does nothing.
 */
addons.register('design-system/samples-level', (api) => {
  const target = 'storybook-ref-samples';
  /** What the samples were last told. Their answer comes back as an update of its own. */
  let told: unknown;
  const tell = () => {
    const { level } = api.getGlobals();
    if (level === told || !document.getElementById(target)) return;
    told = level;
    api.emit(UPDATE_GLOBALS, { globals: { level }, options: { target } });
  };
  api.on(GLOBALS_UPDATED, tell);
  // A Storybook that has just loaded, which may be the samples', and knows only its own level.
  api.on(SET_GLOBALS, () => {
    told = undefined;
    tell();
  });
});
