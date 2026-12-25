# Tiled roofs

`konstruktjs/roof` lays roofs tile by tile on any flat polygon and round towers and apses. Use it for planes that `gardenPortal` and `gazebo` do not cover: hips, valleys, dormers, gables with a notch, cones and bell roofs. It is a separate entry point, so garden scenes do not load it.

Run `npm run dev` and open `/roof.html` to see every tile kind.

```js
import * as THREE from 'three'
import { TileRoof } from 'konstruktjs/roof'

const roof = new TileRoof()
roof.plane([[-3, 3, 2.5], [3, 3, 2.5], [3, 6, 0], [-3, 6, 0]])
roof.plane([[3, 3, -2.5], [-3, 3, -2.5], [-3, 6, 0], [3, 6, 0]], { seed: 2 })
roof.ridge([-3, 6, 0], [3, 6, 0])
roof.turned([[2, 0], [1.3, 1], [.05, 4]], { centre: [7, 3, 0], sides: 8, ribs: true })

const plain = color => new THREE.MeshStandardMaterial({ color, roughness: .9, vertexColors: true })
scene.add(roof.toGroup({ tile: plain(0xffffff), slate: plain(0xffffff), bed: plain(0x4a3a30), mortar: plain(0x9a8f80) }))
```

- **Planes** · Corners are `[x, y, z]` in metres and may run either way round. Courses start at the lowest corner. The polygon may be concave. `skip(along, up)` leaves tiles out, for example under a chimney or where tiles are missing. `sag` in metres lets an old roof wave. `size` scales the tile, for example 0.65 for small wall slates. `cut: true` narrows the last tile of every course to the edge, so that nothing stands over a hip or a party wall.
- **Kinds** · `beaver` is the plain tile with a rounded tip, laid in double lap. `diamond` and `square` are slates. `roman` pairs flat pans with hollow covers, `hollow` uses hollow tiles above and below, both in straight files that taper on a turned roof. `tileKinds` holds their spacing.
- **Ridges and hips** · `ridge` takes the lower end first. Pass the mean direction away from both planes as `up` on a hip. `mortar: null` lays the tiles dry.
- **Turned roofs** · `profile` lists `[radius, height]` from the eave upwards. `sides` gives flat facets and `ribs` covers their edges. `from` and `to` limit the angle, anticlockwise from +x seen from above.
- **Colours** · `roofPalettes.clay` and `.slate` mix base, weathered and replaced tiles. Pass your own with the same fields. Each tile gets one instance colour.
- **Cost** · Tiles are instanced, one draw per kind and length. Heads are cut at ridges and hips in steps of 20 mm. A 6 × 4 m plane has about 800 tiles. `new TileRoof({ detail: 'low' })` keeps the places and simplifies the tip.
- **Other hosts** · `roof.instances` lists geometry, matrices and colours by kind, `roof.surface(zone)` returns the closed surface below.

Tiles at a hip or verge keep their full width. Cover the edge with `ridge` or a board.

## Courses on a roof you already have

`courses` steps a finished geometry into overlapping courses instead of laying single tiles. It suits large slate roofs, domes and roofs seen from the street: the texture shows the slates, the steps give the edge its shadow.

```js
import { courses } from 'konstruktjs/roof'

roofMesh.geometry = courses(roofMesh.geometry, 1 / 9, .011) // courses of 11 cm, lifted by 11 mm
```

V has to count metres up the slope. `FacadeMesh` writes it that way for planes. Let the height of a course match the texture. Every course adds two to four triangles per strip, so keep the plain geometry for the distance.

## Valleys

Roofs are often drawn as slopes that simply run through each other. `findValleys` computes the hollow lines between them, `valleyGutters` lines them with sheet metal.

```js
import { findValleys, valleyGutters } from 'konstruktjs/roof'

const gutters = new Mesh(valleyGutters(findValleys(roofGeometry), { width: .2 }), lead)
```

Pass the plain geometry, before `courses`, with y up and in metres. Ridges, hips and level creases are left out. A line that lies hidden inside the roof is found as well. `valleyFaces` returns the single faces for a mesh of your own, such as `FacadeMesh.polygon`.
