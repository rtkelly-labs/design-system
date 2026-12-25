# Generated backgrounds: the review

Every background came from the blog and was looked at on its own: still and moving, on both Levels, alone and behind
text, at desktop and phone size, with its cost. This is what was found and what changed.

**Under 4.5:1** is the share of the frame, by area, where `text.secondary` falls below that contrast when the
background is a backdrop on Midnight, before and after.

| Background | Verdict | What was wrong | What changed | Under 4.5:1 |
|---|---|---|---|---|
| `dot-grid` | Kept | Every dot orbited alone, so in motion the grid dissolved into confetti. | Dots hold their places and swell as light crosses the grid. | 0.73% → 0% |
| `diagonal-hatch` | Kept | The rules slid out and back, and the turn was all you saw. Heavy rules landed side by side. | They drift one way, on a repeat longer than the screen, with heavy rules kept apart. | 1.96% → 0% |
| `hex-grid` | Kept | Random strength in every cell hid the wave that is the whole idea. | The light is one clear shape passing through, over cells that are otherwise only outlined. | 10.16% → 0% |
| `triangle-grid` | Kept | Not a tiling: the two orientations lay on top of each other and made rows of stars. | The tiling is right, and the two orientations catch the light in turn. | 17.53% → 0% |
| `scatter-blocks` | Kept | Sparse squares at random, and nearly none on a phone. | A tight grid that works loose across the frame, after Georg Nees' Schotter. | 0.97% → 0.12% |
| `truchet-arcs` | Kept | Half the arcs bulged the wrong way, so every line stopped at a tile's edge. It drew broken fish scales. | Arcs are centred on corners and their radii pair up, so three-line ribbons run on across tiles. Tiles rest between quarter turns. | 11.55% → 0% |
| `truchet-single` | Kept | The same fault, as cloud shapes with cusps. | The classic Truchet: one line that wanders and closes into loops. | 2.97% → 0% |
| `truchet-mirror` | Kept | Once the arcs were right it was truchet-arcs again. | A small block mirrored both ways about the centre, which stays symmetric while its tiles turn. | 4.62% → 0% |
| `spiral-warp` | Kept | Loose dashes that scattered in the middle. The lattice being dragged never showed. | Unbroken rules wound into a whirlpool that tightens and lets go. | 0.66% → 0% |
| `void-field` | Kept | Ragged dashes, with specks left inside the cavities. | Whole vertical lines cut exactly at each cavity's edge and thickened around its lip. Works on paper, which it did not. | 2.05% → 0% |
| `weave` | Kept | Torn at every crossing: the patches that made a band pass over did not line up with the band. | Bands of thread, left out where they go under. Nothing is painted over, and it draws in 3 strokes and not 231. | 33.12% → 0% |
| `cell-mask` | Kept | Boxes with rounded corners stood in for discs, and in motion shrank to slivers. | Real discs, cut by the window, waxing and waning across the wall like phases of the moon. | 1.93% → 0% |
| `node-network` | Kept | Orphan nodes, floating triangles and big holes. | One connected network with no crossings, and signals passing along it. | 0.13% → 0.1% |
| `flow-field` | Kept | Bright quills fell at random, which hid the current they were meant to show. | Quills brighten and lengthen where the current runs strongest. | 2.04% → 0% |
| `flow-lines` | Kept | Good, but chopped into dashes, and 482 strokes and 84 KB for it. | Each line is whole, with one pulse running along it. 3 strokes and 20 KB. | 1.51% → 0.51% |
| `interference` | Kept | Wavy level rules, like three others here. Nothing in it looked like two sources. | Rings spreading from two points, and the bands they make between them. | 2.68% → 0.12% |
| `resonance` | Kept | Rules tangled where the waves were tall. | Level rules shaken by a dozen sources, each held to what its neighbours leave room for. | 2.47% → 0.01% |
| `ripple` | Kept | The sources wandered, and random dot sizes hid the rings. | Rings spread outward through a finer, even sheet of dots. | 2.26% → 0% |
| `contour` | Kept | Sine waves that crossed each other, which contour lines cannot do. | Real contour lines, traced from a height field whose hills rise and sink. | 1.09% → 0% |
| `ridgeline` | Kept | Called angular, but it rolled. The near range raced by, and it cost the most arithmetic of all. | Straight-edged peaks, drifting slowly, from a profile sampled once. | 1.61% → 0.26% |
| `signal-decay` | Kept | Traces tangled in the middle and left empty bands above and below. | A pulsar plot: each trace hides the ones behind it, and they fill the frame. | 0.37% → 0.01% |
| `terrain-mesh` | Kept | The far rows stopped short of the edges and the near ground was a blank slab. | Flies forward over ground that fills the frame and comes up at the horizon. | 2.41% → 0.02% |
| `radial-spokes` | Kept | Random heavy spokes slashed through whatever was on top. | A corona of fine spokes that flares as it turns, round an open middle. | 2.2% → 0% |
| `radial-dashes` | Kept | Bright ticks at random, and empty corners. | Ticks hold still while a beam goes round them, like a radar screen, out to the corners. | 0.7% → 0% |
| `broken-ring` | Kept | An object parked mid-frame, made of flat plates. | Whole tracks of true arcs in three widths, out to the corners. | 5.22% → 0% |
| `orbit-rings` | Kept | Its beads gathered into clumps when it moved, inside a disc that stopped short of the frame. | Bodies on wide orbits that fill the frame, each with a trail, the inner ones quicker. | 0.86% → 0.08% |
| `kaleidoscope` | Kept | Not symmetric: a heavy line here and there broke every reflection. | One wedge of tumbling slivers, reflected twelve times. | 0.39% → 0% |
| `phyllotaxis` | Kept | Thousands of faint dashes with a muddled middle. | A seed head that grows outwards without end, new seeds starting at the centre. | 0.5% → 0% |
| `spiral-dots` | **Removed** | The loudest backdrop of all, and the same golden-angle packing as phyllotaxis. | Slimmer and quieter did not save it: near the centre its dashes point every way, and that is most of what a phone shows. `phyllotaxis` has the same packing in dots, which hold together. | 24.83% → 0% |
| `polar-mesh` | Kept | Wobbly rings that crossed, and spokes that pinched to a bright knot. | A dented tunnel of wire, its rings coming towards you out of a dark middle. | 1.75% → 0% |
| `spiral-mesh` | Kept | Jittered corners made it look broken, round another bright knot. | Two clean sets of spirals winding opposite ways, crossing in diamonds. | 1.9% → 0.01% |
| `rose-curve` | Kept | A flower sitting in the middle, every petal crossing at one point. | One petalled curve repeated with a small shift, like banknote engraving, filling the frame. | 0.64% → 0% |
| `swept-polygons` | Kept | Polygons turned right round each other, so the lines between flared at the centre, and it stopped short of the edges. | The twist is kept under half a side and the polygons run to the corners. | 0.92% → 0.01% |
| `brockmann-arcs` | Kept | Even bands about the middle, turning without a pause: a loading spinner. | Bands that double in width, set off-centre, and turn a quarter at a time with a rest between. | 10.44% → 0% |
| `line-circles` | Kept | Sparse strokes in a disc that stopped short of the frame. | Fuller and out to the corners. Its rings hold in the middle and on a phone, and its loose crooked strokes are like nothing else here. | 0.32% → 0% |
| `iso-grid` | Kept | Diamonds that swelled over their neighbours, a third of them bright. | A clean floor drawn as lines, with packets running along its lanes a tile at a time. 16 strokes and not 222. | 19.66% → 0.03% |
| `iso-cubes` | Kept | A small model on an empty table, its cubes missing their sides. | Tumbling blocks from edge to edge, a light moving over their three sides in turn. | 3.54% → 0% |
| `iso-terrain` | Kept | A slab in the middle, with caps you could see the cubes behind through. | Solid columns from edge to edge, drawing only the part of each side that shows. | 9.81% → 0.02% |
| `iso-blocks` | Kept | See-through caps, and a ragged outline inside the frame. | A city plan to every edge, with streets, open squares and a few towers. | 3.53% → 0% |
| `ribbon-grid` | Kept | Slats laid over each other by the same tiling fault as triangle-grid. | Ribbons folded into zigzags, with light sliding along them. 6 fills and not 660. | 0.58% → 0% |
| `cube-helix` | Kept | Sixteen lids on sticks along a wire. | A double helix of solid cubes, near side bright and far side dim. | 0.44% → 0% |
