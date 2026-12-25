# Ruins

`konstruktjs/ruin` breaks a finished Three.js group, whatever built it: the [facade](facade.md) or Gothic modules, a loaded model, your own meshes. It cuts everything along a ragged surface, gives the walls a rough core and scatters debris on a heap. For castle walls that are planned as a ruin from the start, use the `cut` of [konstruktjs/castle](castle.md).

Run `npm run dev` and open `/ruin.html` for a small church beside its ruin, `/ruin.html?view=near` for the break. The [source](../demo/ruin.js) is short.

```js
import { breakGroup, debris, heap } from 'konstruktjs/ruin'

// Metres to the break: positive where the masonry stands. Here 9 m high on the left, 3 m on the right.
const keep = (x, y, z) => 6 - x * .6 - y
scene.add(breakGroup(house, keep, { core, thick: .7, walls: /^(stone|brick)/ }))

const rubble = heap([[4, 1, 2.2, 6], [-2, 3, .8, 4]])
scene.add(debris(rubble, [-7, -6, 11, 8], [
  { size: [.5, .28, .34], count: 1500, colours: [0xb9aa88, 0xa59674] },
  { size: [.18, .2, 3.2], count: 60, colours: [0x6b5640], tilt: .35, rough: .1 }
]))
```

- **`breakGroup(source, keep, options)`** returns a new group and leaves the source untouched. Materials are shared. `keep(x, y, z)` works in the space of the source group.
- **`breakSteps(source, keep, options)`** does the same as a generator with a pause every 200 triangles; its return value is the group. Run it in slices when a house is broken while the page is in use, and leave the source alone until it is done.
- **Walls.** Meshes whose name matches `walls` are taken for the outer skin of a wall `thick` metres deep. They get a back and a rough edge in the material `core`. Set `core` to both sides. Keep thin ornament in meshes with other names, or it gets a core as well.
- **Everything else** is cut only. Pieces under 3 m that the cut leaves hanging in the air are dropped. Instances stay or fall as a whole.
- **`ragged`** scales the uneven edge, about 1.7 m up or down at 1. With 0 the cut follows `keep` exactly.
- **`heap(cones)`** gives the height of a heap over the ground. Use the same function for the mesh of the mound and for `debris`, which returns one instanced mesh for each kind of piece.
- **Limits.** Triangles near the break are divided to about 0.7 m, so a large house grows by some ten thousand triangles. The break is not a simulation: nothing checks whether the rest would stand.
