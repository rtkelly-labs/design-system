'use client';

import { createContext, useContext } from 'react';
import { TYPE_SET_ATTRIBUTE } from '../theme/type';
import { THEME_ATTRIBUTE } from './themeInitScript';
import { ScopedLevelContext } from './themeScope';

// The Level and the type set for a surface portalled out of its provider's subtree.
//
// Base UI portals a popup to `body`, outside a `<ThemeProvider scoped>`
// wrapper's `[data-theme]`, so its role colours resolved from the document's
// Level rather than the trigger's. Stamping the scoped provider's Level on the
// portal root puts it back under the right `[data-theme]` selector.
//
// Under an unscoped provider the attribute is omitted: that provider writes
// `documentElement` in an effect, a paint after render, so stamping its state
// would switch the portal early and could override the init script's Level
// during hydration. The portal inherits the document's Level instead. Not
// exported from the package.
//
// The type set is lost the same way, so a menu's group label would not be in
// capitals on a page you work in. `IndexShell` passes on the one it is given; a page that writes
// `data-type-set` by hand puts it on `body`, where a portal inherits it.
export const PortalTypeSetContext = createContext<string | null>(null);

export function usePortalThemeAttribute(): Record<string, string> {
  const level = useContext(ScopedLevelContext);
  const typeSet = useContext(PortalTypeSetContext);
  return { ...(level ? { [THEME_ATTRIBUTE]: level } : null), ...(typeSet ? { [TYPE_SET_ATTRIBUTE]: typeSet } : null) };
}
