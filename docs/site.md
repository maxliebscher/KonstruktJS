# Building sites

`konstruktjs/site` builds what stands around a house while it goes up: a scaffold of round poles, a frame of cast concrete, hoardings, stores and a derrick. It also has the parts of a timber yard. It is a separate entry point, so other scenes do not load it.

Run `npm run dev` and open `/building-site.html`, `/building-site.html?view=yard` for the timber yard or `?view=garden` for huts and wire fences (`&detail=low` shows it simplified).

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
- **Shed** · `openShed` starts at `x` with its front posts at `z` and reaches back by `depth`. `eave` is the top of the wall plate, so 0.2 m less is free below it; the ridge lies `rise` higher. `roof` is `'felt'` (tarred strips between three-edged battens) or `'boards'` (joints covered by a second layer). `back` is `'boards'` or `'open'`, `ends` is `'boards'`, `'gable'` (boarded above the tie beam only), `'render'` or `'open'`, also as a pair. `stock` is the share of bays with a stack in them.
- **Drying stack** · `lumberStack` lays boards along x with stickers across, so light falls through it, under a sloping cover. `leaning` boards rest on its front. It is centred at `x`, `z` like `boardStack`.
- **Panel** · `billboard` is a painted board on struts. Lettering is up to the host.
- **Garden hut** · `gardenHut` has its front at `z` like the shed. `form` is `'gable'` with the ridge along the front or `'lean'` with the high side in front, `roof` is `'felt'`, `'boards'` or `'metal'` (corrugated sheets with rust). `door` and `window` say where along the front the openings lie from 0 to 1, `false` leaves one out. They keep to the joints of the boards, and a window that would meet the door is left out. `trim` tints door, frames and corner boards, `pipe` adds a stove pipe.
- **Wire fence** · `wireFence` strains wire between round posts and weaves a mesh of real wires. Show the mesh within some 20 m only: `detail: 'low'` keeps posts and the top wire.
- **Far views** · `detail: 'low'` keeps outline, dark gaps and roof lengths of sheds, stacks, panels and huts. `painted()` gives one geometry with full vertex colours for a plain material, from `siteTones` or your own table.
- **Own parts** · `box`, `beam`, `face`, `slab`, `pole` and `lash` of `Sitework` are what the parts above are made of.
- **Materials** · `pole`, `plank`, `timber`, `rope`, `concrete`, `brickwork`, `brick`, `rebar`, `iron`, `earth`, `felt`, `render`, `panel`. UVs are in metres with the grain along V, the `color` attribute tints single pieces, `tint` takes a number or three factors.
- **Cost** · One mesh per material and `Sitework`. A scaffold 14 m long and 11 m high has about 50,000 triangles. `lashings: false` and `sides: 5` make it a third of that for views from afar. A shed of 40 by 16 m has about 24,000 triangles without stock (260 in low detail), a stack of 22 layers 3,500 (132). A hut has 3,500 to 7,500 (40), ten metres of wire fence with a mesh of 7 cm 2,500 (150).

The shapes follow common practice of the first half of the 20th century. They are scenery, not instructions for a safe scaffold. There are no collision surfaces and nothing moves.

## Historic timber scaffolding

Open [the scaffold view](../building-site.html?view=scaffold) with the development server. Add `&detail=low` for the distant model.

```js
import { Sitework, createSiteMaterials, timberScaffold, timberLadder } from 'konstruktjs/site'

const s = new Sitework({ seed: 11 })
const { decks, ladders, holes } = timberScaffold(s, {
  form: 'corner', bays: 6, lifts: 3, bay: 2.5, lift: 2.2, gap: 0.35,
  ladderBays: [1, 4], putlogHoles: true, hoist: true, toeBoards: true
})
scene.add(s.toGroup(createSiteMaterials()))

const loose = new Sitework()
const route = timberLadder(loose, { height: 3, run: 0.9, heading: Math.PI / 2, rungs: 'split' })
```

- **Layout** · Dimensions are metres. A straight front starts at the origin and runs along +X. A corner turns toward −Z after half the bays, rounded down. A tower is a closed polygon centred at the origin with its first face toward +Z. Its wall apothem is `bay / (2 * Math.tan(Math.PI / bays))`. The two standard rows stand `gap` and `gap + 1.42` from the wall. The ground is level at Y = 0.
- **Dimensions** · Choose 1–96 bays (at least 2 for a corner and 6 for a tower), 1–10 lifts, bay width 1.5–3.5, lift height 1.9–2.8 and gap 0.25–1. Full detail supports up to 192 bay/lift pairs. Defaults are 4 bays (10 for a tower), 3 lifts and the dimensions above.
- **Parts** · `braces`, `guards` and `decks` default on. Leaving out the decks also removes toe boards and ladders. `toeBoards`, `hoist` and `putlogHoles` default off. The last adds a 30 cm brick wall with open sockets and extends the end putlogs into them. It does not cut a host mesh. Each hole gives the centre on the wall face and the back of the inserted pole.
- **Access** · `ladderBays` defaults to `[0]`. Use `[]` for uninterrupted decking. Each chosen bay serves every lift through alternating openings. Allow at least `1.58 + 0.29 * lift` metres of bay width for the next pair of feet. A separate ladder starts at `x, y, z` (defaults to the origin) and climbs along +X at zero heading, turning toward +Z in radians. Horizontal run is 25–50% of height, default 30%. The stiles project 55 cm above the landing. Both generators accept round or split rungs.
- **Figures** · All returned points are plain XYZ triples local to the current site frame. Apply the same placement matrix to them as to the geometry. Bays start at zero and lifts at one. Each deck gives four perimeter corners at nominal walking height, ignoring board seams and millimetre changes in thickness. Use all three patches around a hatch to keep the opening clear. Ladder start and end are centreline points at foot and deck height. Step sideways onto the adjacent full strip after climbing. No character controller or physics is included.
- **Finish and cost** · `age` (0.5) darkens the wood. `irregularity` (0.6) varies pole cuts, tints, board widths and thicknesses. Both take 0–1. Full detail batches by material, including the rope windings. Low detail uses square sections, broad deck pieces and no lashings. Use `s.painted()` with a vertex-colour material for one draw call.
