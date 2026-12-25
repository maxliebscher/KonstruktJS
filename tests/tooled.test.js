import test from 'node:test'
import assert from 'node:assert/strict'
import * as F from '../src/facade/index.js'

const luma = (m, size, i, j) => { const d = m.map.image.data, o = (j * size + i) * 4; return d[o] + d[o + 1] + d[o + 2] }
test('Tooled stone repeats in metres and is deterministic', () => {
  const a = F.createTooledStone({ size: 64 }), b = F.createTooledStone({ size: 64 }), c = F.createTooledStone({ size: 64, course: .4, length: 1 })
  assert.deepEqual(a.map.image.data, b.map.image.data); assert.equal(a.name, 'stone')
  assert.ok(Math.abs(a.map.repeat.x - 1 / 1.6) < 1e-9); assert.ok(Math.abs(c.map.repeat.x - 1 / 3) < 1e-9); assert.ok(Math.abs(c.map.repeat.y - 1 / 1.6) < 1e-9)
  assert.throws(() => F.createTooledStone({ strokes: 0 }), RangeError)
})
test('Courses draw a dark bed joint between the blocks, one stone has none', () => {
  const size = 512, row = (m, j) => { let s = 0; for (let i = 0; i < size; i++) s += luma(m, size, i, j); return s / size }
  const cut = F.createTooledStone({ size, course: .4 }), whole = F.createTooledStone({ size })
  assert.ok(row(cut, size / 4) < row(cut, size / 8) * .85); assert.ok(row(whole, size / 4) > row(whole, size / 8) * .95)
})
test('Every upright joint keeps its width, at the edge of the tile too', () => {
  const size = 512, course = .4, length = 1
  for (const seed of [1, 3, 8, 21]) { const m = F.createTooledStone({ size, course, length, seed })
    for (let r = 0; r < 4; r++) { const j = Math.round((r + .5) * size / 4), dark = Array.from({ length: size }, (_, i) => luma(m, size, i, j) < 385); assert.ok(dark.filter(Boolean).length * 3 / size < .06, 'joints of row ' + r + ' with seed ' + seed) } }
})
