# River bank

All coordinates and elevations are local metres, Y up. The height sampler describes the bed and banks. The host supplies the river surface and current. A gauge returning `null` marks a dry site. Move the survey or give an explicit `waterLevel` to build there. Use `detail: 'low'` for distance and `prepareStructure` for batches of repeated placements. `describePlacement` transforms the survey into the placement frame.

## Ship mill

[Inspect the mill](https://maxliebscher.github.io/KonstruktJS/?kind=shipMill) from the outrigger or the bank. The two survey points run downstream along the house boat, 12–16 m apart. Looking downstream, the outrigger is on the right. The bank hinge is 7.52 m to the left of the centreline and 1.188 m upstream of midships.

```js
import { buildStructure, createFinishes, createMotionRig } from 'konstruktjs'

const site = { heightAt: (x, z) => z < -7.42 ? .62 : -2.1, waterAt: 0 }
const mill = buildStructure('shipMill', [{ x: -6.5, z: 0 }, { x: 6.5, z: 0 }],
  { houseMass: 32000, outriggerMass: 7400 }, site)
const finishes = createFinishes()
finishes.apply(mill.group)
const rig = createMotionRig(mill)
scene.add(rig.group)
rig.advance(1 / 30, 1.8, .12)
const { shipMill } = rig.describe(undefined, () => false)
const contours = shipMill.hulls.map(h => h.waterline)

// When removing the mill
rig.group.removeFromParent()
rig.dispose()
mill.dispose()
finishes.dispose()
```

- `houseMass` and `outriggerMass` are kilograms supported by each hull, including its share of the wheel and load. The defaults above give draughts of 0.626 and 0.514 m. Each flared hull has similar horizontal sections. Integrating their area from the bottom to the waterline gives the displaced volume at 1,000 kg/m³. The solver fits level bearing seats and crossbeam chocks after loading. It assumes level trim. Rebuild to change the load.
- `waterLevel` overrides the gauge sampled at the wheel. With a height-only survey the default surface is 2.1 m above the bed at midships. Without a survey it is zero. `bankY` fixes the hinge elevation. The 5.13 m gangway pivots on the bank, with a roller running on the gallery. The solver checks bed clearance and limits the vertical difference between hinge and roller to 1.45 m.
- `wheelAngle` sets the initial angle in degrees. `rig.advance(seconds, flowSpeed, waterLevel?)` integrates signed m/s in the survey direction. The paddle speed is one third of the current, a kinematic approximation. `rig.set({wheel, waterLevel})` poses either channel absolutely. A 48-cog face wheel turns an eight-stave lantern. The countershaft carries a 60-tooth spur wheel driving an eight-stave stone nut. Read the first and second speed ratios at `wheel.gear.ratio` and `wheel.gear.spur.ratio`. The combined `wheel.gear.runnerRatio` is 45. At 1.8 m/s the wheel turns at 2.29 rpm and the runner stone at 103 rpm. The anchor ends stay fixed and the change in height is distributed along the chain. Chain tension and fluid forces are outside the model.
- `plan.shipMill` describes the built position. `rig.describe(matrix)` gives the live wheel, shaft, bearings, hoist, gangway, moorings, connectors and walk surfaces. Read `minWaterY` and `maxWaterY` in the local frame before changing the gauge. Each hull provides its deck `outline`, `bottom`, closed `waterline`, `draught`, `freeboard`, `waterplaneArea` in m² and `displacement` in m³. `plan.waterline` follows the house boat. Keep the two contours separate for wakes.
- The model uses four material batches. The moving rig divides them into 17 draws to let the wheel, countershaft, runner, hulls, chains and gangway move independently. Repeated static poses retain the four batches.

### Dimensions and drive

The [Minden mill association](https://www.schiffmuehle.org/Schiffmuehle/Schiffmuehlen-Technik/) records a 13 m house boat, an 11.6 m outrigger, ten floats 5 m wide, a 5 m wheel and wooden cog and lantern gearing. The [Minden-Lübbecke mill register](https://muehlenverein-minden-luebbecke.de/muehlen/details.php?ID=44) gives a shaft length of 9.10 m. The house boat and outrigger reach 5.65 and 2 m across. The model uses timber hulls, raked stems and a board roof. The modern reconstruction at Minden has steel hulls.

The [description of a ship mill after Behrens, p. 177](https://www.e-rara.ch/download/pdf/6505125.pdf#page=176) locates the outer bearing on the second boat and shows the connecting beams and a drive with an intermediate shaft. [Danube mill accounts](https://www.dunajskaluzna.sk/modules/file_storage/download.php?file=096bfe9b%7C26&inline=1#page=45) describe iron anchors from the late eighteenth century. The model represents the later part of the period.

[Daniel L. Vischer, p. 64](https://regionalia.blb-karlsruhe.de/frontdoor/deliver/index/docId/19658/file/BLB_Schriften_Bodensee_2007.pdf#page=82) describes one- and two-stage gearing on ship mills and reports a 100 rpm target from Leupold for grain milling. [An account of Elbe mills](https://dobiener.de/die-schiffsmuehlen-auf-der-elbe-1/) records fore and aft ties, a wooden cogwheel and intermediate gearing. The [Segnitz account](https://www.segnitz-main.de/fileadmin/segnitz-main.de/images/Segnitzer_Gschichtn/Segnitzer_Gschichtn_13_Schiffmuehle.pdf#page=2) gives stone diameters of 1–1.25 m. The model uses a 1.13 m runner and fits both gear stages under the stone floor.

The 0.50 m oak shaft across flats is an estimate. [Gerstner, Handbuch der Mechanik, III, p. 7](https://textgridrep.de/browse/4bpr1.0) gives 18–20 Zoll for a 22–24 Fuss pine shaft driving one run of stones on an undershot wheel. His rule adds one Zoll per two extra Fuss of length and allows two Zoll less for sound oak. [Volume II, §§ 296–297](https://textgridrep.de/browse/4bp5x.0?lang=de) discusses paddle immersion and the one-third speed approximation for sparse paddles. The gear counts, masses, hull sections and mooring reach are modelling choices. The [contemporary milling handbook](https://sammlungen.ub.uni-frankfurt.de/sdd/content/pagetext/11212612) distinguishes face cogs from the parallel staves of a lantern pinion.

## Timber toll bridge

The [timber crossing](https://maxliebscher.github.io/KonstruktJS/?kind=ruinBridge) runs from the surviving round arch to the broken abutment. The pointed cutwater faces the right side of the axis. The toll house and stair to the boat landing stand on the opposite side. Select [sound abutments](https://maxliebscher.github.io/KonstruktJS/?kind=ruinBridge&preset=plain) for two plain timber spans on a single river pier.

```js
const bridge = buildStructure('ruinBridge', [{ x: -27, z: 0 }, { x: 27, z: 0 }],
  { foundation: 'ruins', seed: 47 }, { heightAt: (x, z) => -.56 + .09 * Math.sin(x + z), waterAt: 0 })
const { deckPath, clearWidth, lanterns, pier, seams } = bridge.plan.ruinBridge
```

- A 48–62 m survey controls the radii, courses and timber spans. `waterLevel` overrides the gauge at midspan. Without a gauge the surface is 1.25 m above the surveyed bed at the centre, or zero without terrain. Connect the banks at the returned deck elevations. The broken crossing drops 0.84 m on a short ramp. Both versions have a 3.40 m clear lane and two flared passing places.
- `deckPath` is the walking centreline. `plan.surfaces` includes the platform, treads and boat landing. `soffit` provides clearance under the barrel and braced spans. `shoulders` lists each sill with the feet and heads of its struts. `bearings` locates the transverse saddles. `arches` identifies the complete ring and the surviving springings. `fallen` locates the loose voussoirs on the bed.
- Each lantern has a suspension `position`, downward `direction` and housing `center`. The host supplies any illumination. `pier.waterline` is a closed contour including the cutwater. `seams` gives joint, fracture and ledge endpoints and outward normals for planting. The host chooses how to use them. The ruined crossing has a basket crane. Use `const rig = createMotionRig(bridge)` and add `rig.group` to the scene. The command `rig.set({basket: .6})` sets the height of the basket floor in metres above the gauge. The windlass and both sheaves follow the paid-out length. `hoist.minHeight` and `hoist.maxHeight` give the limits, from 0.32 m above the water to 0.22 m above the deck. Read the live hook and basket positions with `rig.describe()`. The plain bridge has no crane.

The [Regensburg survey](https://www.regensburg.de/fm/121/steinerne-bruecke-ausstellungstafeln.pdf#page=3) gives arch spans of 10.2–16.7 m. The [city's bridge history](https://www.regensburg.de/sixcms/media.php/464/FINAL_Welterbetag_Broschuere_2018_K05_zFG2.pdf#page=10) records pier widths of 5.8–7.6 m. The default here spans 12.07 m in stone with a 6 m middle pier. A [Swiss route inventory](https://data.geo.admin.ch/ch.astra.ivs-nat/PDF/ZH00290101.pdf#page=4) records a 3.4 m clear width at Andelfingen. [ETH Zürich's timber bridge study](https://ethz.ch/content/dam/ethz/special-interest/arch/idb/holzer-dam/Lehrveranstaltungen/Fallstudien/Admin/Fallstudien_Skript.pdf#page=4) illustrates the paired struts and horizontal straining beam used below the road. The arrangement of ruins and timber repairs is illustrative.

## Stone quay

The [quay](https://maxliebscher.github.io/KonstruktJS/?kind=quay) follows a polyline along the river face. Water is on the right, with the bank on the left. Set `waterLevel` or provide a gauge at the first face. Without either, the gauge is zero. The default coping is 2.10 m wide and 1.50 m above the gauge.

```js
const wall = buildStructure('quay', [{x:-7,z:0}, {x:3,z:0}, {x:3,z:6}],
  { stairs: [0], height: 1.5, width: 2.1 }, site)
const { sections, stairs, rings, fenders, wetBand } = wall.plan.quay
```

With `stairs: true`, the longest usable reach takes the flight. With `false` or no selection, all faces have continuous coping. Each segment needs at least 1.40 m and room for both mitres. Returns must clear the wall and its fenders. A stair needs another 2.40 m of clear stone beyond its run in total. The landing stands 115 mm above the gauge. The stair descends along the survey. An open route remains behind it.

`sections` gives the front and back edges at the coping and the buried footing elevation. Neighbouring reaches share the same end cuts. To extend a straight reach, reuse its end point, height, width and gauge. Keep corners in a single survey. `wetBand.faces` follows the dressed face from 260 mm below to 285 mm above the gauge, cropped at the low treads. Ring centres and outward directions locate mooring points.

The 0.80 m stair recess follows the measured detail in [Der Wasserbau an den Binnenwasserstraßen](https://digital.ub.uni-paderborn.de/download/pdf/7809001.pdf#page=11). A [description of the Hamburg quays](https://repozytorium.biblos.pk.edu.pl/redo/resources/38946/file/scans/DEFAULT/OCR_rezultaty/100000294618_A_v1_200dpi_q60.pdf#page=36) documents the rings and anchor bolts. These later accounts inform the fittings. The course sizes and stair pitch are illustrative.

## Pile landing

Survey the [landing](https://maxliebscher.github.io/KonstruktJS/?kind=landingStage) from the centre of the shore connection to the middle of the berth, 5.4–24 m apart. The head extends 2.48 m back from the berth. Its default width is 4.40 m. The approach is 52 percent as wide. `freeboard` sets the deck above `waterLevel`, which defaults to the gauge at the berth or zero.

```js
const landing = buildStructure('landingStage', [{x:-5,z:0}, {x:5,z:0}],
  { width: 4.4, freeboard: 1.35 }, site)
const { piles, braces, moorings, berth } = landing.plan.landingStage
```

The two sockets give the approach and the clear width between the mooring pins. The walk surface continues across the narrow plank joints. Each cross lists the two piles, the centre pin and the cuts making up each diagonal. The pile foot is below the sampled bed. The head carries the transverse cap. The two round mooring piles have their own waterline points.

The head width is within the 4.27–4.87 m range recorded for the landing at Fußach in 1810 in [Schifffahrt auf dem Bodensee, p. 129](https://regionalia.blb-karlsruhe.de/frontdoor/deliver/index/docId/23899/file/BLB_Schriften_Bodensee_2020.pdf#page=141). The length, section sizes and half-lap bracing are illustrative.

## Plank weir

The [weir](https://maxliebscher.github.io/KonstruktJS/?kind=weir) follows the line between two end posts. The downstream braces are on the right. `waterLevel` is the lower gauge, measured downstream of the centre or zero without a survey. `rise` sets the crest above it. The host can use the crest and downstream direction to locate the change of water level.

```js
const dam = buildStructure('weir', [{x:-4.6,z:0}, {x:4.6,z:0}],
  { bay: 2.45, rise: .75 }, site)
const { crestY, downstream, bays, posts } = dam.plan.weir
```

Each bay contains a stack of timber planks between two pairs of guide cheeks. The lowest plank extends below the lowest sampled bed in the bay. The upper plank carries two lifting eyes. Both detail settings return the same board count, crest and sill. The distance setting groups the submerged courses into larger pieces. The post records give both piles and the bearing points of the raker.

The 150 mm plank height follows the pine stop-log example in a [water engineering text, p. 152](https://storage.lib.uchicago.edu/pres/2014/pres2014-1093.pdf#page=162). [Baustoffe der Stauwerke, p. 123](https://zbc.ksiaznica.szczecin.pl/Content/54801/000225013.pdf#page=126) describes timber stop logs in grooves and their lifting rings. The short timber bays and driven raker supports are illustrative.

## Woven fish weir

The [fish weir](https://maxliebscher.github.io/KonstruktJS/?kind=fishWeir) starts at two mouth posts, with the downstream direction on the right of that line. Two woven wings guide the opening into a round catch chamber. Short inward returns share the entrance posts. The weave passes alternately around the uprights and seats into the terminal stakes. Set the survey in shallow water with the bed within about 1.5 m of the gauge. The gauge is sampled between the wings at their downstream ends or defaults to zero.

```js
const trap = buildStructure('fishWeir', [{x:-3.8,z:0}, {x:3.8,z:0}],
  { throat: .42, spacing: .4, height: .53 }, site)
const { stakes, panels, throat, chamber } = trap.plan.fishWeir
```

`throat` runs between the inside faces of the last two stakes. Each panel gives stake and switch identifiers and an open line at the water level. Its lower edge sits below the surveyed bed. At distance, thicker bundles represent several rows. The throat, chamber, stake positions and panel routes stay fixed.

The [Lower Saxony landscape inventory](https://niedersaechsischer-heimatbund.de/katalog-historischer-kulturlandschaftsteile/fischzaun/) records fixed guiding fences made of stakes and brushwood or wattle ending in a catch chamber. Archaeological comparisons include the [inward returns at Ashlett Creek](https://link.springer.com/content/pdf/10.1007/s11457-017-9170-2.pdf#page=12) and the [75–100 mm posts at Collins Creek](https://heritage.essex.gov.uk/Monument/MEX38100). Those earlier examples guide the geometry. The chamber radius, spacing and 32 mm nominal switch size are modelling choices.

## Geometry costs

Measurements use the default catalogue examples and their surveyed beds. Triangles count the indexed geometry once per placement. Calls count opaque material batches in one pass, excluding scenery and shadows.

| Structure | Full triangles | Full calls | Low triangles | Low calls |
| --- | ---: | ---: | ---: | ---: |
| Ship mill | 47,016 | 4 | 7,480 | 4 |
| Timber toll bridge on ruins | 109,472 | 4 | 13,632 | 4 |
| Sound abutments | 55,454 | 3 | 7,218 | 3 |
| Quay with water stair | 10,566 | 3 | 1,192 | 3 |
| Pile landing | 11,584 | 3 | 1,440 | 2 |
| Plank weir | 7,332 | 2 | 1,388 | 2 |
| Woven fish weir | 71,890 | 2 | 6,154 | 1 |

The moving mill takes 17 calls at either distance. The working crane takes the ruined bridge to 13 calls at full detail and 12 at low detail. Motion reuses the same triangles.

In a source checkout, `node tools/river-qa.mjs` writes hardware WebGL 2 views to `test-results/river-gpu/` using Chrome. The views include both detail settings, the mill at two water levels, the bridge deck and the basket near the roadway and the water.
