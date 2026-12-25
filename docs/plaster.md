# Render and plaster

`konstruktjs/plaster` gives walls one of 22 historic render finishes, with real relief near the eye, seven ageing controls and measures in metres. Everything is worked out in code from a seed; there are no photo textures. It is a separate entry point and depends on nothing but `three`.

[Open the demo](https://maxliebscher.github.io/KonstruktJS/plaster.html), or run `npm run dev` and open `/plaster.html`. It shows each finish at eye level, by day and in grazing sun, plus a corner, bands, timber and stone, 60 m of wall as a distance test and all finishes side by side.

![Nine of the finishes in grazing light](media/plaster.webp)

## A wall for a building project

"Comb-drawn render from around 1900, moderately weathered":

```js
import { createPlaster, createPlasterSet, createPlasterWall, createSillStreaks } from 'konstruktjs/plaster'
import { Frame, openingOutline } from 'konstruktjs/facade'

const set = createPlasterSet()   // one per scene: every finish is baked and stored once
const render = createPlaster({ finish: 'combed', weathering: 'moderate', seed: 7, shared: set })

const front = new Frame([0, 0], [12, 0]), window1 = openingOutline({ s: 2, y: 1, w: 1.1, h: 2 })
const wall = createPlasterWall({
  frame: front, outline: [[0, 0], [12, 0], [12, 7], [0, 7]], holes: [window1], plaster: render, reveal: 0.22,
  corners: [{ s: 12, normal: [1, 0, 0] }]
})
const dirt = createSillStreaks([{ frame: front, s: 2, y: 0.94, w: 1.2, d: 0.05 }], { strength: 0.45 })
scene.add(wall.group, dirt.mesh)
// Before each frame
wall.update(camera)
```

Not sure what suits the house? `pickPlasters({ year: 1900, use: 'tenement' })` returns names with a score, best first. Add `region` to prefer local finishes and `sure: true` to leave out the approximate ones.

### Walls you already have

- **Flat walls of any module** · Use `render.material`. It takes its coordinates from the place of the wall in metres, so a box, a merged mesh or a scaled wall needs no UVs, and nothing stretches. Pass `unit` when one metre is not one world unit. `render.reveal` is the same without upright joints.
- **Bent walls** · `wallUVs(geometry)` unrolls towers, bays and arches without stretch. Use the result with `render.curved`. `FacadeMesh` already has UVs in metres.
- **Real joints on an existing wall** · `plasterRelief({ frame, outline, holes, plaster, lift: render.ashlar.depth })` lays blocks in front of it. Give the wall behind `render.plain`.
- **Rough edges on an existing wall** · `plasterEdges(render, edges)` wraps corners and reveals with a strip of small triangles. `openingEdge(frame, outline)` makes the edges of an opening.
- **Corners** · Name the edge in `corners` for both walls and add `strip: false` to one, so the rough edge is built once. Blocks run round the corner and level joints are mitred. Choose an ashlar `length` that divides the fronts into whole or half blocks.
- **Bands round windows** · `createPlasterPanel({ frame, outline: openingBand(opening, 0.14), plaster, thickness: 0.018 })` sets a flat band with real thickness on the wall. Give it a smoother or lighter plaster than the wall.
- **Timber framing** · One `createPlasterPanel` per field, `outline` a few millimetres smaller than the gap between the timbers. `d` is the depth of the ground behind them, `thickness` the render on it. `swell: 0.01` makes the field fuller in the middle.
- **Stone quoins and frames** · Let `outline` follow the teeth of the stones and set `waver: 0.008`, so the render runs out by hand against them. Coarse finishes keep their grain on the rim.
- **Arches** · `arches: [{ s, y, r }]` lays wedges round an arched opening, in `createPlasterWall` and `plasterRelief`. `s, y` is the centre of the arch and `r` its radius; `from` and `to` are angles for segment arches, `width` and `stones` set the ring. For a pointed arch let `r` be half the width of the opening and add `rise`, the height of the point above `y`. It looks best when `y` lies on a level joint.
- **Moving walls** · `material` stands still in the world while the wall moves. Use `curved` or `plain` for doors and other moving parts.

## Finishes

The years are rough, for picking a plausible finish. **≈** marks an approximate finish (`sure: false`): the name, look or date is not settled by the sources below. At present none is.

| Name | German term | Look and making | Period and place |
| --- | --- | --- | --- |
| `smooth` | Glattputz | Rubbed or trowelled level, faint arcs in raking light | Common from the 17th century, surrounds and whole fronts |
| `trowelSmoothed` | Kellenglattstrich, Klosterputz | Thrown, then smoothed with the back of the trowel in uneven strokes; small raw nests stay. One coat | 15th century after [1]; a list by a conservator puts it in the Romanesque period |
| `trowelDrawn` | Altdeutscher Kellenzug, Altdeutscher Putz, gedeckter Putz | Thrown in one uneven coat, drawn upright or in arcs with a board, then slurried with a wet brush: soft swells, sandy skin, a few torn rims | Mainly 13th and 14th century, in use since [3] |
| `trowelThrown` | Kellenwurfputz | Tongues of mortar thrown one over the other and left alone | Old practice, a favourite again from about 1900 |
| `sprayed` | Spritzputz | Thin fine mortar in up to three coats of 2 to 4 mm in all; small drops | Historicism to the 1960s |
| `crankSprayed` | Leierspritzputz | The same from a hand-cranked device, finer and very even | From Historicism, common 1905 to 1960 |
| `trickled` | Rieselputz, also Rieselwurf | Coarse grains sit close together and proud, left unpainted in their natural grey, often as panels between smooth frames | Known since the 17th century [6], Austria and the south; baroque abbeys such as Dürnstein and Herzogenburg [7]. The name has several meanings, see below |
| `nested` | Nesterputz | Blobs of mortar 10 to 15 mm thick rubbed together: flat islands, raw hollows between | Offered by a render maker in 1930 |
| `rodBeaten` | Rutenschlägerputz, Besenschlagputz | A coarse broom of birch or hazel twigs struck into the wet coat, blow over blow: short lying gashes with torn lips | A special form of Stippputz, in villages near Leipzig until the 1930s [1]; brooms of twigs were popular from the 1870s to Art Nouveau [4] |
| `broomThrown` | Besenwurf, Besenspritzputz | Mortar struck off a short broom against a stick: uneven drops | Old rural practice on rubble and timber framing |
| `stippled` | Stippputz | Ends of a twig bundle or broom pressed in: deep hole beside hole, thin torn ridges between | 18th century, again about 1900 |
| `nailBoard` | Nagelbrettputz | A board of nails pressed in: staggered rows of round holes, board beside board | About 1880 to 1915 |
| `scratched` | Kratzputz | Coloured render scraped after 12 to 36 hours: a ragged sandy face with small deep pits where coarse grains jumped out | Factory-made from the 1890s, common 1905 to 1960. Not the ornamental Hessian Kratzputz |
| `stoneFaced` | Steinputz | Hard render with visible stone grit, tooled by a mason: here bush-hammered, with level hollows like shell limestone and fine false joints in long blocks | About 1900 to 1960, plinths, surrounds, department stores |
| `lambsTail` | Lämmerschwanzputz, Lämmer- or Zopfputz | A coarse comb led down in small steps: leaning upright ribs of thin layers with a ledge at every halt | From the late 19th century [1] |
| `erlwein` | Erlweinputz | Thrown twice, drawn upwards with a wide lath over gauges: coarse grains up to 16 mm are dragged along, cut ragged upright furrows and often stay at the upper end [1, 8] | Dresden from 1904, named after the city architect Hans Erlwein |
| `combed` | Kammzugputz | A toothed board drawn along a lath, here 9.5 mm from groove to groove | Late Historicism and Jugendstil, panels and bands |
| `broomed` | Besenstrich | A blunt broom drawn through the coat: wavering ridges | As combed render, in simple use until the 1950s |
| `scoredAshlar` | Ritzfugenputz | Fine joints cut into smooth render | From the 12th century to Historicism |
| `ashlar` | Quaderputz | Joints of 14 mm cut with an iron along a straightedge | From the 17th century, most in Historicism |
| `diamondAshlar` | Diamantquaderputz | Blocks with a pyramid face, 65 mm high | Renaissance, again in Historicism |
| `groovedRustication` | Nutenrustika with Stempelputz | Level grooves only, the face stamped or rolled like bush-hammered stone | Renaissance and Historicism, ground floors |

`turn` rotates the work: `turn: 90` gives an upright comb or broom. `ashlar: { course, length, joint, depth, bevel, rise, bond, upright }` changes the blocks or puts joints into any finish. `colour` replaces the usual colour of the finish. `plasterFinishes[name]` holds the German term, `span` and `peak` years, `regions` and `uses`.

**Where sources disagree.** Rieselputz means trowel-sprayed render in Austria, sand strewn into soft render in one conservation study, and a render dragged with coarse grain elsewhere [1]. The German Wikipedia describes coarse mortar thrown on, part of which trickles down [2]; `trickled` follows the pictures of baroque walls in [7]. A Vienna thesis treats Rieselputz and Rieselwurf as two related techniques [6]; no source gave a grain size, so ours is judged by eye. Lämmerputz is combed in [1] and in the pictures of [5]; the text of [5] also speaks of fan-shaped trowel strokes. The sources describe and show render struck with a broom of twigs as Besenschlagputz; that Rutenschlägerputz is the same is our reading of the name.

**Sources.** The looks of thrown, stippled, broom-struck, combed, drawn, nested, stone-faced and stamped finishes were compared with the pictures in [1], as were the false joints. `trowelDrawn` follows the pictures in [3], `lambsTail` those in [5]; both show render made today in the old way. `trickled` follows an unrestored wall in [7]. No picture named Erlweinputz could be used: `erlwein` follows the descriptions in [1] and [8] and, for the furrows, a picture with a scale of the related Schleppputz in [1], whose tracks are said to be stronger. Block sizes, diamond blocks and the grooves of rustication were built from descriptions and measures, not from a photograph.

1. FH Potsdam, Institut für Bauforschung und Bauerhaltung: [Edelputze und Steinputze](https://www.fh-potsdam.de/en/media/3457/download), final report, 2013, section 1.3, with references to Gasch and Glaser, *Historische Putze*, Dresden 2011.
2. German Wikipedia: [Rieselputz](https://de.wikipedia.org/wiki/Rieselputz), [Steinputz](https://de.wikipedia.org/wiki/Steinputz), [Quaderputz](https://de.wikipedia.org/wiki/Quaderputz).
3. H. Pfaff: [Rustikale Oberflächen](https://www.bauhandwerk.de/artikel/bhw_Rustikale_Oberflaechen-2380888.html), bauhandwerk 7-8/2015.
4. H. Faltenbacher: [Alte Handwerkskunst, neue Materialien](https://www.bauhandwerk.de/artikel/bhw_alte_handwerkskunst_neue_materialien-3041271.html), bauhandwerk 11/2017.
5. bauhandwerk: [Acht traditionelle Strukturen](https://www.bauhandwerk.de/artikel/wie-sich-mit-dem-edelputz-creativ-classico-von-baumit-acht-verschiedene-traditionelle-strukturen-realisieren-lassen-4385860.html), on makers' samples.
6. S. Asimus: [Rieselputz](https://www.hornemann-institut.de/en/epubl_ha_ausgabe.php?haid=3438&ha_sort=mt&l=o&th=20&spra=deutsch&sort=ea_name), diploma thesis, Akademie der bildenden Künste Wien, 2019 (abstract only).
7. [Denkmalpflege in Niederösterreich 55: Farbe](https://www.noe.gv.at/noe/Kunst-Kultur/Denkmal_Band_55.pdf), pages 7 and 39.
8. German Wikipedia: [Erlweinputz](https://de.wikipedia.org/wiki/Erlweinputz).

## Age

`weathering` is `'new'`, `'light'` (default), `'moderate'` or `'heavy'`. `age` sets single controls from 0 to 1 on top, and `render.setAge({ soot: 0.6 })` changes them while the scene runs.

| Control | Effect |
| --- | --- |
| `cracks` | Branching cracks in metres-wide nets, with broken lips. They spare fresh repairs |
| `patches` | Cut and refilled repairs with their own tone and smoother work |
| `loss` | Fallen render with a broken rim. The finishing coat goes first and bares the undercoat; `masonry: 'brick'` or `'rubble'` shows behind it. On walls from `createPlasterWall` the gaps are open near the camera: the bare wall lies 16 mm back, also at corners and reveals |
| `damp` | Rising damp with a tide line, salts and some green at the foot. Set `ground`, or a vertex attribute `plasterGround` with `groundAttribute: true` on slopes |
| `runoff` | Faint streaks over the wall. For dirt below a sill add `createSillStreaks` |
| `soot` | Darkening in hollows and joints |
| `fade` | Worn limewash; `base` is the colour beneath |

`seed` moves losses, cracks and repairs, so give each house its own. Walls that meet in a corner share one plaster. Two layings of each pattern take turns along a wall, so a long front does not show the 6 m repeat of the texture. With `createPlasterWall` fronts in one line go on with the pattern, and every other front starts elsewhere in it.

## Cost

Measured on a front of 6 × 4.6 m with two windows and one corner. Triangles are near / far; `update(camera)` changes over at `near`, 9 m by default.

| `detail` | Textures, one finish | With lost render | Triangles, coarse render | Triangles, diamond blocks | Baking a finish |
| --- | --- | --- | --- | --- | --- |
| `'ultra'` | 42.8 MB | 44.1 MB | 257,000 / 28 | 2,700 / 28 | 2 to 4 s |
| `'high'` | 10.8 MB | 12.1 MB | 63,900 / 28 | 2,600 / 28 | 0.8 to 1.9 s |
| `'medium'` | 2.8 MB | 4.1 MB | 28,400 / 28 | 2,600 / 28 | 0.2 to 0.7 s |
| `'low'` | 0.8 MB | 1.1 MB | 11,400 / 28 | 2,600 / 28 | 0.1 to 0.4 s |

A wall takes one draw call for its face, one for its reveals and one for near edges, twice that with shadows. With `loss` the bare wall adds one more near the camera. Each further finish in a shared set adds 21, 5.3, 1.3 or 0.3 MB. `high` also traces relief and its small shadows within 7 m of the camera, `ultra` within 12 m in finer steps, for stills and close views; the other two keep pattern, joints, ageing and colour. Use `high` for walls the visitor walks along, `low` for a town. Coarse edges cost the most triangles: raise `edge: { cell: 0.02 }` or lower `near`. The baking time is for one processor core; bake while loading. Frame rates on graphics cards were not measured.

## Limits

- The materials need `WebGLRenderer`. With `WebGPURenderer` walls keep their colour, blocks and edges, but not the finish.
- `arches` covers round, segment and pointed heads. Ogee and trefoil heads need a surround.
- The relief on a flat face is shading and parallax. Only blocks, joints, edges and panels change the outline. Panels have no far version, and lost render on them is drawn, not open.
- Gaps in lost render meet at a corner only if both walls name it in `corners` and share one plaster. With `material`, `curved` and `plain` alone, lost render is drawn and the outline stays straight.
- Long lines of `broomed` repeat after 2 m, ribs of `lambsTail` after 1.6 m.
- Sill streaks darken what lies behind them and do not work through transparent walls.
