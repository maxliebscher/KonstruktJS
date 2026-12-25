import test from 'node:test'
import assert from 'node:assert/strict'
import { createFacadeFinishes, createTooledStone, FacadeMesh, Frame, openingOutline, quoins, tileSteps, windowLights } from '../src/facade/index.js'
import { masonry } from '../src/castle/index.js'
import { plasterAge } from '../src/plaster/index.js'
import { waterFall } from '../src/waterwheel/index.js'

test('texture dimensions are checked before allocating maps', () => {
  for (const size of [0, -1, NaN, Infinity, 1e12, '64', 8.5]) {
    for (const make of [createFacadeFinishes, createTooledStone, masonry, plasterAge])
      assert.throws(() => make({ size }), { name: 'RangeError', message: /size/ })
    assert.throws(() => tileSteps(size, 1, 1, () => []).next(), /size/)
  }
})

test('bad spacing and segment counts cannot start a mesh', () => {
  const mesh = new FacadeMesh(), frame = new Frame([0, 0], [1, 0])
  for (const n of [0, -1, NaN, Infinity, 1e12, '1']) {
    assert.throws(() => quoins(mesh, frame, 0, 0, 3, { pitch: n }), /pitch/)
    assert.throws(() => waterFall(mesh, [0, 2, 0], [1, 0], { steps: n }), /steps/)
  }
  assert.equal(mesh.triangles, 0)
})


test('a segment head as high as half its span stays finite', () => {
  // The scaled rise lands a rounding step beside w / 2, where asin would leave its domain.
  for (let i = 1; i < 400; i++) {
    const w = i * .013, wide = w + .54
    const line = openingOutline({ s: 0, y: 0, w: wide, h: 4, head: 'segment', rise: w * .5 * wide / w })
    assert.ok(line.flat().every(Number.isFinite), `width ${wide}`)
  }
})

test('glazing bars may be spaced by a fraction', () => {
  const mesh = new FacadeMesh(), frame = new Frame([0, 0], [4, 0]), o = { s: 2, y: 0, w: 2, h: 3 }
  windowLights(mesh, frame, o, { cols: 2, rows: [.7], bars: .7 })
  assert.ok(mesh.triangles > 0)
  assert.throws(() => windowLights(mesh, frame, o, { bars: Infinity }), /bars/)
})
