# Facade ornament

`konstruktjs/facade` builds the recurring parts of brick and stone fronts from the sixteenth to the early twentieth century: scrolled gables, volutes, obelisks, balustrades, quoins, cornices, columns, shell and strapwork ornament, stone cross windows, dormers and chimneys. It is a separate entry point, so garden scenes do not load it.

Run `npm run dev` and open `/facade.html` to see one made-up bay with every part, `/facade.html?bay=gothic` for the pointed ones `/facade.html?bay=chapel` for the larger parts of `konstruktjs/gothic` `/facade.html?bay=church` for a rose and flying buttresses `/facade.html?bay=glass` for painted windows or `/facade.html?bay=farm` for joinery and a gateway.

## Quick start

```js
import * as F from 'konstruktjs/facade'

const mesh = new F.FacadeMesh()
const front = new F.Frame([-3, 0], [3, 0])            // left and right end seen from outside
const window = { s: 3, y: 1, w: 1.4, h: 2.4, head: 'round' }

mesh.face(front, [[0, 0], [6, 0], [6, 5], [0, 5]], 'brick', {
  holes: [F.openingOutline(window)], reveal: .25, revealZone: 'stone'
})
F.surround(mesh, front, window, { ears: .14 })
F.windowLights(mesh, front, window, { cols: 2, rows: [.65] })
F.quoins(mesh, front, 0, 0, 5)
F.scrolledGable(mesh, front.out(0), { s: 3, half: [[3, 5], [2, 6.5], [1.2, 7], [1.2, 8], [0, 8]] })

const { materials, dispose } = F.createFacadeFinishes({ brick: 0xa4533d })
scene.add(mesh.toGroup(materials))
```

## Frames

A `Frame` is a vertical plane. Three numbers place everything: `s` runs from left to right as seen from outside, `y` is up and `d` points out of the wall. The same call therefore works on every side of a building. `frame.out(d)` returns the plane moved outwards.

### Curved fronts

`ArcFrame` is a front that curves in plan, such as a concave gateway or a bow. `sag` is how far the middle stands behind the straight line between the ends; a negative value bows outwards. `s` then runs along the curve, `length` is the length of the curve, and every call that takes a frame follows it. Faces, plates and mouldings are cut every `step` metres.

```js
const gate = new F.ArcFrame([-3.6, 0], [3.6, 0], 1.1)
const arch = { s: gate.length / 2, y: 0, w: 5.6, h: 6, head: 'round' }
mesh.face(gate, [[0, 0], [gate.length, 0], [gate.length, 8], [0, 8]], 'ashlar', { holes: [F.openingOutline(arch)], reveal: 1 })
F.ledge(mesh, gate, 0, gate.length, 8, F.profiles.cornice())
```

`/facade.html?bay=curved` shows such a gateway.

## The mesh

`FacadeMesh` collects triangles by material zone with UVs in metres. `face`, `slab` and `box` make walls and blocks, `run` draws a moulding along a plan line with mitred corners, `strip` along a curve on the front, `lathe` turns a profile. `repeat` builds a part once and draws it instanced; balusters, consoles and quoins use it. `toGroup(materials, { scale })` needs a material for every zone in use and names the missing one otherwise.

## Gables

`scrolledGable` takes the measured right half of the outline from the foot to the crown, `[distance from the axis, y]`. It mirrors the outline, cuts the openings and lays the coping. Volutes, obelisks, `finial` and cornices are separate calls, because their places differ from gable to gable.

## Windows and finishes

On WebGPURenderer, `new FacadeMesh({ rooms })` gives `windowLights` and `casement` a shared [room material](rooms.md). You can also pass `rooms` to either window function. The option replaces the backing and curtains with an opaque view through the glass. An opening can carry a `roomId` and `roomKind`.

`windowLights` draws stone mullions (`cols`, `rows`), horizontal glazing bars (`bars`) and thin vertical ones (`uprights`) in one opening. `createFacadeFinishes({ variation })` sets how much single bricks differ: 1 is lively hand-made brick, 0 one even firing.

