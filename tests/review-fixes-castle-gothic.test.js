import { test } from 'node:test'
import assert from 'node:assert/strict'
import { MeshBasicMaterial, Vector3 } from 'three'
import { AshlarFacing, Stonework, boundaryWall, courseLevels, createCastleMaterials, curtainWall, drumCluster, halfTower, planeMap, rubbleHeap, townWall, weathered, masonry } from '../src/castle/index.js'
import { ArcFrame, FacadeMesh, Frame, balcony, createWeatheredStone, finial, openingOutline, startRunOffs } from '../src/facade/index.js'
import { blindPanels, fan, glassSheet, oriel, prism, timberTruss, traceryWindow } from '../src/gothic/index.js'

const finish = new Proxy({}, { get: () => new MeshBasicMaterial() })
const positions = m => [...m.zones].flatMap(([zone, z]) => Array.from({ length: z.position.length / 3 }, (_, i) => ({ zone, p: new Vector3(...z.position.slice(i * 3, i * 3 + 3)) })))
const bounds = s => { let low = Infinity, high = -Infinity; for (const [, g] of s.geometries()) { const a = g.attributes.position.array; for (let i = 0; i < a.length; i++) assert.ok(Number.isFinite(a[i])); for (let i = 1; i < a.length; i += 3) { low = Math.min(low, a[i]); high = Math.max(high, a[i]) } } return [low, high] }

