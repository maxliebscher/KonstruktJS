# Facade ornament

`konstruktjs/facade` builds the recurring parts of brick and stone fronts from the sixteenth to the early twentieth century: scrolled gables, volutes, obelisks, balustrades, quoins, cornices, columns, shell and strapwork ornament, stone cross windows, dormers and chimneys. It is a separate entry point, so garden scenes do not load it.

Run `npm run dev` and open `/facade.html` to see one made-up bay with every part.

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

## The mesh

`FacadeMesh` collects triangles by material zone with UVs in metres. `face`, `slab` and `box` make walls and blocks, `run` draws a moulding along a plan line with mitred corners, `strip` along a curve on the front, `lathe` turns a profile. `repeat` builds a part once and draws it instanced; balusters, consoles and quoins use it. `toGroup(materials, { scale })` needs a material for every zone in use and names the missing one otherwise.

## Gables

`scrolledGable` takes the measured right half of the outline from the foot to the crown, `[distance from the axis, y]`. It mirrors the outline, cuts the openings and lays the coping. Volutes, obelisks, `finial` and cornices are separate calls, because their places differ from gable to gable.

## Windows and finishes

`windowLights` draws stone mullions (`cols`, `rows`), horizontal glazing bars (`bars`) and thin vertical ones (`uprights`) in one opening. `createFacadeFinishes({ variation })` sets how much single bricks differ: 1 is lively hand-made brick, 0 one even firing.

## Limits

- Ornament is geometric. `cartouche` leaves its field blank and `headMedallion` is a plain stand-in of the right size. Figures and emblems belong to a sculptor.
- Parts may pass through each other. Use them for rendering, not for printing or boolean operations.
- `createFacadeFinishes` adds large soft stains in the shader. This works with `WebGLRenderer`; other renderers show the plain tiles.
