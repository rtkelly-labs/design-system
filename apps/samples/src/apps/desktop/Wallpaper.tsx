import type { CSSProperties } from 'react';
import { GeneratedBackground, contourBackground, terrainMeshBackground } from '@rtkelly-labs/design-system';
import { Floor, Sun } from '../blog/Horizon';

/** In the order they are offered. The first is the desktop's own. */
export const WALLPAPERS = [
  { value: 'horizon', label: 'Horizon' },
  { value: 'terrain', label: 'Terrain' },
  { value: 'contour', label: 'Contour' },
] as const;

export type WallpaperName = (typeof WALLPAPERS)[number]['value'];

/** The one an address names, or the desktop's own. */
export const readWallpaper = (name: string | null): WallpaperName => WALLPAPERS.find((one) => one.value === name)?.value ?? WALLPAPERS[0].value;

/** The whole sun in the sky, however narrow or low the window. */
const SUN = { '--sun': 'min(88vw, 80vh, 38rem)' } as CSSProperties;
const SIZE = 'w-(--sun)';

/** What is behind the windows. The horizon is the blog's, with nobody's name on it. */
export function Wallpaper({ name }: { name: WallpaperName }) {
  if (name !== 'horizon') return <GeneratedBackground background={name === 'terrain' ? terrainMeshBackground : contourBackground} />;
  return (
    <div aria-hidden="true" style={SUN} className="absolute inset-0 flex flex-col">
      <div className="relative flex-2 overflow-hidden border-b-4 border-edge-strong">
        <div className="absolute inset-y-0 left-1/2 w-0"><Sun className={SIZE} /></div>
      </div>
      <div className="relative flex-1 overflow-hidden">
        <div className="absolute inset-y-0 left-1/2 w-0"><Floor sun={SIZE} /></div>
      </div>
    </div>
  );
}
