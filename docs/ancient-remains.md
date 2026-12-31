# Ancient remains and machines

Use two survey points in local metres. The positive Y axis points up. All seven kinds take an unsigned 32-bit `seed` and a `detail` of `'full'`, `'medium'` or `'low'`.

## Stone and timber

The [fallen capital](https://maxliebscher.github.io/KonstruktJS/?kind=fallenCapital) has a broken fluted neck, two staggered courses of acanthus, four corner volutes and eight smaller helices. Each leaf is developed flat, drilled between the lobes and then turned over the bell. A raised midrib runs from the base to the return. Five broad lobes at each side carry three rounded points each, and the tip rolls over as one full lobe. A shallow runner leads from each eye down to the foot. The leaves have two carved faces, a rounded edge and a hollow underside, with dirt left in the eyes. A few points are chipped. Two or three tips have snapped off, leaving a pale break. The lowest leaves are crushed where they meet the ground, with a few pieces beside them. The abacus has a broad fascia and a recessed bed. At the default size it measures 0.95 m through the outer rim. A corner break exposes the section. The middle of the low edge and both wings supply contact samples. On a slope, the capital settles far enough to keep these seats below grade. The upper face has a dowel seat, clamp beds, lifting bosses and narrow runnels.

```js
import { buildStructure, describePlacement } from 'konstruktjs'

const points = [{x:-3,z:0}, {x:3,z:0}]
const capital = buildStructure('fallenCapital', points, {
  tilt:65, seed:71, detail:'full', reuse:'platform'
}, (x,z) => .025*x + .018*z)

const site = describePlacement(capital.plan)
const toes = site.fragment.blocks.flatMap(block => block.contacts)
const seats = site.fragment.sockets
```

| Kind | Axis | Placement |
| --- | --- | --- |
| `fallenCapital` | 5–7 m | Length sets the height exposed on level ground. The capital falls towards the second point. `tilt` is measured in degrees from vertical, 55–74, default 65. |
| `columnDrum` | 4–7 m | Length sets the diameter. Choose `pose: 'standing'` for a stump or `'fallen'` for a drum lying along the axis. |
| `entablature` | 6–11 m | The axis follows the courses. The two sides of the break use the same section and the same dentil spacing. |
| `archSpringer` | 4.5–6.5 m | Length sets the scale. The arch rises towards the second point. Three voussoirs share the same centre of curvature. |

On all four forms, overlapping shell cuts leave shallow scoops with sharp boundaries. The flutes and mouldings end at the break. The outside ends of the entablature retain their dressed planes between local chips. `createFinishes()` adds fine limestone grain to these stones. The geometry carries the colour of the sheltered ledges, worn rims, runoff and small patches of lichen.

The mesh includes the buried stone. The host draws the ground at the survey height. Each stone in `fragment.blocks` records its local origin, axis, tilt and contact samples. At each sample, `position` lies on the ground, `toe` lies on the stone and `embed` is the vertical distance between them. The same contacts appear in `footings`. These samples describe seating on the supplied height field. They do not predict settling under a changing load.

`fragment.breaks` locates old and fresh breaks by part ID. Each entry in `fragment.holes` records the ordered `mouth` and corresponding `bed` of a dowel, clamp or socket cut. The four stones accept the same `reuse` settings.

| Setting | Fittings |
| --- | --- |
| `'none'` | The stone alone. This is the default. |
| `'sockets'` | Two open mortises. `fragment.sockets` adds the supporting stone ID, bearing point, inward direction and depth of each cut. |
| `'platform'` | Two beams, a crosshead on braced posts and a boarded deck. A standing drum takes short upright stools in its top. Inclined faces take level beams with scribed ends. |
| `'leanTo'` | The platform with an open, single-pitch timber roof. |

`fragment.bearings` pairs each recorded member `id` with its `supportId` and a position on the joint. The platform supplies a deck in `surfaces` and a connector at the outer edge. A site rising above the supporting knees needs a different placement.

## Machines

Build the initial pose once and drive it with [the motion rig](placement.md#moving-parts). Show the rig group while it moves. Apply finishes to the source before creating the rig.

```js
import { buildStructure, createMotionRig } from 'konstruktjs'

const crane = buildStructure('treadwheelCrane', [{x:-3.8,z:0}, {x:3.8,z:0}],
  {lift:1.1, brake:true})
const rig = createMotionRig(crane)
scene.add(rig.group)
rig.set({brake:0, lift:2.4})
const { hook, rope } = rig.describe().treadwheelCrane
rig.set({brake:crane.plan.treadwheelCrane.brake.stop})
```

### Hoists

The `treadwheelCrane` axis runs 6.4–8.6 m along the jib. The wheel has 36 treads. The wheel and winding drum share an axle. A 36 mm line passes over the heel and head pulleys and returns around the lower pulley to a fixed pin. A metre of hook travel takes up two metres of free line.

The `houseHoist` axis runs 5.8–8.2 m towards the loading gable. A hand crank drives the windlass on a projecting gallery. The hook hangs on a single 26 mm line. `landing` marks the loading threshold.

For either hoist, set `lift` in metres from the low position. Read `maxLift` from the measured installation. At the low stop the drum retains two turns and has enough space to wind the entire stroke in one layer, even above a deep drop. The free span adjusts to the changing departure point. The rig updates its own line vertices and reuses the index buffer.

A posed `rope.path` follows the centreline from the drum to the standing pin or ferrule. `length` is the sum of `wound` on the drum, `fleet` to the first pulley, the straight `run` along the jib, `wrap` on the pulleys, the working `fall` and any `standing` return. The hook, pulley centres, axes, shaft bearings and rope path follow the placement matrix.

### Waterwheel drive

The `lineShaft` axis runs 8.2–11.8 m from the wheel towards the saw. The wheel centre is 1.566 m along the survey and 1.075 m to its right. The wheel has a 2.281 m radius and a 0.324 m dip. Pass an absolute `waterLevel` or a terrain object with `heightAt` and `waterAt`. The bed must clear the swept wheel. A dry gauge needs an explicit level. Without a gauge the structure uses a reference level that clears the bed and supports. The host supplies the water surface.

In the studio, the drive stands over a narrow race between stone cheeks. The demo reads the paddle section and wheel angle to place foam and spray where a board cuts the surface. The channel, boards and water stay with the removable site.

Set the initial `wheelAngle` from 0 to 360 degrees. The rig accepts `wheel` from −360 to 360 degrees. A positive turn drives 40 wooden teeth against ten lantern pins. The line shaft turns four times in the opposite direction. Two dogs lift and release the hammer eight times per wheel turn. The saw makes four complete cycles with a 0.618 m stroke. The conrod is 1.054 m between centres.

`rig.describe().lineShaft` reports the drive and shaft angles, the dog and heel centres, the hammer face and anvil, the crank pin and the guided crosshead. The hammer follows the dog to the crest, then falls to the anvil over a fixed angle of shaft rotation. Motion is kinematic. The host chooses the rate and direction.

### Brakes and lifetime

`brake: true` starts a machine with the shoe engaged. The live `brake` channel is the travel of the shoe in metres, from 0 to 0.052. The screw advances 0.026 m per turn. Release a closed brake before changing the drive position or include `brake: 0` in the same command. `rig.reset()` restores the built pose. On teardown remove `rig.group` and call `rig.dispose()` before `model.dispose()`.

## Geometry

Counts use the [studio](https://maxliebscher.github.io/KonstruktJS/?kind=fallenCapital) examples. Each batch or moving section takes one draw per pass. The last two columns give draws at all three settings unless three values are shown in full, medium and low order. Ground and shadow passes are excluded.

| Example | Full triangles | Medium | Low | Static draws | Moving draws |
| --- | ---: | ---: | ---: | ---: | ---: |
| Fallen capital | 132,772 | 52,286 | 19,052 | 1 | — |
| Capital with open sockets | 132,784 | 52,302 | 19,080 | 1 | — |
| Capital with platform | 134,368 | 52,638 | 19,416 | 3 / 2 / 2 | — |
| Capital with lean-to | 134,528 | 52,990 | 19,768 | 3 / 2 / 2 | — |
| Standing drum | 11,638 | 4,312 | 1,628 | 1 | — |
| Drum with platform | 13,314 | 4,708 | 2,030 | 3 / 2 / 2 | — |
| Fallen drum | 18,532 | 6,790 | 2,410 | 1 | — |
| Split entablature | 18,294 | 6,856 | 2,718 | 1 | — |
| Arch springer | 18,074 | 7,538 | 3,192 | 1 | — |
| Treadwheel crane | 21,870 | 10,135 | 5,865 | 4 | 18 |
| Waterwheel drive | 22,996 | 10,340 | 7,536 | 3 | 17 |
| House hoist | 20,880 | 9,331 | 7,119 | 4 | 15 |

Use `prepareStructure` for repeated static poses. Collect instances at the same detail level in a batch. Keep a separate rig for each independently moving drive. Stone contacts, beam sockets, bearing axes and travel limits are shared across levels. The host chooses the switch distances.

From a checkout with Chrome and hardware WebGL 2, `node tools/ancient-qa.mjs` writes 2400 × 1500 PNGs and a camera manifest to `test-results/ancient-gpu/`. The underside views hide the studio ground and light the structure from below. Each moving example includes four measured poses. The first and last poses show the brake applied. Add `--compare` to write the same views to `test-results/ancient-gpu-compare/` and keep an earlier capture. The set includes close views of the abacus at ground level, the race and the paddles.
