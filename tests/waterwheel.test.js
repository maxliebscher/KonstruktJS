import assert from 'node:assert/strict'
import test from 'node:test'
import { Box3, Vector3 } from 'three'
import { FacadeMesh } from '../src/facade/index.js'
import { createPumpingWheel, launder, overshotWheel, waterFall } from '../src/waterwheel/index.js'

const box = m => { const b = new Box3(); for (const z of m.zones.values()) { assert.ok(z.position.every(Number.isFinite) && z.normal.every(Number.isFinite)); b.union(new Box3().setFromArray(z.position)) } return b }
test('the wheel has its size and turns freely between the piers', () => {
  const m = new FacadeMesh(), { end } = overshotWheel(m, { radius: 3, width: 1.4 }), b = box(m); for (const v of [b.max.y, b.max.z, -b.min.y, -b.min.z]) assert.ok(v > 2.9 && v < 3.08, 'reach ' + v); assert.ok(end > .8)
  const w = createPumpingWheel({ radius: 3, width: 1.4 }); w.set(.3); const piers = new Box3().setFromObject(w.group.getObjectByName('piers').children.find(o => o.name === 'stone')); assert.ok(piers.min.y < -3)
})
test('rod and beam keep their length through a whole turn', () => {
  const w = createPumpingWheel({ radius: 2, crank: .3 }), link = w.group.getObjectByName('connecting-rod'), beam = w.beam; let low = 9, high = -9, length
  for (let i = 0; i < 48; i++) {
    w.set(i / 48 * 2 * Math.PI); w.group.updateMatrixWorld(true); const size = new Box3().setFromBufferAttribute(link.children[0].geometry.attributes.position).max.y, top = link.localToWorld(new Vector3(0, size, 0)), end = beam.localToWorld(new Vector3(0, 0, -Math.max(1.5, 1.2)))
    assert.ok(top.distanceTo(end) < 1e-3, 'rod leaves the beam by ' + top.distanceTo(end)); assert.ok(Math.abs(Math.hypot(link.position.y, link.position.z) - .3) < 1e-9); low = Math.min(low, beam.rotation.x); high = Math.max(high, beam.rotation.x); length ??= size
  }
  assert.ok(high - low > .3 && high - low < .8, 'the beam rocks')
})
test('the trough stands on the ground and the water falls to its mark', () => {
  const m = new FacadeMesh(); launder(m, [[0, 4, -9], [0, 3.8, 0]], { ground: (x, z) => z > -4 ? 0 : 3.9, width: .6 }); const b = box(m); assert.ok(b.min.y < 0 && b.min.y > -.5 && b.max.y < 4.6)
  const f = new FacadeMesh(); waterFall(f, [0, 4, 0], [0, 1], { to: 1, speed: 1 }); const c = box(f); assert.ok(Math.abs(c.min.y - 1) < .06 && c.max.z > .6)
  assert.throws(() => waterFall(f, [0, 1, 0], [0, 1], { to: 2 }), RangeError); assert.throws(() => launder(f, [[0, 0, 0]]), RangeError); assert.throws(() => overshotWheel(f, { radius: 40 }), RangeError)
})
test('without a pump only wheel and piers remain', () => { const w = createPumpingWheel({ pump: false }); assert.equal(w.group.children.length, 2); assert.equal(w.set(1).wheel.rotation.x, 1) })
