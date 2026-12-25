# Classical orders

`konstruktjs/classical` adds carved capitals, columns with entasis, moulded sections, modillions and vase balusters to a `FacadeMesh`. It is a separate entry point, so other scenes do not load it. For light columns in the distance use `column` and `balustrade` of `konstruktjs/facade`.

```js
import { FacadeMesh, Frame, createFacadeFinishes } from 'konstruktjs/facade'
import { carvedColumn, modillions, moulding, vaseBalustrade } from 'konstruktjs/classical'

const mesh = new FacadeMesh(), front = new Frame([-3, 0], [3, 0]), { materials } = createFacadeFinishes()
for (const s of [.5, 2.2, 3.8, 5.5]) carvedColumn(mesh, front.at(s, 0, 0), { height: 4.4, order: 'corinthian', carving: 'carved' })
mesh.run([[-3, 0], [3, 0]], moulding([0, 0], ['ovolo', .06, .06], [.3, .06], [.3, .16], ['recta', .42, .28], [0, .32]), 'stone', { y: 4.7 })
const carved = Object.assign(materials.stone.clone(), { vertexColors: true })
scene.add(mesh.toGroup({ ...materials, carved }))
```

- `carvedColumn` stands on a square plinth with an attic base. `height` is the whole column, `radius` that of the shaft at its foot. Equal columns are drawn instanced.
- `capital('corinthian' | 'ionic')` returns the carving alone as positions, normals, shade and index. The Ionic capital has four corner volutes, so it looks the same from every side.
- Hollows are darkened by vertex colours. Give the `carving` zone a material with `vertexColors: true`.
- A full Corinthian capital has about 66,000 triangles and takes about a second to carve, once per size. `detail: 'low'` has 32,000 and is meant for more than ten metres.
- `moulding` joins points by straight lines or by `recta`, `reversa`, `ovolo`, `cove` and `torus`. The result fits `run` and `ledge`. `atticBase`, `shaft` and `vaseProfile` are sections for `lathe`.
- `vaseBalustrade` climbs with a stair when `rise` is set. The balusters stay upright on small wedges.
- `rampBalustrade` follows any line of points in space: curved flights, winders, a bend round a landing. `cap` gives the handrail its own zone. `sweep` moves any upright section along such a line, for example the string of a stair.
- `modillions` sets scrolled consoles below a cornice.
- `Clay` is the kernel behind the capitals. Balls, tubes and own distance functions melt into each other and become one surface; `cut: true` carves. `mirror` and `fold` save work on symmetric forms.

`/classical.html` shows a portico, an Ionic pair, a stair and a curved flight.
