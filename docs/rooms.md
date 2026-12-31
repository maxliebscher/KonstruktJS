# Rooms behind glass

[Walk past a window](https://maxliebscher.github.io/KonstruktJS/rooms.html?view=near) or [see the street at dusk](https://maxliebscher.github.io/KonstruktJS/rooms.html?view=street&daylight=.16). Drag to change the angle, scroll to move closer and use **Day**, **Dusk** or **Night** to change the light. The second slider controls how many lamps come on.

## One pane

```js
import { Mesh, PlaneGeometry, WebGPURenderer } from 'three/webgpu'
import { createRoomMaterial } from 'konstruktjs/webgpu'

const renderer = new WebGPURenderer({ antialias: true })
await renderer.init()
const rooms = createRoomMaterial({ kind: 'renaissance', seed: 13, litShare: .3 })
const pane = new Mesh(new PlaneGeometry(1.4, 1.8), rooms)
pane.position.y = 1.85
scene.add(pane)

// From the host's clock, before the next draw
rooms.setLighting({ daylight: .14 })
rooms.setLighting({ litShare: .42 })
rooms.setLighting({ dayExposure: 4 })
```

Use the outside face, with UV from (0, 0) at bottom left to (1, 1) at top right. Rotate and scale the plane or put it in an `InstancedMesh` or `BatchedMesh`. Leave a real frame and a little reveal in front of it. One continuous rectangle spans the whole window, even when glazing bars divide it.

The room is a painted box projection behind a real glass mesh. Each view ray finds a wall, floor or ceiling and passes through up to two flat layers of furnishings. The changing overlap gives a sense of depth from the street, though a sharp angle can expose the flat layers. The material is opaque and writes the depth of the pane. The furniture has no geometry to pick, collide with or cast shadows into the scene. For a room you can enter, build the [interior in 3D](facade.md#rooms).

Use **WebGPURenderer** on native WebGPU or its WebGL 2 backend. The same TSL graph runs on both. The demo labels the fallback and drops exterior shadows there. To force it open [the WebGL 2 study](https://maxliebscher.github.io/KonstruktJS/rooms.html?backend=gl). On a plain `WebGLRenderer`, omit `rooms` and keep the original materials. The main entry and the building modules do not import TSL.

## Options

| Name | Default | Meaning |
| --- | --- | --- |
| `kind` | `'renaissance'` | `'medieval'`, `'renaissance'`, `'baroque'`, `'19th-century'`, `'workshop'` or `'modern'` |
| `seed` | 1 | Signed or unsigned 32-bit integer for the whole material |
| `depth` | 3.8 | Mean room depth in metres, 1–24. Rooms vary by up to 12% either way. |
| `glass` | By kind | `'crown'`, `'cylinder'` or `'clear'` |
| `bars` | By kind | `'lead'` diamonds, `'timber'` grid or `'none'` to leave the divisions to the joinery |
| `daylight` | 1 | From 1 in daylight to 0 at night |
| `dayExposure` | 3.5 | Difference in stops between outdoors and the room in full daylight, 0–10 |
| `litShare` | .3 | Fraction of rooms with a lamp, 0–1 |
| `lamp` | `'electric'` | `'candle'` in a dish, three-armed `'candlestick'`, `'oil'` lamp with a glass chimney, or `'electric'`: a shaded lamp, a pendant in the workshop and a drum in the modern room |
| `year` | | Picks the lamp for the date of the house: a candle before 1550, a candlestick before 1790, an oil lamp before 1890. `lamp` wins. |
| `exposure` | 1 | Factor on the painted room, lamps, bars and spill for scenes that are not exposed near 1. An environment you supply keeps its own units. |
| `environment` | From the scene | Reflected by the glass alone: a cube, equirectangular or prefiltered texture, a node, or a function `(direction, roughness) => node`. `null` gives the painted street. |
| `panels` | Painted at once | Finished paintings, see [below](#paint-the-rooms-in-a-worker) |
| `fadeDistance` | 48 | End of the fade in metres from the eye. The transition starts at 68% of this distance. |

`setLighting({ daylight, litShare, dayExposure, exposure })` changes only uniforms. Omitted values stay as they were. Each opening keeps its place in the lighting order, its lamp colour and its brightness. Each lamp dims across two percentage points as the share passes it. The fraction is a target, so a small set can differ from it. Lamp output also scales with `1 - daylight`. The host controls exterior lighting separately.

Set the exterior exposure first. In full daylight, each extra stop of `dayExposure` halves the daylight reaching the deep interior. Distance and the upper part of the glass favour reflections. You can still see into the shadows just above a nearby sill. The curtains and objects against the glass receive direct window light. This adjustment fades with the square of `daylight` and has no effect at night. Use 0 for an evenly exposed study or try `rooms.html?dayExposure=4` in the demo.

Early windows have wavy discs of glass and lead diamonds. Later houses and shops use cylinder glass and timber, modern windows a clear sheet. Each light has its own tilt. Edge dust dulls the reflection, which grows stronger at a grazing angle. Supply a cube, equirectangular or prefiltered map in `scene.environment` to reflect your surroundings. Without one, the material draws an approximate street silhouette and a pale sky that brightens as the reflected ray points higher. This cannot show actual neighbouring buildings or moving objects. Scene-wide reflection passes belong to the host.

`scene.environment` lights every standard material in the scene. If the other surfaces have baked light, give the surroundings to the glass with `environment` instead. The function form suits a box projection, where the reflection of a courtyard depends on the place of the window as well as on the direction. A cube target must not be sampled by a material that is drawn into it. WebGPU then rejects the whole pass.

The years are a rough guide to what people could buy, not a statement about a particular house. Tables and flames are painted, so all rooms with the same options share a set. Two kinds of lamp in one scene keep two sets in memory. Candles give 56% of the light of an electric lamp and a deeper colour.

## Paint the rooms in a worker

Painting takes one to one and a half seconds on a desktop processor and would hold the page for that long. `konstruktjs/rooms` has the painter without Three.

```js
import { loadRoomPanels } from 'konstruktjs/rooms'
import { createRoomMaterial } from 'konstruktjs/webgpu'

const panels = loadRoomPanels({
  year: 1605,
  createWorker: () => new Worker(new URL('konstruktjs/rooms/worker', import.meta.url), { type: 'module' })
})
const rooms = createRoomMaterial({ year: 1605, panels })
await rooms.ready // optional, the rooms are dark until then
```

Give both calls the same `year` or `lamp`, because the panels contain the lamp and the material its light. The bytes are identical to those painted on the page. If the worker cannot start, `loadRoomPanels` paints on the page and says so in the console. Not every bundler resolves a package name inside `new URL()`. With esbuild, bundle `konstruktjs/rooms/worker` as an entry of its own and pass its address. A host with a worker of its own can call `paintRoomPanels({ year })` there and transfer the buffer. A rejected promise in `panels` also rejects `rooms.ready`.

## Houses and castles

```js
import { FacadeMesh, Frame, casement, windowLights, createFacadeFinishes } from 'konstruktjs/facade'
import { logHouse } from 'konstruktjs/loghouse'
import { Stonework, ridgedHouse, createCastleMaterials } from 'konstruktjs/castle'

const front = new Frame([-3, 0], [3, 0])
const m = new FacadeMesh({ rooms })
casement(m, front, { s: 1.5, y: 1, w: 1.2, h: 1.7, roomId: 7 })
windowLights(m, front, { s: 4.5, y: 1, w: 1.4, h: 2, head: 'round', roomKind: 'baroque' }, { bars: 0 })
const finishes = createFacadeFinishes()
scene.add(m.toGroup(finishes.materials))

const cabin = new FacadeMesh()
logHouse(cabin, { rooms, openings: { front: [{ s: 2, y: 1, w: .9, h: .8, roomKind: 'medieval' }] } })
// Supply the other log-house materials as usual.

const stone = new Stonework({ rooms })
ridgedHouse(stone, {
  quad: [[0, 0], [8, 0], [8, 5], [0, 5]], base: 0, eaves: 4,
  openings: { 0: [{ u: 2, v: 1, w: 1.3, h: 2, back: 'glass', roomKind: 'workshop' }] }
})
scene.add(stone.toGroup(createCastleMaterials()))
```

- A `FacadeMesh` passes its material through `repeat` and `bake`. Pass `{ rooms }` directly to `casement`, `windowLights` or `logHouse` to opt in just that part. The builder keeps the frame, mullions and physical bars. The window replaces the closed recess and cloth. For an open casement the room sits behind the swung wings and the glass effect across the opening is suppressed.
- A `Stonework` uses rooms on `back: 'glass'` openings throughout a house, tower or fort. Boards, dark recesses and hollow ruins retain their usual treatment. Hand-built `glass` quads keep their original material. When both are present the room geometry gets a separate `glass:rooms` slot.
- On the opening, `roomKind` overrides the style and `roomId` sets a stable integer from 0 to 16777215. The default comes from the sill at the wall face in the builder's coordinates. Opening the casement or moving the finished mesh leaves it unchanged. Separately built copies at identical local coordinates repeat their rooms. Give them different IDs, for example `houseIndex * 100 + windowIndex` for houses with fewer than 100 windows, or use instances.
- The builders leave existing UVs alone. For custom merged panes, set the float attribute `roomPane` to four components per vertex. Use normalised window U and V, the same address on all vertices of one window, and 0 for the material's kind. Without that attribute a standalone mesh uses its ordinary UVs and address 0. Instances vary by slot. Batched meshes use the stable indirect instance ID, so sorting does not reseed them.
- Builders borrow the material. Remove the meshes and dispose of their geometries and regular finishes normally. Call `rooms.dispose()` after the last user. The last room material releases the shared paintings. Host environment textures remain yours.

## Light on the sill and street

The optional `rooms.spillNode` adds a faint warm contribution to an existing surface. Give each receiving vertex a `roomSpill` attribute with the opening's ID, its kind and a linear strength. The kind is 0 for the material default or 1–6 in the order listed above. For example, the following lights the inward-facing return of a reveal beside window 7.

```js
import { Float32BufferAttribute, MeshStandardNodeMaterial } from 'three/webgpu'

const { position, normal } = reveal.geometry.attributes
const weights = new Float32BufferAttribute(new Float32Array(position.count * 3), 3)
for (let i = 0; i < weights.count; i++) {
  const inward = Math.max(0, normal.getX(i)) // left jamb facing +X
  weights.setXYZ(i, 7, 0, .08 * inward)
}
reveal.geometry.setAttribute('roomSpill', weights)
const stone = new MeshStandardNodeMaterial().copy(reveal.material)
stone.emissiveNode = rooms.spillNode
reveal.material = stone
```

The same uniforms drive the pane and the receiving vertices. For instances, use matching instance slots on both meshes. On a shared pavement choose one nearby opening at each vertex and taper the weight to zero outside its reach. Light interpolates over the existing triangles, so a single long quad cannot show several separate pools. The host chooses the surfaces and weights. There is no shadow or visibility test for the spill.

The [street example](../demo/rooms-street.js) assigns the 48 upright windows to their sashes and stonework, and the 12 ground-floor windows to the paving. Set `?spill=0` to omit the attributes and the effect. The separate street lantern comes on at dusk. The demo places a single short-range point light inside it, independent of the share of lit rooms.

## What a pixel costs

The view ray starts on the glass. Screen derivatives of the position and window coordinates give two axes with their lengths in metres, after the object and instance transforms. Three exit distances suffice, one for each axis. The first hit selects the back, a side, the floor or the ceiling. Furniture and the lamp occupy one cutout plane. Cloth, shutters, jars and flowers share another just behind the sill. Only layers in front of the hit contribute. Daylight falls with depth and distance from the aperture. The shaded lamp lights nearby surfaces with distance falloff. There are no people.

At creation, the CPU builds small reliefs from boards, turned profiles, fabric folds and other shapes. Heights give surface normals, glints and soft contact shadows from up to 24 neighbours per texel. The cutouts use four subpixel samples and store premultiplied colour. The reusable scratch arrays total 3.25 MiB and can be collected after generation. The more detailed paintings increase this one-time CPU work. Three builds the mipmaps on upload. The fine net selects a coarser level early so the weave averages away before the folds do.

| Work | Cost |
| --- | --- |
| Per glass vertex | Up to nine hashes for the seeded choices and light. A `BatchedMesh` also looks up the stable instance index. |
| Near and through the fade | Four vector derivatives and **1–4 trilinear array samples**, each covering up to eight texels. The curtain layer always runs. Sill objects need a second sample inside their bounds. When the deep room is visible, add a box exit, a surface sample and a second plane for the furniture. Only rays reaching that cutout read it. Lighting, glass, Fresnel and bar coverage add arithmetic. |
| Reflection | One extra lookup for a cube or equirectangular map, up to two for Three's prefiltered cube-UV map. A custom environment node has its own cost. The fallback uses arithmetic for the sky, with the opposite facades evaluated only near the horizon. |
| At and beyond `fadeDistance` | **Zero texture samples** and no room intersections. The bar filter, a vertical sky gradient, curtain edges and a lamp pool still take arithmetic. Both views run during the fade, sharing the bar calculation. Neighbouring pixels can share execution across branches. |
| Optional spill | Three hashes per receiving vertex, one interpolated colour and an emissive contribution. A float attribute costs 12 bytes per receiving vertex. No additional light, texture, pass or draw. |
| Storage | One shared 256 × 256 × 29 RGBA8 array, 7.25 MiB of generated bytes and about 9.67 MiB on the device including mipmaps. Builder metadata costs 16 bytes per glass vertex. |

The deep room fades out when its light contribution becomes negligible, for instance behind bright reflections or in an unlit room at night. This leaves curtains and sill objects visible. Moving the exposure or lamp controls brings the room back gradually.

The room adds no geometry, extra render pass or per-window draw. A merged or instanced pane batch takes one draw per pass. Three can split `BatchedMesh` submissions depending on the backend and multi-draw support. Full-screen glass still has a substantial fragment cost. The distant pattern and the fallback reflection use more arithmetic than flat colours. These are operation and storage counts. Actual frame rates depend on the scene and device.

A curved front uses a local tangent for each triangle. For a continuous view across a window, keep its glass coplanar.

The demo batches 48 facade windows, two rooflights and six door transoms into one glass draw. Each transom shows just the top of an entrance hall. Before culling, the street geometry accounts for 35 draws and 106,902 triangles, including all instances. Refreshing the cached sun shadow adds up to 18 draws and 35,175 triangles on WebGPU. These counts exclude the sky and output pass. Exterior material maps add about 3.52 MiB including mipmaps, separate from the room array, shadow map and render targets.

## Checks and reference

`tests/rooms.test.js` compares the shared ray expressions with raycasts into real boxes and builds the node graph for both backends without opening a graphics context. On a graphics machine with Chrome, run `node --max-old-space-size=2500 tools/rooms-photos.mjs` to save ten 1920 × 1080 views to `test-results/rooms/`. Add `--gl` for the fallback or `--dist` for a built site. Watch the lamp move behind the fixed bars in views 4–6. View 8 raises the lit share to 60% to show light through the roof curtain. The last two views use 30% and frame the same 50 windows from 60 m and 26 m.

The virtual-wall method follows Joost van Dongen, *Interior Mapping: A New Technique for Rendering Realistic Buildings*, Computer Graphics International, 2008. The TSL implementation and all panel designs are original to this project.
