# Bastioned forts

Open `/starFort.html` with `npm run dev`. Choose a regular pentagon, a hexagon with ravelins or an irregular dry town enclosure. Air, Glacis, Eye level, Rampart, Salient, Parade, Street, Battery and Covered way are fixed cameras. Eye level is 1.7 m above the bridge. Rampart is 1.7 m above the terreplein.

```js
import { Stonework, createCastleMaterials, reflectFortWater, starFort, starFortPlan } from 'konstruktjs/castle'

const options = { sides: 6, sideLength: 350, seed: 7, town: 'dense', orillons: true, ravelins: true }
const plan = starFortPlan(options) // survey only, no mesh
const s = new Stonework()
const fort = starFort(s, options)
const group = s.toGroup(createCastleMaterials())
scene.add(group)
const release = reflectFortWater(group, fort) // optional WebGL reflection
```

As with [castle walls](castle.md), dimensions are in metres. The plan and geometry work in Node. The optional reflection helper needs a browser canvas. Reuse the castle material dictionary between sites. Each wet site needs its own reflection helper. The fort is static. Changing detail means rebuilding, with no update loop.

### Views from the visual review

![Air view of a regular pentagon and the cleared belt](media/star-fort-air.webp)

| Bridge at 1.7 m | Salient and wet ditch |
| --- | --- |
| ![Gate from the timber bridge](media/star-fort-gate.webp) | ![Masonry and sentry turret reflected in the ditch](media/star-fort-salient.webp) |
| ![Parade ground and commandant’s house](media/star-fort-parade.webp) | ![Irregular town, dry moat and surrounding fields](media/star-fort-town.webp) |
| Parade ground | Irregular town |
| ![Battery and shot](media/star-fort-battery.webp) | ![Wet hexagon with ravelins](media/star-fort-hex.webp) |
| Battery | Hexagon with ravelins |

![Turf and wagon ramp at walking height](media/star-fort-rampart.webp)

## Setting out the fronts

The reference is the conventional construction of Vauban’s first system taught in the permanent fortification section of Charles Hutton’s *A Course of Mathematics*. Historical variations exist. The comparison here uses ratios, independent of the local length of a toise. No historical survey or plate is bundled.

1. Draw the exterior side AB between successive bastion tips. The common 180-toise front is about 351 m. Our default is 350 m. The side length is measured between salients, never along the curtain.
2. At the midpoint drop an inward perpendicular of length AB/8 for a square, AB/7 for a pentagon or AB/6 for six or more sides. Draw the two lines of defence from A and B through its foot.
3. Lay off a face of 3 AB/10 along each line. These endpoints are the shoulders. Project each shoulder at right angles onto the opposite line of defence. Join the projections to make the curtain.
4. For a regular polygon the included angle at a salient equals the polygon’s interior angle minus twice the defence angle. For an irregular polygon subtract the two adjoining defence angles from the local interior angle.

For a 360 m side, the numerical checks in `tests/star-fort.test.js` recover the following perpendiculars and faces from generated points. They also check both incidence and orthogonality using vector products. The last two columns are derived lengths rounded to centimetres.

| Sides | Perpendicular | Defence angle | Face | Flank | Curtain |
| --- | ---: | ---: | ---: | ---: | ---: |
| 4 | 45 m | 14.036° | 108 m | 36.49 m | 132.75 m |
| 5 | 51.43 m | 15.945° | 108 m | 41.84 m | 129.32 m |
| 6+ | 60 m | 18.435° | 108 m | 49.04 m | 124.07 m |

These checks concern the enceinte. Profiles, outworks, bridge and buildings are design choices. The model uses a 12 m deep rampart with a 6 m walk above the court, a 1.65 m batter over 10 m of masonry and a 4 m deep ditch. Water stands 2 m below the bridge. The counterscarp follows the extended faces with room around the shoulders. Each ravelin projects 19% of the exterior side from the curtain line. The first front stays clear for the entrance.

## Site and options

```js
const town = starFortPlan({
  outline: [[-150,-260], [178,-244], [331,-20], [182,232], [-106,291], [-305,61]],
  defenceAngle: [16,17,18,19,17,16],
  ravelins: true
})
```

