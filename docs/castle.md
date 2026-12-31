# Castle walls

`konstruktjs/castle` builds towers, curtain walls, gates and ruins for whole castles. For garden walls with a small battlement use `vineyardWall`. It is a separate entry point, so garden scenes do not load it.

Run `npm run dev` and open `/castle.html`.

For a complete bastioned enclosure with outworks, see [Bastioned forts](star-fort.md) and open `/starFort.html`.

```js
import { Stonework, polygonTower, curtainWall, rubbleHeap, createCastleMaterials } from 'konstruktjs/castle'

const ground = (x, z) => 0, s = new Stonework()
polygonTower(s, { outline: [[-4, -4], [4, -4], [4, 4], [-4, 4]], base: -1, foot: 0, ground, top: 14, sides: [[{ u: 4, v: 8, w: 1.5, h: 2, head: 'pointed', lights: 2, back: 'glass' }]] })
curtainWall(s, { line: [[4, 0], [24, 0]], t: 2, top: 8, base: -1, inner: 0, ground })

s.cut = (x, z) => 5 + Math.sin(x)            // broken edge
polygonTower(s, { outline: [[24, -4], [32, -4], [32, 4], [24, 4]], base: -1, foot: 0, ground, top: 14 })
s.cut = null
rubbleHeap(s, { c: [34, 0], ground })
scene.add(s.toGroup(createCastleMaterials()))
```