`createAshlar` returns a material for coursed stone. Its joints come from the UVs, so courses run on across neighbouring faces of a straight or curved front. `stones` mixes in blocks from other quarries.

```js
const ashlar = F.createAshlar({ stone: '#cfbf9f', stones: [{ color: '#c79f63', share: .08 }], course: .4 })
```

`createTooledStone` is stone dressed with the chisel: fine strokes in level bands, no clouds. Use it for mouldings, frames and columns. `course` adds bonded blocks with drafted margins and joints for piers and walls. It writes ordinary maps, so it works in every renderer.

```js
const finishes = F.createFacadeFinishes(), stone = F.createTooledStone(), ashlar = F.createTooledStone({ course: .4, name: 'ashlar' })
group.add(mesh.toGroup({ ...finishes.materials, stone, ashlar }))
```

`/facade.html?bay=tooled` shows both next to `createAshlar`. For the coarse slanting strokes of medieval blocks see `tooled` in `konstruktjs/castle`.

### Dressed stones, one by one

`planCourses` divides a wall into stones and cuts them to openings and slopes, `planVoussoirs` does the same for an arch. `layStones` builds a plan on any front, flat or curved.

```js
const levels = [0, .45, .9, 1.35, 1.8, 2.25, 2.7], gate = { s: 3, y: 0, w: 2.7, h: 2.35, head: 'round' }
F.layStones(mesh, front, F.planCourses({ s0: 0, s1: 6, levels, openings: [gate] }), { d1: .08, dress: 'cushion' })
F.layStones(mesh, front, F.planVoussoirs({ s: 3, y: 1, r0: 1, r1: 1.34, count: 11 }), { d1: .11, dress: 'cushion' })
```

- `dress` is `plain`, `cushion` (flat face behind a broad bevel), `boss` (drafted margin round a quarry face) or `diamond` (planes that meet in ridges; `blunt` cuts the top off). `rise` sets the relief.
- `levels` are the bed joints. Walls that share them meet at the corners.
- An opening may be larger than the clear width, to leave room for a ring of wedge stones. `top` and `limit` of `planVoussoirs` let the stones end level and upright.
- `tone` and `warm` let single stones differ. They are vertex colours: use a material with `vertexColors: true`. `mesh.paint` does the same for other parts.
- The stones are open at the back. Joints are closed 14 mm deep (`ground`), openings need a wall or a lining behind the stones.
- For smooth blocks on castle walls see `AshlarFacing` in `konstruktjs/castle`, for joints without geometry `createAshlar`.

`/facade.html?bay=masonry` shows all four. A plan is plain data, so other mesh builders can use it.
`createWeatheredStone` is stone that has stood outside for long. Grain, stains and streaks come from the place in the world, so any geometry can use it without UVs, instanced parts included.

```js
const wall = F.createWeatheredStone({ stone: 0xb9ab8c, ledges: [[4.4, .5, .8]], damp: [.4, 1.2], moss: .5 })
```

- `ledges` are up to 12 heights below which soot runs down, as `[y, reach, strength]`: give the lower edges of cornices and sills. `damp: [y, fade]` keeps the foot green.
- A ledge counts for the whole width of the wall. Use a second material where only part of a wall lies below a cornice.
- Heights are world metres. Move the model to its place first, or write new values to `userData.weathering`.
- `bedding` is the strength of the level layers of the stone. Give 0 for plaster, whose grain has no direction. `undersides` is the soot on faces that look down, as below cornices.
- `runs: true` gives every run-off its own place, width, length and strength, with clean stretches between them. `runs: { places, corners, seed }` starts some below balusters `[x, y, z]` and at corners `[x, z]`. `startRunOffs(material, { places })` draws them again once the parts stand.
- Uneven runs follow world x and z and cover 80 m from -30, see `from` and `span`. Walls that face the same way share their runs, so a second house looks best with its own material and seed.
- `low` and `high` give the stone another colour below or above a height. `vertexColors` and `map` work as on any `MeshStandardMaterial`.
- It runs in `WebGLRenderer` only. `/facade.html?bay=weathered` shows it fresh, sooty and damp, `&runs=uneven` shows the last two with uneven runs.

