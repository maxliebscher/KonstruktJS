# Building sites

`konstruktjs/site` builds what stands around a house while it goes up: a scaffold of round poles, a frame of cast concrete, hoardings, stores and a derrick. It is a separate entry point, so other scenes do not load it.

Run `npm run dev` and open `/building-site.html`.

```js
import { Sitework, poleScaffold, hoarding, brickStack, createSiteMaterials } from 'konstruktjs/site'

const s = new Sitework({ seed: 3 })
const decks = poleScaffold(s, { to: 14, height: 11 })          // levels of the boarded lifts
hoarding(s, { to: 20, z: 6, gate: [8, 11] })
s.at(new Matrix4().makeRotationY(1.2).setPosition(30, 0, 4))   // the next front
brickStack(s, { x: 2, z: 3, layers: 12 })
scene.add(s.toGroup(createSiteMaterials()))
```

- **Frame** · +X runs along the front, Y up, +Z away from the building, whose face lies at z = 0. `at(matrix)` places the calls that follow. `ground(x, z)` gives the level of the ground in this frame.
- **Scaffold** · `poleScaffold` sets two rows of standards on boards, splices tall ones, ties ledgers and putlogs with rope and adds toe boards, guard rails, braces and a ladder through every lift. `missing` is the share of boards left out.
- **Frame** · `concreteFrame` takes the tops of the slabs in `levels`. `done(bay)` says how many are cast there, `filled` how many storeys have brick walls. The youngest slab rests on props, columns above it show bars or their boards.
- **Fence and stores** · `hoarding` with an open `gate`, `brickStack`, `boardStack`, and `heap` in any material name.
- **Derrick** · `turn` is the direction of the jib, `hook` its height, `guy` the distance of the pegs, `load` hangs a pallet of bricks on it. It returns the position of the hook.
- **Own parts** · `box`, `beam`, `pole` and `lash` of `Sitework` are what the parts above are made of.
- **Materials** · `pole`, `plank`, `timber`, `rope`, `concrete`, `brickwork`, `brick`, `rebar`, `iron`, `earth`. UVs are in metres with the grain along V, the `color` attribute tints single pieces.
- **Cost** · One mesh per material and `Sitework`. A scaffold 14 m long and 11 m high has about 50,000 triangles. `lashings: false` and `sides: 5` make it a third of that for views from afar.

The shapes follow common practice of the first half of the 20th century. They are scenery, not instructions for a safe scaffold. There are no collision surfaces and nothing moves.