- **Outlines** · Points are `[x, z]` in metres, clockwise seen from above with -z up. Clockwise walls face outwards. `clockwise(outline)` turns a wrong one round. Heights are absolute.
- **Wall coordinates** · `planeMap` and `roundMap` give a wall as `u` along, `v` height and `d` depth behind the face. Panels, openings, battlements, corbels and string courses work on both.
- **Openings** · Real recesses with a flat, round or pointed head. `u` is the middle, `v` the sill. `lights`, `transom` and `bars` fill windows, `back` closes the recess.
- **Towers** · `polygonTower` takes any outline, `drumCluster` joins round drums and builds only the outside of the union, `roundTurret` sits on a roof or on corbels.
- **Walls** · `curtainWall` has a walk, merlons and a battered foot. `boundaryWall` follows the ground in steps.
- **Town walls** · `townWall` is brick with loopholes and a saddle of tiles outside, blind arches, buttresses and a wall walk inside. It climbs with the ground. `halfTower` stands out of it. See [below](#town-walls).
- **Openings with a flat arch** · `head: 'segment'` takes the `rise` of the arch in metres.
- **Ruins** · Set `s.cut` to a height by position before a call. Everything above is cut away and the core, the inner face and an uneven crown are added. `s.hollow` opens windows to the sky, `s.roofless` leaves out the roofs of `ridgedHouse`.
- **Laid stones** · `StoneFacing` lays real quarry stones on a wall face for close views, on flat and round maps. See [below](#laid-stones).
- **Cut stones** · `AshlarFacing` lays dressed blocks with real joints, chamfers and mason's marks. See [below](#cut-stones).
- **Earth and rubble** · `earthwork` raises a bank along a line, `rubbleHeap` drops loose blocks on a heap.
- **Materials** · `createCastleMaterials` draws all textures in the browser. Stains below copings and moss at the foot come from the `wear` attribute, height above the foot and distance below the top. Any other material works too, by the same names.
- **Cost** · One mesh per material and `Stonework`. A tower has about 2,000 to 8,000 triangles.

The parts have no walkable interiors, floors or collision surfaces. On WebGPURenderer, `new Stonework({ rooms })` puts [virtual rooms](rooms.md) behind `back: 'glass'` in towers, `ridgedHouse` and whole fortified towns. Set `roomKind` or `roomId` on an individual opening.

## Town walls

```js
import { Stonework, townWall, halfTower } from 'konstruktjs/castle'
import { TileRoof } from 'konstruktjs/roof'

const s = new Stonework(), roof = new TileRoof(), tiles = (corners, { seed }) => roof.plane(corners, { seed })
townWall(s, { line: [[-46, 12], [-14, 2], [22, 0]], ground, height: 7, tiles })
halfTower(s, { c: [4, 1], facing: -Math.PI / 2, ground, height: 14, tiles })
```

- The field lies on the left of `line`, outside a clockwise ring. Corners are mitred, bays of about `bay` metres divide every stretch evenly. Heights follow `ground` from bay to bay.
- `arch`, `buttress`, `loops`, `coping` and `plinth` take their own sizes or `false`. A bay too short for an arch stays plain.
- The parapet stands `parapet.h` above the walk and is `parapet.t` thick. The call returns the walk as quads like `curtainWall`.
- `tiles` lays real tiles. Without it the slopes get the material `tiles`.
- `facing` of a half tower is the direction of the field in radians. Its flat side towards the town ends in a gable.
- Run `npm run dev` and open `/townWall.html`, with `?town` from the town side. Eight bays have about 4,000 triangles without tiles.

## Laid stones

```js
import { StoneFacing, planeMap, roundMap } from 'konstruktjs/castle'

const f = new StoneFacing(), window = { u: 3, v: 1, w: .9, h: 1.4 }
f.lay(planeMap([0, 0], [6, 0]), { v: [0, 4], openings: [window], seed: 7 })
f.lay(roundMap([10, 0], 2), { v: [0, 6], course: [.05, .1], length: [.2, .5], fill: [.8, .92] })
scene.add(new THREE.Mesh(f.geometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95 })))
```

- Each stone is a low slab with broken corners and worn edges. The wall behind it is the mortar, so draw that too.
- `course` and `length` are the sizes in metres, `fill` the share of a course that a stone takes up (above 1 they press together), `proud` how far it stands out. `keep` below 1 leaves gaps of bare mortar.
- `rough` from 0 to 1 loosens the courses for slate and field stone: they rise and sink, tall stones are often split into two thin ones. The default 0 keeps them straight. With 1 there are about a third more stones.
- Stones are cut at `openings`. `inside(u, v)` limits the field, for example below a gable.
- A stone has 24 triangles. A square metre takes about 26 stones with the default sizes. Use it for walls within some 25 metres of the camera and leave the rest to the material.

## Cut stones

```js
import { AshlarFacing, courseLevels, planeMap, roundMap, tooled } from 'konstruktjs/castle'

const f = new AshlarFacing(), courses = courseLevels(0, 9, { height: [.27, .35], seed: 5 })
f.lay(planeMap([0, 0], [8, 0]), { v: [0, 9], courses, openings: [{ u: 4, v: 0, w: 1.8, h: 3.4, head: 'pointed' }], marks: .04 })
f.lay(roundMap([11, 0], 3), { v: [0, 9], courses, closed: true })
const stone = new THREE.MeshStandardMaterial({ ...tooled(), color: 0xfff0d8, vertexColors: true })
scene.add(new THREE.Mesh(f.geometry(), stone))
```

- Every block has a chamfered edge, its own tone, tilt and projection. The wall behind shows in the joints: draw it as a plain panel in the colour of mortar.
- Walls that share `courses` have joints that meet at the corners. Joints never stand above each other within 10 cm.
- Openings get jambs of long and short stones, a lintel or a ring of voussoirs, and a sill. `jamb: 0` on an opening leaves the frame out.
- `block` sets a single stone, with `solid` also its rear, for merlons, parapets and buttresses. `polygon` cuts one to any simple outline, `voussoirs` builds an arch alone.
- `marks` is the share of stones that carry a sign, `signs` picks from `masonMarks`.
- `tooled` draws the face of one stone: slanting strokes of a chisel and small pits, no joints. The geometry carries `wear`, so `weathered(tooled())` stains it like the other walls.
- A flat block has 10 triangles, a square metre about five blocks. Curved blocks are divided every 28 cm.
- For distant walls, `frontIndex()` returns only the outward faces, two triangles for a flat block. Share the attributes of `geometry()`, set this index on a second geometry and keep a plain wall behind it.
