# Laid paving

`konstruktjs/paving` lays setts, slabs and kerbs stone by stone on any ground you describe. Use it where `road`, `street` and `plaza` are too regular: worn streets, courts, bent kerbs with a lowered crossing, channels and repairs. It is a separate entry point, so other scenes do not load it.

Run `npm run dev` and open `/paving.html`. Add `?view=near` for a close view.

```js
import { createPaving, createPavingMaterial } from 'konstruktjs/paving'

const material = createPavingMaterial(), line = [[-10, 0], [0, 0], [10, 3]]
const street = createPaving({ line, band: [0, 5], bond: 'along', height: (x, z) => ground(x, z), material })
const kerb = createPaving({ kind: 'kerb', line, band: [-0.3, 0], height: x => Math.abs(x) < 2 ? 0.03 : 0.12, material })
scene.add(street.group, kerb.group)
// Before each frame
street.update(camera); kerb.update(camera)
```

- **Line and band** · `line` holds `[x, z]` points in metres; bends are rounded. `band` gives the covered offsets to the right of the line. Negative values lie on the left.
- **Kinds** · `setts`, `smallSetts`, `slabs` and `kerb`. `pavingKinds` holds their measures. Pass single fields such as `course`, `length`, `gap` or `palette` to change them. `bond` lays rows `'across'` or `'along'` the line.
- **Ground** · `height(x, z)` returns the finished ground. Each stone takes its slope from four points, then its own small tilt and height error. Keep your ground mesh 20 to 30 mm lower and give it the colour of the joints.
- **Mask** · `mask(x, z)` keeps the stones whose centre returns `true`. Use it for buildings, covers and changes of surface.
- **Look** · `look(x, z, random)` returns `tone`, `tint`, `damp`, `wear` and `sink` for a stone. Damp stones get dark and glossy, worn ones smoother. `sink` lowers a stone in metres.
- **Cost** · Stones are instanced in chunks of 9 m. `update(camera)` shows full stones (56 triangles) within `near` metres, 16 by default, and plain ones (12 triangles) beyond. Both keep place, slope and colour.

Stones at the edge of a mask keep their full size. `createPavingMaterial` needs `WebGLRenderer`; with `WebGPURenderer` pass your own `material`. Paving has no walkable surface: use your ground height.