test('fort materials keep a colour of their own without the WebGL shader', () => {
  const m = createCastleMaterials()
  for (const name of ['scarp', 'grass', 'track', 'water']) assert.notEqual(m[name].color.getHex(), 0xffffff, name)
})
test('the two weathering shaders have their own program keys', () => {
  assert.notEqual(weathered(masonry({ size: 32 })).customProgramCacheKey(), createWeatheredStone().customProgramCacheKey())
})
test('a fan with fewer than five steps and a truss above a raised floor', () => {
  const m = new FacadeMesh()
  fan(m, new Vector3(), [new Vector3(2, 2, 0), new Vector3(0, 2, 2)], { steps: 3 })
  const t = new FacadeMesh()
  timberTruss(t, new Frame([0, 0], [8, 0], 30), 4)
  assert.ok(Math.min(...positions(t).map(v => v.p.y)) > 30 + 5)
})
test('a tower without batter and a low batter stay finite and ascending', () => {
  const s = new Stonework()
  drumCluster(s, { drums: [{ c: [0, 0], r: 5, top: 14 }], base: -3, foot: 0, ground: () => 0, batterHeight: 0 }); bounds(s)
})
test('every seed gives a heap of loose blocks', () => {
  const places = seed => { const s = new Stonework(), seen = new Set(); rubbleHeap(s, { c: [0, 0], ground: () => 0, seed, blocks: 30 }); for (const [, g] of s.geometries()) { const a = g.attributes.position.array; for (let i = 0; i < a.length; i += 3) seen.add([a[i], a[i + 1], a[i + 2]].map(v => v.toFixed(3)).join()) } return seen.size }
  for (const seed of [0, 2147483647]) assert.ok(places(seed) > places(1) * .9, seed + ': ' + places(seed))
})
test('ruined wall ends reach down to the ground they stand on', () => {
  for (const level of [-40, 40]) {
    const s = new Stonework(); s.cut = () => level + 6; curtainWall(s, { line: [[0, 0], [12, 0]], t: 2, top: level + 9, base: level - 2, ground: () => level })
    const [low, high] = bounds(s); assert.ok(low >= level - 3 && high <= level + 12, `${low} ${high}`)
    const b = new Stonework(); b.cut = () => level + 2; boundaryWall(b, { line: [[0, 0], [12, 0]], ground: () => level, gaps: [[4, 8]] })
    const [from, to] = bounds(b); assert.ok(from >= level - 4 && to <= level + 6, `${from} ${to}`)
  }
})
test('a low half tower keeps its slits under the cut, the wall keeps the caller shift', () => {
  const slits = height => { const s = new Stonework(), seen = [], panel = s.panel; s.panel = function (...a) { seen.push(...(a.at(-1).openings ?? [])); return panel.apply(this, a) }; halfTower(s, { c: [0, 0], height }); return seen.filter(o => o.w === .16) }
  for (const height of [7.5, 9]) { const list = slits(height); assert.ok(list.length > 0); for (const o of list) assert.ok(o.v + o.h <= height - 2.7 - .7, `${o.v}`) }
  const uvs = shift => { const s = new Stonework(); s.shift = shift; townWall(s, { line: [[0, 0], [12, 0]] }); assert.equal(s.shift, shift); return [...s.geometries()].map(([, g]) => g.attributes.uv.array[0]) }
  const a = uvs(0), b = uvs(5); assert.ok(a.some((u, i) => Math.abs(b[i] - u) > .5))
})
test('course levels keep their lower level on a low wall', () => {
  const c = courseLevels(0, .1); assert.equal(c[0], 0); assert.equal(c.at(-1), .1); assert.equal(c.length, 2)
})
test('a segmental head is cut out of the facing and gets voussoirs', () => {
  const map = planeMap([0, 0], [4, 0]), hole = { u: 2, v: 0, w: 2, h: 2, head: 'segment', rise: .4 }
  assert.ok(new AshlarFacing().voussoirs(map, hole) > 0)
  const f = new AshlarFacing(); f.lay(map, { v: [0, 3], openings: [hole], seed: 5 })
  const g = new AshlarFacing(); g.lay(map, { v: [0, 3], openings: [{ ...hole, head: 'flat' }], seed: 5 })
  assert.notEqual(f.count + ':' + f.p.length, g.count + ':' + g.p.length)
})
test('finial on a curved front keeps a shaft', () => {
  const m = new FacadeMesh(); finial(m, new ArcFrame([0, 0], [8, 0], 1.5), 4, 3)
  assert.ok(positions(m).some(({ p }) => p.y > 3.3 && p.y < 4.6))
})
test('a ledge of strength zero leaves the run-offs of later ledges', () => {
  const runs = first => { const m = createWeatheredStone({ ledges: [[9, 1, 0], [6, 1, first]], runs: true }); startRunOffs(m, { from: 0, span: 40 }); return Buffer.from(m.userData.weathering.wsRuns.value.image.data.slice().buffer) }
  assert.ok(!runs(1).equals(runs(0)))
})
test('glass sheets keep whole pixels for any gap', () => {
  const picture = { w: 1, h: 1, scale: 64, paint: () => {} }
  for (const gap of [0, 3, 10]) for (const c of Object.values(glassSheet({ a: picture, b: picture }, { gap }).cells)) assert.ok(c.x % 4 === 0 && c.y % 4 === 0 && c.x >= 4, gap + ': ' + c.x)
})
test('lights stay under a round or segmental head', () => {
  for (const head of [{ head: 'round' }, { head: 'segment', rise: .5 }]) {
    const R = head.head === 'round' ? 1 : (1 + .25) / 1, top = x => 3 - R + Math.sqrt(R * R - x * x)
    const { lights } = traceryWindow(new FacadeMesh(), new Frame([-3, 0], [3, 0]), { s: 3, y: 0, w: 2, h: 3, ...head }, { lights: 4 })
    for (const l of lights) assert.ok(l.y1 < top((l.s0 + l.s1) / 2 - 3), head.head + ' ' + l.y1)
  }
})
test('a block on a curved front follows the tangent, blind panels show their field', () => {
  const m = new FacadeMesh(), arc = new ArcFrame([0, 0], [8, 0], 2)
  prism(m, arc, 3.5, 4.5, [[0, 0], [0, .3], [.3, .3], [.3, 0]])
  const mid = arc.at(4, 0), [ux, uz] = arc.axes(4), across = positions(m).map(v => (v.p.x - mid.x) * -uz + (v.p.z - mid.z) * ux)
  assert.ok(Math.min(...across) > -.31 && Math.max(...across) < .31, `${Math.min(...across)} ${Math.max(...across)}`)
  const b = new FacadeMesh(); blindPanels(b, new Frame([0, 0], [6, 0]), 0, 6, 0, 3, { field: 'infill' })
  assert.ok(b.zones.has('infill'))
  const o = new FacadeMesh(); oriel(o, [[-1, 0], [-.6, .8], [.6, .8], [1, 0]], 3, 6, { roof: 'slate' })
  assert.ok(o.zones.has('slate') && !o.zones.has('lead'))
})
test('a balcony without consoles has no blocks under it', () => {
  const build = consoles => { const m = new FacadeMesh(); balcony(m, new Frame([0, 0], [4, 0]), 0, 4, 3, { consoles }); return [...m.shared.keys()].filter(k => k.startsWith('dentil')) }
  assert.deepEqual(build(0), [])
})
