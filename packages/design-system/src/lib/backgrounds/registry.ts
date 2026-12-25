import { brockmannArcsBackground } from './generators/brockmann-arcs';
import { brokenRingBackground } from './generators/broken-ring';
import { cellMaskBackground } from './generators/cell-mask';
import { contourBackground } from './generators/contour';
import { cubeHelixBackground } from './generators/cube-helix';
import { diagonalHatchBackground } from './generators/diagonal-hatch';
import { dotGridBackground } from './generators/dot-grid';
import { flowFieldBackground } from './generators/flow-field';
import { flowLinesBackground } from './generators/flow-lines';
import { hexGridBackground } from './generators/hex-grid';
import { interferenceBackground } from './generators/interference';
import { isoBlocksBackground } from './generators/iso-blocks';
import { isoCubesBackground } from './generators/iso-cubes';
import { isoGridBackground } from './generators/iso-grid';
import { isoTerrainBackground } from './generators/iso-terrain';
import { kaleidoscopeBackground } from './generators/kaleidoscope';
import { lineCirclesBackground } from './generators/line-circles';
import { nodeNetworkBackground } from './generators/node-network';
import { orbitRingsBackground } from './generators/orbit-rings';
import { phyllotaxisBackground } from './generators/phyllotaxis';
import { polarMeshBackground } from './generators/polar-mesh';
import { radialDashesBackground } from './generators/radial-dashes';
import { radialSpokesBackground } from './generators/radial-spokes';
import { resonanceBackground } from './generators/resonance';
import { ribbonGridBackground } from './generators/ribbon-grid';
import { ridgelineBackground } from './generators/ridgeline';
import { rippleBackground } from './generators/ripple';
import { roseCurveBackground } from './generators/rose-curve';
import { scatterBlocksBackground } from './generators/scatter-blocks';
import { signalDecayBackground } from './generators/signal-decay';
import { spiralDotsBackground } from './generators/spiral-dots';
import { spiralMeshBackground } from './generators/spiral-mesh';
import { spiralWarpBackground } from './generators/spiral-warp';
import { sweptPolygonsBackground } from './generators/swept-polygons';
import { terrainMeshBackground } from './generators/terrain-mesh';
import { triangleGridBackground } from './generators/triangle-grid';
import { truchetArcsBackground } from './generators/truchet-arcs';
import { truchetMirrorBackground } from './generators/truchet-mirror';
import { truchetSingleBackground } from './generators/truchet-single';
import { voidFieldBackground } from './generators/void-field';
import { weaveBackground } from './generators/weave';
import type { Background } from './types';

/**
 * Every background, grouped by family. For a gallery, and for the worker that
 * animates them. A page that shows one imports that one.
 */
export const BACKGROUNDS: readonly Background[] = [
  dotGridBackground,
  diagonalHatchBackground,
  hexGridBackground,
  triangleGridBackground,
  scatterBlocksBackground,
  truchetArcsBackground,
  truchetSingleBackground,
  truchetMirrorBackground,
  spiralWarpBackground,
  voidFieldBackground,
  weaveBackground,
  cellMaskBackground,
  nodeNetworkBackground,
  flowFieldBackground,
  flowLinesBackground,
  interferenceBackground,
  resonanceBackground,
  rippleBackground,
  radialSpokesBackground,
  radialDashesBackground,
  brokenRingBackground,
  orbitRingsBackground,
  kaleidoscopeBackground,
  phyllotaxisBackground,
  spiralDotsBackground,
  polarMeshBackground,
  spiralMeshBackground,
  roseCurveBackground,
  sweptPolygonsBackground,
  brockmannArcsBackground,
  lineCirclesBackground,
  contourBackground,
  ridgelineBackground,
  signalDecayBackground,
  terrainMeshBackground,
  isoGridBackground,
  isoCubesBackground,
  isoTerrainBackground,
  isoBlocksBackground,
  ribbonGridBackground,
  cubeHelixBackground,
];
