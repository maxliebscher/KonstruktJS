import test from 'node:test'
import assert from 'node:assert/strict'
import { FacadeMesh, Frame } from 'konstruktjs/facade'
import * as G from 'konstruktjs/gothic'
import { demoSheet, glassBay } from '../demo/glass.js'

const all = steps => { let r = steps.next(); while (!r.done) r = steps.next(); return r.value }
const at = (p, x, y) => { const k = (Math.floor(y * p.scale) * p.nx + Math.floor(x * p.scale)) * 4; return p.data[k] << 16 | p.data[k + 1] << 8 | p.data[k + 2] }
const box = (a, b, c, d) => [[a, b], [c, b], [c, d], [a, d]], T = G.TINCTURES, fresh = (s = 1) => new G.Painting(s, s, 100)

test('shapes cover what they enclose, cut holes and stay inside a clip', () => {
  const p = fresh().fill(box(.1, .1, .9, .9), 0x102030); assert.equal(at(p, .5, .5), 0x102030); assert.equal(at(p, .05, .5), 0xffffff)
  const q = fresh().fill([box(.1, .1, .9, .9), box(.3, .3, .7, .7)], 0); assert.equal(at(q, .5, .5), 0xffffff); assert.equal(at(q, .2, .5), 0)
  const r = fresh().clip(box(0, 0, .5, 1), c => c.fill(box(0, 0, 1, 1), 0)); assert.equal(at(r, .25, .5), 0); assert.equal(at(r, .75, .5), 0xffffff)
  const half = new G.Painting(1, 1, 1).fill(box(0, 0, .5, 1), 0); assert.ok(Math.abs(half.data[0] - 128) < 2)
  const folded = fresh().fill([[.1, .1], [.9, .1], [.9, .9], [.1, .9], [.1, .1], [.9, .1], [.9, .9], [.1, .9]], 0); assert.equal(at(folded, .5, .5), 0)
})
test('a coat of arms follows its blazon', () => {
  const p = fresh(); G.coat(p, { quarterly: ['gules', 'azure', 'vert', 'or'] }, [0, 0, 1, 1]); assert.deepEqual([[.2, .8], [.8, .8], [.2, .2], [.8, .2]].map(q => at(p, ...q)), [T.gules, T.azure, T.vert, T.or])
  const q = fresh(); G.coat(q, { field: 'sable', impaling: { field: 'or', charges: [['chief', 'gules']] } }, [0, 0, 1, 1]); assert.deepEqual([[.2, .5], [.8, .3], [.8, .9]].map(c => at(q, ...c)), [T.sable, T.or, T.gules])
  const r = fresh(); G.coat(r, ['paly', 'or', 'gules', 4], [0, 0, 1, 1]); assert.deepEqual([.1, .35, .6, .85].map(x => at(r, x, .5)), [T.or, T.gules, T.or, T.gules])
  for (const n of ['chief', 'fess', 'pale', 'bend', 'chevron', 'cross', 'saltirewise', 'bars', 'bordure', 'tressure', 'label', ...Object.keys(G.CHARGES)]) { const s = fresh(); G.coat(s, { field: 'argent', charges: [[n, 'gules']] }, [0, 0, 1, 1]); assert.ok(s.data.some((v, i) => i % 4 === 1 && v < 60), n + ' leaves no mark') }
  assert.throws(() => G.coat(fresh(), 'pink', [0, 0, 1, 1]), RangeError); assert.throws(() => G.coat(fresh(), { field: 'or', charges: [['unicorn', 'argent']] }, [0, 0, 1, 1]), RangeError); assert.throws(() => new G.Painting(0, 1, 9), RangeError)
})
test('pictures on a sheet do not touch and look the same at a quarter of the size', () => {
  const c = Object.values(demoSheet.cells); for (const a of c) { assert.ok(a.x >= 4 && a.y >= 4 && a.x + a.nx + 4 <= demoSheet.width && a.y + a.ny + 4 <= demoSheet.height); for (const b of c) if (a !== b) assert.ok(a.x + a.nx + 8 <= b.x || b.x + b.nx + 8 <= a.x || a.y + a.ny + 8 <= b.y || b.y + b.ny + 8 <= a.y) }
  const full = all(G.paintSheet(demoSheet)).image, small = all(G.paintSheet(demoSheet, { coarse: 4 })).image; assert.equal(small.width * 4, full.width)
  const mean = (image, k, q) => { let s = 0, n = 0; for (let j = q.y / k; j < (q.y + q.ny) / k; j++) for (let i = q.x / k; i < (q.x + q.nx) / k; i++) { s += image.data[(j * image.width + i) * 4]; n++ } return s / n }
  for (const q of c) assert.ok(Math.abs(mean(full, 1, q) - mean(small, 4, q)) < 6, q.name)
  assert.throws(() => all(G.paintSheet(demoSheet, { coarse: 3 })), RangeError); assert.throws(() => G.glassSheet({ a: { w: 99, h: 99, paint() {} } }), RangeError)
})
test('a picture painted in steps pauses the sheet at each of them and looks the same', () => {
  const dots = [[.25, 'gules'], [.75, 'azure']], draw = (p, [x, c]) => p.fill(box(x - .1, .4, x + .1, .6), c)
  const once = G.glassSheet({ a: { w: 1, h: 1, scale: 64, paint: p => { for (const d of dots) draw(p, d) } } }), steps = G.glassSheet({ a: { w: 1, h: 1, scale: 64, * paint(p) { for (const d of dots) { draw(p, d); yield } } } })
  assert.equal([...G.paintSheet(once)].length, 1); assert.equal([...G.paintSheet(steps)].length, 3); assert.deepEqual(all(G.paintSheet(steps)).image.data, all(G.paintSheet(once)).image.data)
})
test('a window reports its lights, and pictures fill them on the right side', () => {
  const f = new Frame([0, 0], [6, 0]), o = { s: 3, y: 1, w: 2, h: 4, head: 'pointed' }, grid = G.window(new FacadeMesh(), f, o, { lights: 2, transoms: [.4] })
  assert.equal(grid.lights.length, 4); assert.equal(grid.eyes.length, 1); for (const l of grid.lights) assert.ok(l.s0 > 2 && l.s1 < 4 && l.y0 > 1 && l.y1 < 5 && l.s1 > l.s0 && l.y1 > l.y0)
  for (const back of [false, true]) {
    const m = new FacadeMesh(), seen = []; G.glaze(m, f, grid, demoSheet, q => { if (q.eye === undefined) seen.push([q.col, q.row]); return q.col === 0 && q.row === 0 ? 'river' : null }, { back, zone: 'p' })
    const { position, normal, uv } = m.zones.get('p'); assert.equal(seen.length, 4); assert.equal(position.length, 18); assert.equal(Math.sign(normal[2]), back ? -1 : 1)
    const mid = position.filter((_, i) => i % 3 === 0).reduce((a, b) => a + b) / 6; assert.ok(back ? mid > 3 : mid < 3); const [u0, v0, u1, v1] = demoSheet.cells.river.uv; assert.ok(uv.every((t, i) => i % 2 ? t >= v0 && t <= v1 : t >= u0 && t <= u1))
  }
  assert.throws(() => G.glaze(new FacadeMesh(), f, grid, demoSheet, () => 'nothing'), RangeError); assert.ok(glassBay().zones.has('picture'))
})