## Carved foliage and strapwork

```js
F.rinceau(mesh, front, .2, 5.8, 4.1, 4.7, { d: .08 })      // running scrolls on a frieze
F.achievement(mesh, front, 3, 6.5, 2.6, 3)                 // coat of arms with a blank shield
F.strapFrame(mesh, front, 1, 6.3, 1.5, 1.6)                // panel with an open ring for a relief or a portrait
```

- `leaf`, `vine` and `curl` are the pieces: a single leaf, a stem along any curve and a leafy scroll. `rinceau` and `spandrelLeaves` lay them out on a frieze and over a round arch.
- `wreath`, `lobedShell` and `scales` are a leaf wreath, a half-round for gable steps and a pierced parapet field.
- `strapFrame` leaves its ring open unless `field` names a zone. `oval` follows the proportions of the plate. Notches that would touch the ring are left out. They use the zone `sunk`, by default the dark `room`.
- Leaves are instanced. A rinceau of 10 m has several hundred of them, so keep it for close views.
- For the pointed leaves of Gothic work see `crockets` and `leafCapital` in `konstruktjs/gothic`.

`/facade.html?bay=carved` shows all of them.

## Joinery

Plain houses need timber windows, shutters and doors rather than stone lights. They fit the same openings.

```js
const window = { s: 2, y: 1, w: 1, h: 1.4 }
F.casement(mesh, front, window, { rows: 2 })
F.shutters(mesh, front, window, { open: [174, 120], style: 'boards', pattern: 'chevron' })
F.boardDoor(mesh, front, { s: 4, y: 0, w: 1.2, h: 2.4, head: 'round' }, { open: 35 })
```

- `casement` builds a frame, `wings` below a transom, glazing bars and a curtain. `open` turns the wings into the room.
- `shutters` and `boardDoor` take the leaf styles `boards`, `panel` and `louvre`. `pattern` paints a `cross`, a `chevron` or `bands` on both faces. Angles are in degrees.
- `hingedFrame` is the plane of a turned leaf. Use it to hang leaves of your own.
- The zones `shutter` and `stripe` have no default finish.

## Gate piers and wrought iron

```js
for (const s of [1, 5]) F.gatePier(mesh, front, s, 0, { width: .8, height: 3.6 })
F.ironGate(mesh, front, 1.4, 4.6, 0, { height: 2.1, crown: 'swept', open: [70, 0] })
```

- `gatePier` stands free: moulded base, shaft with sunk panels, neck, frieze, spreading cap, pedestal and ball. `height` is the top of the cap. `trim` is the zone of the mouldings.
- `ironGate` fills the space between two points with one or two leaves. `crown` is `flat`, `swept` or `arched` and `rows` the number of scroll bands above the bottom rail. The C-scrolls are instanced.
- `ironStrap` bends a flat bar along any line, `scrollLine` returns the points of a scroll.

`/facade.html?bay=farm` shows a small farmhouse behind such a gate.

## Gothic parts

`openingOutline` also takes the heads `pointed`, `ogee` and `trefoil`; `h` includes the head and `rise` sets its height. `hoodMould` follows such a head.

```js
// four trefoil lights on colonnettes, quatrefoils above the shafts
const row = { y: 5, top: 3.3, spring: 1.7, rise: .75 }
F.tracery(mesh, front, 1, 5, row.y, { lights: 4, spring: row.spring, rise: row.rise, top: row.top })
F.balcony(mesh, front, .8, 5.2, row.y)
F.piercedParapet(mesh, front, 0, 6, 9.7, { motif: 'star' })
```

- `tracery` is pierced and stands free. Cut a rectangle of the same size into the wall, or use the outlines it returns for glass. `foils: 'above'` puts the quatrefoils over the crowns, `null` leaves them out.
- `colonnette` has a leaf capital; `twist` turns the shaft into a rope moulding.
- `balcony` stands on scrolled consoles and carries a balustrade on three sides. `billets` lays a border of small staggered blocks along any path.
- The curves `pointedArch`, `ogeeArch`, `trefoilArch`, `foil` and `starOutline` are exported for shapes of your own.

