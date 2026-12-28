import { test } from 'node:test'
import assert from 'node:assert/strict'
import { AshlarFacing, courseLevels, masonMarks, planeMap, roundMap, tooled } from '../src/castle/index.js'

const triangles = g => { const p = g.attributes.position.array, i = g.index.array, out = []; for (let k = 0; k < i.length; k += 3) { const [a, b, c] = [0, 1, 2].map(q => [0, 1, 2].map(m => p[i[k + q] * 3 + m])), u = b.map((v, m) => v - a[m]), v = c.map((w, m) => w - a[m]); out.push({ a, b, c, n: [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]] }) } return out }
/** Area seen from the front of a wall along +x. */
const seen = (f, A, B) => { const N = planeMap(A, B).normal(); return triangles(f.geometry()).reduce((s, t) => s + (t.n[0] * N[0] + t.n[2] * N[2]) / 2, 0) }

test('courses fill the height, repeat with the seed and stay within the range', () => {
  const c = courseLevels(0, 10, { seed: 4 })
  assert.deepEqual(c, courseLevels(0, 10, { seed: 4 })); assert.equal(c[0], 0); assert.equal(c.at(-1), 10)
  for (let i = 1; i < c.length; i++) assert.ok(c[i] - c[i - 1] > .24 && c[i] - c[i - 1] < .4)
  assert.throws(() => courseLevels(2, 1), RangeError); assert.throws(() => courseLevels(0, 1, { height: [.4, .2] }), RangeError)
})
test('blocks cover a wall between narrow joints, without overlap, in both directions', () => {
  for (const [A, B] of [[[0, 0], [6, 0]], [[6, 0], [0, 0]], [[0, 0], [3, 5]]]) {
    const f = new AshlarFacing(), map = planeMap(A, B); assert.equal(f.lay(map, { v: [0, 4], seed: 2 }), f.count)
    const part = seen(f, A, B) / (map.length * 4); assert.ok(part > .93 && part < .99, 'covered ' + part)
    const g = f.geometry(); for (const k in g.attributes) assert.ok(g.attributes[k].array.every(Number.isFinite), k)
    const N = map.normal(); assert.ok(triangles(g).every(t => t.n[0] * N[0] + t.n[2] * N[2] > -1e-6), 'every face looks out')
  }
})
test('openings stay free and are framed', () => {
  const hole = { u: 3, v: 1, w: 1.2, h: 2 }
  for (const head of ['flat', 'round', 'pointed']) {
    const f = new AshlarFacing(); f.lay(planeMap([0, 0], [6, 0]), { v: [0, 5], openings: [{ ...hole, head }], seed: 5 })
    for (const t of triangles(f.geometry())) { const x = (t.a[0] + t.b[0] + t.c[0]) / 3, y = (t.a[1] + t.b[1] + t.c[1]) / 3; assert.ok(!(Math.abs(x - 3) < .57 && y > 1.03 && y < 1.9), `${head} ${x} ${y}`) }
    const rise = head === 'round' ? .6 : 1.2 * .86, R = (rise * rise + .36) / 1.2, c = .6 - R, t = Math.acos(-c / R), arch = head === 'flat' ? 0 : 1.2 * rise - (R * R * t + c * rise) // spandrels of the head
    const part = seen(f, [0, 0], [6, 0]) / (30 - 2.4 + arch); assert.ok(part > .9 && part < 1, `${head} ${part}`)
  }
})
test('a round wall closes and its stones follow the curve', () => {
  const f = new AshlarFacing(), map = roundMap([2, 1], 3); f.lay(map, { v: [0, 3], closed: true, seed: 6 })
  const p = f.geometry().attributes.position.array; for (let i = 0; i < p.length; i += 3) { const r = Math.hypot(p[i] - 2, p[i + 2] - 1); assert.ok(r > 2.97 && r < 3.03) }
})
test('single stones, voussoirs, marks', () => {
  const f = new AshlarFacing(), map = planeMap([0, 0], [4, 0]); f.block(map, 1, 2, 0, .5, { d: -.1, back: .4, solid: true }); assert.equal(f.count, 1)
  let v = 0; for (const t of triangles(f.geometry())) v += (t.a[0] * (t.b[1] * t.c[2] - t.b[2] * t.c[1]) - t.a[1] * (t.b[0] * t.c[2] - t.b[2] * t.c[0]) + t.a[2] * (t.b[0] * t.c[1] - t.b[1] * t.c[0])) / 6
  assert.ok(Math.abs(v - .25) < .01, 'closed volume ' + v)
  assert.equal(new AshlarFacing().voussoirs(map, { u: 2, v: 0, w: 1.2, h: 2, head: 'round' }) % 2, 0)
  const plain = new AshlarFacing(), cut = new AshlarFacing(); plain.lay(map, { v: [0, 3], seed: 3 }); cut.lay(map, { v: [0, 3], seed: 3, marks: 1, signs: ['heart'] })
  assert.ok(cut.geometry().index.count > plain.geometry().index.count); assert.ok(masonMarks.includes('heart'))
  assert.throws(() => cut.lay(map, { v: [0, 1], signs: ['x'] }), RangeError); assert.throws(() => cut.lay(map, { v: [1, 0] }), RangeError)
})
test('tooled stone is a tile', () => { const t = tooled({ size: 64 }); assert.ok(t.map && t.normalMap) })

test('front index shares the full vertices and excludes bevels, backs and returns', () => {
  const wall = new AshlarFacing(), map = planeMap([0, 0], [3, 0])
  wall.block(map, 0, .6, 0, .3, { solid: true })
  const first = wall.frontIndex()
  const block = wall.geometry().index.array
  assert.deepEqual(first, block.slice(0, 6))
  wall.polygon(map, [[1, 0], [1.5, 0], [1, .3]])
  assert.equal(first.length, 6)
  const indices = wall.frontIndex()
  assert.equal(indices.length, 9)
  const g = wall.geometry()
  assert.ok(indices.every(i => i < g.attributes.position.count))
  assert.deepEqual(indices.slice(6), g.index.array.slice(block.length, block.length + 3))
})
