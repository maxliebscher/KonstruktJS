import test from 'node:test'
import assert from 'node:assert/strict'
import { buildStructure, createWalkSurface } from 'konstruktjs'
import { axis, checkSolids, instances, near, vec } from './river-geometry.js'

const river = { heightAt: (x, z) => -1 - .21 * x + .182 * Math.sin(z * 2.47 - x), waterAt: .2 }
const quay = (p, o, h = river) => buildStructure('quay', p, o, h)

test('dressed front, rear and mitre contacts close at inside and outside corners on different footings', () => {
  for (const z of [-8, 8]) {
    const path = [{ x: -9, z: 0 }, { x: 2, z: 0 }, { x: 2, z }]
    for (const detail of ['full', 'low']) {
      const m = quay(path, { detail, stairs: [0] })
      const q = m.plan.quay, [a, b] = q.sections
      for (const edge of ['front', 'back']) near(vec(a[edge][1]).distanceTo(b[edge][0]), 0)
      near(a.back[1].x, 2 + Math.sign(z) * q.width)
      near(a.back[1].z, -q.width)
      assert.notEqual(a.foundationY, b.foundationY)
      for (const { id, position: p, embed } of m.plan.footings) {
        near(p.y, river.heightAt(p.x, p.z))
        near(m.plan.parts.find(s => s.id === id).bounds.min.y, p.y - embed)
        assert.ok(embed > .45)
      }
      const walk = createWalkSurface(river)
      walk.add('q', m.plan)
      for (let k = 0; k <= 50; k++) {
        const p = vec(a.front[1]).lerp(a.back[1], k / 50)
        const hit = walk.sample(p.x, p.z, q.topY)
        assert.equal(hit.id, 'q')
        near(hit.floorY, q.topY)
      }
      // A section built separately on either survey end has the same
      // socket and cap elevation despite the depth change along the bed.
      const last = path.at(-1), next = quay([last, { x: 2, z: z * 2 }], { detail })
      near(vec(next.plan.connectors[0].position).distanceTo(m.plan.connectors[1].position), 0)
      near(vec(next.plan.connectors[0].direction).dot(m.plan.connectors[1].direction), -1)
      checkSolids(m)
      next.dispose()
      m.dispose()
    }
  }
})

test('fender pins clear a tight corner and crossing returns are refused', () => {
  const [a, b] = axis(10), turn = 130 * Math.PI / 180
  const m = quay([a, b, { x: b.x + 10 * Math.cos(turn), z: b.z + 10 * Math.sin(turn) }], {})
  const pins = m.plan.parts.filter(p => p.role === 'fender-pin')
  const s = Math.tan(turn / 2)
  for (const { to: p } of pins) assert.ok(Math.abs((p.x - b.x + p.z * s) * Math.cos(turn / 2)) > .0225)
  m.dispose()
  assert.throws(() => quay([a, b, { x: 5, z: 5 }, { x: -3, z: 5 }, { x: -3, z: -6 }], {}), /overlap/)
})

test('the walk descends to an exposed landing and the gauge strip stops at each step', () => {
  const full = quay(axis(14), { stairs: true }), low = quay(axis(14), { detail: 'low', stairs: true })
  const q = full.plan.quay, [stair] = q.stairs
  assert.deepEqual(q, low.plan.quay)
  assert.deepEqual(full.plan.surfaces, low.plan.surfaces)
  assert.deepEqual(full.plan.footings, low.plan.footings)
  const walk = createWalkSurface(river)
  walk.add('q', full.plan)
  let y = stair.top.y
  for (let i = 0; i < stair.count; i++) {
    const hit = walk.sample(stair.top.x + (i + .5) * stair.going, stair.top.z, y)
    assert.equal(hit.id, 'q')
    near(hit.floorY, y - stair.rise)
    y = hit.floorY
  }
  near(y, stair.foot.y)
  near(y, q.waterY + .115)
  assert.equal(q.wetBand.faces.length, stair.count + 2)
  let x = -7
  for (const { points: [a, b, c], normal } of q.wetBand.faces) {
    near(a.x, x)
    near(a.y, q.wetBand.bottomY)
    assert.ok(c.y > q.waterY && c.y <= q.wetBand.topY)
    near(normal.z, 1)
    x = b.x
  }
  near(x, 7)
  const parts = full.plan.parts
  for (const { position: p } of q.rings) {
    const bolt = parts.find(b => b.role === 'bolt-eye' && Math.abs(b.center.x - p.x) < 1e-6)
    near(bolt.center.z, p.z)
    near(bolt.center.y - p.y, .15 + .054 - (.034 + .026) / 2)
  }
  full.dispose()
  low.dispose()
})

test('quay placements transform wet faces, stair points, ring normals and courses', () => {
  const points = [{ x: 56009, z: -41000 }, { x: 56017.4, z: -40988.8 }]
  const site = { heightAt: () => 618, waterAt: 619 }
  instances('quay', points, { stairs: true }, site, (a, b, t) => {
    const q = a.quay, r = b.quay
    near(r.wetBand.topY, q.wetBand.topY + 17)
    near(r.sections[0].foundationY, q.sections[0].foundationY + 17)
    near(vec(q.rings[0].direction).transformDirection(t).distanceTo(r.rings[0].direction), 0)
    near(vec(q.stairs[0].foot).applyMatrix4(t).distanceTo(r.stairs[0].foot), 0)
    near(vec(q.wetBand.faces[0].points[2]).applyMatrix4(t).distanceTo(r.wetBand.faces[0].points[2]), 0)
  })
  const m = quay(points, { stairs: true, height: .85, width: 1.6 }, site)
  checkSolids(m)
  m.dispose()
  assert.throws(() => quay(axis(3), { stairs: true }), /longer/)
  assert.throws(() => quay(axis(12), { stairs: [1] }), /indices/)
  assert.throws(() => quay([...axis(12), { x: -3, z: 1 }], {}), /corner/)
})