- `sides` defaults to 5. Use 4–24 fronts, each 180–800 m long. `outline` replaces the regular polygon with freely placed [x, z] salients. Closure is implicit or repeat the first point. Supply clockwise order with north at −z to keep the first side as the entrance. The builder reverses counterclockwise input before assigning angles and gate.
- `defenceAngle` is the angle in degrees between exterior side and face, either one number or one per clockwise front, 12–21°. Omitting it uses the table above. Both faces on a front use the same angle.
- Set `town: true` on `starFort` for 14 enclosed blocks of four plain houses. The default is false. All three examples use `town: 'dense'` to add housing along a grid aligned with the gate front, kitchen gardens and magazines in eligible bastions. The grid skips the central axis, court, service yards and a margin along the inner bank. The extension covers at most 21 by 21 lots around the centre. The plot survey returned by `starFort` is separate from the exterior construction returned by `starFortPlan`.
- `wet` defaults to true. `orillons` and `ravelins` default to false. `seed` defaults to 1 and changes the planting, drain positions, house proportions and masonry registration while preserving the perimeter.
- `detail` defaults to `'full'`. `'low'` retains the circulation layout and omits small fittings, individual planks and quoin courses. `'far'` simplifies parapets and omits access runs, casemates, traverses and sentry turrets. Use it for distant views.
- `tips`, `trace`, `inner`, `counter` and `islands` give the plan outlines. Each front contributes five points to `trace` in order from salient through shoulder, curtain ends and opposite shoulder. Each entry in `fronts` gives the curtain endpoints, defence angle, exterior length and central ditch span.
- Leave room for the earthworks and the court. Crossed traces and collapsed inner edges are rejected. Severe concavities, narrow necks and very acute corners can still crowd the outworks or buildings. Check these on the actual site. Keep surrounding terrain below the ditch bottom within the footprint.

## The court

The parade lies on the gate axis. Flanking barracks, the portico of the commandant’s house, the chapel and arsenal face the paved ground. The well stands to one side. The powder store has a separate brick enclosure. Service buildings follow curtains long enough to keep the access runs clear. `fort.court` reports the centre, scale and building footprints in perimeter order. Only buildings are listed in `plots`. The magazine wall, avenues, well and other fittings are separate.

The layout reserves 40 m inside the rampart and fits the core within a 125 m radius at unit scale. Below 0.72 scale there is no space for town blocks. Below 0.43 the generator retains only compact gate-side quarters and returns an empty plot list. This fit assumes a usable central court. It cannot subdivide arbitrary concave town sites into streets automatically.

## Walking and rendering

`routes` contains [x, y, z] endpoints for the open gate and, in full and low detail, one ramp and stair per curtain. The drawbridge is shown down. A ramp rises 6 m in 36 m. The stair has 32 risers. The mesh walk test samples past both landings at 21 cm intervals with a 22 cm step limit and 1.95 m of vertical clearance. These routes describe access lines, not a navigation mesh. Full-detail casemates have recessed doors. Low-detail casemates have closed backs. The guns are static props. The barracks, powder store and sentry boxes are exterior models.

Full detail includes bevelled masonry beds with alternating corner stones, drain plants, reeds, palisades, wagons, woodpiles and stacks of shot. Individual joints within each course are shaded in the material. Low detail uses the same building plots, but simpler tree crowns and guns. Far skips the trees, guns and fittings. Custom material dictionaries need the new `canopy`, `leaf`, `track`, `scarp`, `grass` and `water` entries. The procedural colour and weathering shaders use Three.js WebGL material hooks.

Water has a procedural fallback. For reflections call `reflectFortWater(group, fort)` once on a dedicated wet fort group after `toGroup`. It swaps the water mesh for a Three.js planar reflector, rendering an extra 768 × 512 view and using a shoreline mask from the plan to suggest depth. Ripples are static. Call `release?.()` before disposing the original geometry. A dry fort returns undefined. On wet sites `fort.inlet` gives the endpoints of the counterscarp segment with the feeder opening at its midpoint. The example runs a stream from the west to that opening. The channel and its crossings are scenery, with no simulation or walk test.

The example paints strip fields, meadows and the road network on a 3072² canvas. The village, orchards, instanced woodland, lighting, sky, cloud shadows and screen-space contact shading also belong to the example. This landscape fits the three demonstration sites. The outer road junctions, woodland clearings and farm plots are not a general terrain solver. It renders on selection or resize.

Run `node --test tests/star-fort.test.js` and `node tools/measure-star-fort.mjs`. The latter times planning through Three.js group construction with materials already supplied and counts indexed triangles and one main-pass draw per material mesh. Texture baking, shader compilation, shadows and the example landscape are separate costs.

### Measured cost

Wet hexagon, 350 m side, dense town, ravelins and orillons, seed 1. Measured on a Linux x64 cloud machine with an Intel Xeon Platinum 8573C, Node 24.22.3 and Three.js r185. Times are medians of 11 builds per level after one warm-up. The WebGL figures are from the isolated fort in the air camera without shadows or the optional reflector.

| Detail | Indexed triangles | Draw calls | Build |
| --- | ---: | ---: | ---: |
| Full | 671,642 | 21 | 1785.4 ms |
| Low | 237,486 | 21 | 659.5 ms |
| Far | 12,568 | 18 | 33.9 ms |

Chromium with SwiftShader reported 2,523,594 submitted triangles and 119 calls for a complete 540 × 330 aerial frame of the full example. This includes the landscape, shadow map, reflection and contact pass. Repeated passes count the same geometry again. These measurements do not predict frame rate on a GPU. Build once and reuse the group.