## Worked arrises

Cut stone is never sharp. `slab` works its edges: a number rounds them, a list `[inset, depth below the front]` gives any profile.

```js
const light = F.openingOutline({ s: 3, y: 1, w: 1.2, h: 3, head: 'pointed' })
mesh.slab(front, [[0, 0], [6, 0], [6, 5], [0, 5]], -.3, 0, 'stone', { edge: .02, holes: [light], holeEdge: [[.08, 0], [.05, .02], [.02, .06], [0, .12]] })
```

- `edge` is for the outline, `holeEdge` for the holes, `backEdge` for the far side together with `back: true`. The openings keep their size, the arris is taken from the stone.
- `grow` moves an outline out or in with mitred corners.
- `turned: true` on `slab` and `loft` turns the courses, for pieces that are drawn lying on their side.
- `hoodMould` ends in level returns with `returns: .3`.

## Whole Gothic buildings

`konstruktjs/gothic` adds the larger parts. They draw into the same `FacadeMesh`. A plan is a list of `[x, z]`, south side first and then anticlockwise seen from above, so that every side looks outwards.

```js
import * as G from 'konstruktjs/gothic'

const plan = G.rect(-4, -10, 4, 0), [south] = G.sides(plan)
const light = { s: 4, y: 2, w: 2.4, h: 5, head: 'pointed' }
G.wall(mesh, south, 0, 9, [light])
G.window(mesh, south, light, { lights: 3, transoms: [.4], foils: 'packed' })
G.crown(mesh, plan, 9)
G.pinnacle(mesh, [-4, 9, 0], { size: .6, shaft: 1.6, spire: 2.6 })
```

- `window` is a complete tracery window with order, sill and hood. `traceryWindow` leaves these out. `foils: 'packed'` fills the head with the largest foils that fit.
- `battlement`, `crown` and `rake` are parapets along a front, round a plan and up a gable. `plinth` and `band` run round a plan.
- `buttress` takes its stages as `[top height, projection]`. `pinnacle` is instanced, `crockets`, `whorl` and `leafFinial` set curled leaves anywhere.
- `stringProfile`, `copingProfile`, `labelProfile` and `bend` give moulded sections for `run` and `strip`.
- `leafCapital` puts a foliated capital with a moulded abacus on any shaft; `boss` has two rounds of leaves of the same kind.
- `carving` names a zone of its own for leaves, finials and capitals, so that no joints run across them.
- `portal` sets a doorway back through moulded orders and returns the innermost opening. Each order has a shaft on a high foot, a leaf capital and a roll in the arch. `ogeeHood` can end in level `returns` and has an `eye` below its tip. `oriel` and `blindPanels` complete a front.
- `roseWindow` is a rose with straight bars that fork into flames. It fills any opening and puts foils into the free corners, or a circle `{ s, y, r }`. `flyer` is a flying buttress in the plane of a frame, from the pier up to the wall; `open` pierces it. `perron` sets steps before a door.
- For rooms: `fan`, `rib` and `boss` build vaults, `timberTruss` an open roof, `tudorArch` with `archMoulding` a four-centred archway, `pierced` a balustrade that may climb. `inward` turns a plan into frames that look into the room.
- Zones beyond the finishes of the facade module: `lead`, `glass`, `dark`, `vault`, `timber`.

## Painted glass

Pictures are described in metres, painted on one sheet and shown in the lights of a window.

