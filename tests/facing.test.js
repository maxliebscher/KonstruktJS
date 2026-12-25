import { test } from 'node:test'
import assert from 'node:assert/strict'
import { StoneFacing, planeMap, roundMap } from '../src/castle/index.js'

const triangles = g => {
  const p = g.attributes.position.array, n = g.attributes.normal.array, out = []
  for (let i = 0; i < p.length; i += 9) {
    const u = [0, 1, 2].map(k => p[i + 3 + k] - p[i + k]), v = [0, 1, 2].map(k => p[i + 6 + k] - p[i + k])
    out.push({ at: [p[i], p[i + 1], p[i + 2]], face: [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], normal: [n[i], n[i + 1], n[i + 2]] })
  }
  return out
}

test('stones lie on a flat wall in both directions and face outwards', () => {
  for (const [a, b] of [[[0, 0], [5, 0]], [[5, 0], [0, 0]], [[0, 0], [2, 4]]]) {
    const map = planeMap(a, b), f = new StoneFacing(), N = map.normal()
    assert.equal(f.lay(map, { v: [0, 3], seed: 3 }), f.count)
    assert.ok(f.count > 60)
    const g = f.geometry()
    for (const key of ['position', 'normal', 'color']) assert.ok(g.attributes[key].array.every(Number.isFinite), key)
    assert.equal(g.attributes.position.count, f.count * 72)
    let folded = 0
    for (const [i, t] of triangles(g).entries()) {
      const out = t.face[0] * N[0] + t.face[2] * N[2]
      if (i % 3 === 2) assert.ok(out > 0, 'front ' + i) // every third triangle belongs to the front
      else if (out < -1e-7) folded++ // the sides stand almost upright, a few lean inwards
      assert.ok(t.normal[0] * N[0] + t.normal[2] * N[2] > 0)
      const o = (t.at[0] - a[0]) * N[0] + (t.at[2] - a[1]) * N[2]
      assert.ok(o > -.01 && o < .06)
    }
    assert.ok(folded < f.count * 24 * .03, folded + ' folded')
  }
})

test('stones follow a round tower', () => {
  const f = new StoneFacing()
  f.lay(roundMap([3, -2], 1.8), { v: [0, 2] })
  for (const [i, t] of triangles(f.geometry()).entries()) {
    const r = Math.hypot(t.at[0] - 3, t.at[2] + 2)
    assert.ok(r > 1.79 && r < 1.86)
    if (i % 3 === 2) assert.ok((t.at[0] - 3) * t.face[0] + (t.at[2] + 2) * t.face[2] > 0)
  }
})

test('openings and inside stay free', () => {
  const f = new StoneFacing(), hole = { u: 2, v: 1, w: 1, h: 1.2 }
  f.lay(planeMap([0, 0], [4, 0]), { v: [0, 3], openings: [hole], inside: (u, v) => v < 2.6 })
  const p = f.geometry().attributes.position.array
  for (let i = 0; i < p.length; i += 3) {
    assert.ok(!(p[i] > 1.53 && p[i] < 2.47 && p[i + 1] > 1.06 && p[i + 1] < 2.14), `${p[i]}, ${p[i + 1]}`)
    assert.ok(p[i + 1] < 2.65)
  }
})

test('the same seed repeats, another differs', () => {
  const make = seed => { const f = new StoneFacing(); f.lay(planeMap([0, 0], [3, 0]), { v: [0, 1], seed }); return f.position }
  assert.deepEqual(make(4), make(4)); assert.notDeepEqual(make(4), make(5))
})

test('rough courses rise and sink, but openings and inside stay free', () => {
  const hole = { u: 2, v: 1, w: 1, h: 1.2 }, build = rough => {
    const rows = [], f = new class extends StoneFacing { stone(map, u, v, ...rest) { rows.push(v); return super.stone(map, u, v, ...rest) } }()
    f.lay(planeMap([0, 0], [4, 0]), { v: [0, 3], openings: [hole], inside: (u, v) => v < 2.6, seed: 5, rough }); return { f, rows }
  }
  const straight = build(0), rough = build(1)
  assert.ok(rough.f.count > straight.f.count * 1.1)
  assert.equal(rough.f.count, rough.rows.length)
  assert.notDeepEqual(rough.rows, straight.rows)
  const map = planeMap([0, 0], [4, 0]), N = map.normal()
  for (const [i, t] of triangles(rough.f.geometry()).entries()) {
    const [x, y] = t.at
    assert.ok(!(x > 1.53 && x < 2.47 && y > 1.06 && y < 2.14), `${x}, ${y}`)
    assert.ok(y > -.05 && y < 2.65, String(y))
    if (i % 3 === 2) assert.ok(t.face[0] * N[0] + t.face[2] * N[2] > 0, 'front ' + i)
  }
  assert.deepEqual(build(1).f.position, rough.f.position)
})

test('invalid sizes are refused', () => {
  const f = new StoneFacing(), map = planeMap([0, 0], [3, 0])
  for (const o of [{}, { v: [0, NaN] }, { v: [0, 1], course: [0, 1] }, { v: [0, 1], length: [2, 1] }, { v: [0, 1], fill: [.5, 1.5] }, { v: [0, 1], keep: 2 }, { v: [0, 1], rough: 2 }, { v: [0, 1], rough: NaN }, { v: [0, 1], colors: [] }])
    assert.throws(() => f.lay(map, o), RangeError, JSON.stringify(o))
  assert.equal(f.count, 0)
})
