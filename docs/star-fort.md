# Bastioned forts

Open `/starFort.html` with `npm run dev`. Choose a regular pentagon, a hexagon with ravelins or an irregular dry town enclosure. Air, Glacis, Eye level, Rampart and Salient are fixed cameras. Eye level is 1.7 m above the bridge. Rampart is 1.7 m above the terreplein.

```js
import { Stonework, createCastleMaterials, starFort, starFortPlan } from 'konstruktjs/castle'

const options = { sides: 6, sideLength: 350, seed: 7, orillons: true, ravelins: true }
const plan = starFortPlan(options) // survey only, no mesh
const s = new Stonework()
const { routes } = starFort(s, options)
scene.add(s.toGroup(createCastleMaterials()))
```

As with [castle walls](castle.md), dimensions are in metres. The plan and geometry work in Node. The procedural material factory needs a browser canvas. Reuse its result between sites. The fort is static. Changing detail means rebuilding, with no update loop.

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
- `wet` defaults to true. `orillons` and `ravelins` default to false. `seed` defaults to 1 and changes masonry texture registration while preserving the survey.
- `detail` defaults to `'full'`. `'low'` retains the circulation layout and omits small fittings, individual planks and quoin courses. `'far'` simplifies parapets and omits access runs, casemates, traverses and sentry turrets. Use it for distant views.
- `tips`, `trace`, `inner`, `counter` and `islands` give the plan outlines. Each front contributes five points to `trace` in order from salient through shoulder, curtain ends and opposite shoulder. Each entry in `fronts` gives the curtain endpoints, defence angle, exterior length and central ditch span.
- Leave room for the earthworks and the court. Crossed traces and collapsed inner edges are rejected. Severe concavities, narrow necks and very acute corners can still crowd the outworks or buildings. Check these on the actual site. Keep surrounding terrain below the ditch bottom within the footprint.

## Walking and rendering

`routes` contains [x, y, z] endpoints for the open gate and, in full and low detail, one ramp and stair per curtain. The drawbridge is shown down. A ramp rises 6 m in 36 m. The stair has 32 risers. The mesh walk test samples past both landings at 21 cm intervals with a 22 cm step limit and 1.95 m of vertical clearance. These routes describe access lines, not a navigation mesh. The casemates have closed backs. The barracks, powder store and sentry boxes are exterior models.

Run `node --test tests/star-fort.test.js` and `node tools/measure-star-fort.mjs`. The latter times planning through Three.js group construction with materials already supplied and counts indexed triangles and one main-pass draw per material mesh. Texture baking, shader compilation, shadows and the example landscape are separate costs.
