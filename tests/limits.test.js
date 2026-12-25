import test from 'node:test'
import assert from 'node:assert/strict'
import { createFacadeFinishes, createTooledStone, FacadeMesh, Frame, quoins, tileSteps } from '../src/facade/index.js'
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