```js
const arms = { quarterly: ['gules', ['chequy', 'or', 'azure'], ['chequy', 'or', 'azure'], 'gules'], charges: [['bordure', 'argent']] }
const sheet = G.glassSheet({
  abbot: { w: .6, h: 1.2, paint: p => G.figurePanel(p, { robe: 0x3a3a44, head: 'tonsure', left: 'crozier', right: 'book' }) },
  arms: { w: .6, h: .9, paint: p => G.armsPanel(p, arms, { crest: 'eagle' }) }
})
const grid = G.window(mesh, south, light, { lights: 2, transoms: [.4] })
G.glaze(mesh, south, grid, sheet, ({ eye, row }) => eye !== undefined ? null : row ? 'abbot' : 'arms', { d: -.38, zone: 'picture' })
```

- `window` and `traceryWindow` return their lights and foils. `glaze` puts a picture behind each; `back` turns them to the room behind the front.
- `paintSheet(sheet, { coarse: 4 })` is a generator that pauses after every picture and returns the texture. A `paint` that takes long may be a generator itself; the sheet then pauses wherever it does. Use it as `map` and `emissiveMap`.
- `figurePanel`, `armsPanel`, `quarryPanel` and `eyePanel` are ready panels. `mellow` adds the unevenness of old glass. `Painting` draws your own shapes.
- A coat is a tincture or `{ field, charges, quarterly, impaling, over }`. `CHARGES` and `TINCTURES` list what is known; an unknown name throws.
- Figures are small stock types, told apart by dress and by what they hold. Inscriptions are only hinted at.

## Rooms

The same mesh builds interiors. A wall frame then runs so that `d` points into the room; the frame of a vault lies on the axis of the room.

```js
const axis = new F.Frame([-6, 0], [6, 0])
const shape = F.vault(mesh, axis, { from: 0, to: 12, span: 9, spring: 5, rise: 2.6, bays: [{ s: 3, w: 3, rise: 1.8 }, { s: 9, w: 3, rise: 1.8 }] })
F.coffered(mesh, shape, 6, 1.1)
F.vaultOval(mesh, shape, 3, 0, 1.6, 1.1)
F.chandelier(mesh, new Vector3(0, 3.6, 0), { rod: 1 })
```

- `vault` is a flattened barrel with cross vaults over the windows. The shape it returns places everything that follows the curve: `vaultStrip`, `vaultOval`, `coffered` and, with a matrix, `onVault`.
- `panelling`, `curtain`, `swag`, `chandelier` and `shadeLamp` need no vault.
- `drapery` is the curtain for a close look: pleats at the heading that open into deep, uneven folds, with a woven border on its own zone, a fringe, a frill above the rod and a tie. Its U and V count metres along the cloth, on a border across and along it. `curtain` stays for cloth under an arch and for far views.
- `bookRow` fills a shelf with single bound books, volumes of a work side by side. `bindingMaps` paints 32 bindings for them; the zone `pages` takes any plain paper.

```js
F.drapery(mesh, front, 0, .8, 0, 3, { border: .12, borderZone: 'braid', edges: ['right', 'hem'], tie: { y: 1.1, width: .3, side: 'left' } })
F.bookRow(mesh, front, 1, 2.4, .9, { depth: .2, tidy: .7 })
const binding = new MeshStandardMaterial(F.bindingMaps())
```

- `facade.html?bay=library` shows both.
- Zones without a finish in `createFacadeFinishes` are `stucco`, `gilt`, `fresco`, `oak`, `drape`, `bronze`, `candle`, `flame` and `enamel`. Pass your own materials to `toGroup`, or name other zones in the options.
- `demo/room.js` is a complete small room (`facade.html?bay=room`).

## Limits

Use a whole number of texels for `size`. The range is 4–2048 for `createFacadeFinishes` (the smallest maps use a quarter of that size), 8–2048 for `createTooledStone` and 1–2048 for `tileMaps` and `tileSteps`. The castle texture generators and `plasterAge` also accept 1–2048.

- Ornament is geometric. `cartouche` leaves its field blank and `headMedallion` is a plain stand-in of the right size. Figures and emblems belong to a sculptor.
- Parts may pass through each other. Use them for rendering, not for printing or boolean operations.
- `createFacadeFinishes` adds large soft stains in the shader. This works with `WebGLRenderer`; other renderers show the plain tiles. `createAshlar` is plain grey-white there.
