import test from 'node:test'
import assert from 'node:assert/strict'
import { axisLimits, buildStructure, createWalkSurface } from 'konstruktjs'
import { axis, checkSolids, instances, near, vec } from './river-geometry.js'

const river = { heightAt: (x, z) => -1.7 + .28 * Math.sin(2.4 * x + z * 3), waterAt: .14 }
const build = (o, p = axis(10), site = river) => buildStructure('landingStage', p, o, site)
const contains = ({ bounds: b }, p) => ['x', 'y', 'z'].every(k => b.min[k] <= p[k] + 1e-6 && b.max[k] >= p[k] - 1e-6)

test('each half-lap fits both braces and both ends land on driven posts below the cap', () => {
  const full = build({}), low = build({ detail: 'low' })
  assert.deepEqual(full.plan.landingStage, low.plan.landingStage)
  assert.deepEqual(full.plan.surfaces, low.plan.surfaces)
  assert.deepEqual(full.plan.footings, low.plan.footings)
  for (const m of [full, low]) {
    const s = m.plan.landingStage, members = new Map(m.plan.parts.map(p => [p.id, p]))
    for (const { id, foot, head, bedY, waterline } of s.piles) {
      near(bedY, river.heightAt(foot.x, foot.z))
      assert.ok(bedY - foot.y > 1.27)
      near(waterline.y, s.waterY)
      assert.ok(contains(members.get(id), head))
      assert.ok(m.plan.parts.some(p => p.role === 'stage-cap' && contains(p, head)))
    }
    for (const { piles, center, struts } of s.braces) {
      assert.equal(struts.length, 2)
      for (const { partIds, from, to } of struts) {
        assert.ok(contains(members.get(piles[0]), from) && contains(members.get(piles[1]), to))
        for (const p of [from, to, center])
          assert.ok(partIds.some(id => contains(members.get(id), p)))
        const lap = members.get(partIds[2]), { min, max } = lap.bounds
        near(Math.min(max.z - min.z, max.x - min.x), .077 / 2)
      }
    }
    checkSolids(m)
    m.dispose()
  }
})

test('the approach opens into a wider berth with continuous walk queries', () => {
  const m = build({ width: 4.4 }), s = m.plan.landingStage, walk = createWalkSurface(river)
  walk.add('stage', m.plan)
  const [a, b] = m.plan.connectors
  near(a.width, s.approachWidth)
  near(b.position.y, s.deckY)
  near(vec(s.berth[0]).distanceTo(s.berth[1]), 4.4)
  for (let x = -5; x < 5; x += .017)
    near(walk.sample(x, .41, s.deckY).floorY, s.deckY)
  for (const z of [-2.17, 2.17]) near(walk.sample(4.84, z, s.deckY).floorY, s.deckY)
  for (const p of s.moorings) {
    near(p.waterline.y, river.waterAt)
    assert.ok(p.position.y > s.deckY && p.top.y > p.position.y)
  }
  m.dispose()
})

test('landing sockets, brace ends, bed samples and moorings follow repeated placements', () => {
  assert.deepEqual(axisLimits('landingStage'), [5.4, 24])
  for (const [i, length] of axisLimits('landingStage').entries()) {
    const m = build({ width: i ? 5.4 : 3.6, freeboard: i ? .86 : 2.1 },
      [{x:92300,z:17000},{x:92300+length*.8,z:17000+length*.6}])
    checkSolids(m)
    m.dispose()
  }
  instances('landingStage', axis(10), {}, river, (p, q, t) => {
    const a = p.landingStage, b = q.landingStage
    near(b.piles[2].bedY, a.piles[2].bedY + 17)
    near(vec(a.braces[0].struts[1].to).applyMatrix4(t).distanceTo(b.braces[0].struts[1].to), 0)
    near(vec(a.moorings[1].waterline).applyMatrix4(t).distanceTo(b.moorings[1].waterline), 0)
  })
  assert.throws(() => build({ freeboard: .39 }), RangeError)
  assert.throws(() => build({}, axis(4)), RangeError)
})
