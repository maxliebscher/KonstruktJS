import test from 'node:test'
import assert from 'node:assert/strict'
import { axisLimits, buildStructure } from 'konstruktjs'
import { axis, checkSolids, instances, near, vec } from './river-geometry.js'

const river = { heightAt: (x, z) => -1.02 - x * .12 + .19 * Math.cos(1.7 * x + z), waterAt: .07 }
const build = (o, p = axis(9.2), h = river) => buildStructure('weir', p, o, h)

test('stop logs stack from individual buried sills to the same crest, bearing on both guide cheeks', () => {
  const full = build({}), low = build({ detail: 'low' })
  assert.deepEqual(full.plan.footings, low.plan.footings)
  assert.deepEqual(full.plan.weir.posts, low.plan.weir.posts)
  assert.deepEqual(full.plan.waterline, low.plan.waterline)
  for (const m of [full, low]) {
    const { weir: w, waterline, parts } = m.plan, byId = new Map(parts.map(p => [p.id, p]))
    assert.ok(new Set(w.bays.map(b => b.count)).size > 1)
    assert.equal(w.posts.length, w.bays.length + 1)
    assert.ok(waterline.every(p => p.y === w.waterY))
    for (const [i, b] of w.bays.entries()) {
      const [a, end] = w.posts.slice(i, i + 2).map(p => p.upright)
      let y = b.sill[0].y, rows = 0
      for (let j = 0; j <= 48; j++)
        assert.ok(y < river.heightAt(a.foot.x + (end.foot.x - a.foot.x) * j / 48, 0))
      near(b.crest[0].y, w.crestY)
      for (const id of b.partIds) {
        const part = byId.get(id)
        near(part.bounds.min.y, y)
        near(part.from.x, a.foot.x + a.width / 2)
        near(part.to.x, end.foot.x - end.width / 2)
        near(part.bounds.max.z, a.width / 2)
        y = part.bounds.max.y
        rows += part.count
      }
      near(y, w.crestY)
      assert.equal(rows, b.count)
      assert.equal(b.liftingEyes.length, 2)
      for (const eye of b.liftingEyes) assert.ok(byId.get(eye.id).bounds.min.y > y)
    }
    for (const row of w.posts) {
      const p = byId.get(row.brace.id)
      near(p.bounds.min.z, row.brace.from.z)
      near(p.bounds.max.z, row.rear.head.z - row.rear.width / 2)
      const guide = parts.find(p => p.post === row.upright.id && p.from.z > 0)
      near(guide.bounds.max.z, row.brace.from.z)
      near(guide.bounds.min.z, row.upright.width / 2)
    }
    checkSolids(m)
    m.dispose()
  }
})

test('the sill, lifting points and rakers share the frame at remote origins and in instances', () => {
  assert.deepEqual(axisLimits('weir'), [2.4, 36])
  for (const [i, length] of axisLimits('weir').entries()) {
    const p = [{x:72001,z:68100},{x:72001-length*.6,z:68100+length*.8}]
    const m = build({ bay: 1.6, rise: i ? 1.4 : .26 }, p, { waterAt: -701, heightAt: () => -702 })
    checkSolids(m)
    m.dispose()
  }
  instances('weir', axis(9.2), {}, river, (p, q, t) => {
    const a = p.weir, b = q.weir
    near(b.crestY, a.crestY + 17)
    near(vec(a.downstream).transformDirection(t).distanceTo(b.downstream), 0)
    near(vec(a.bays[0].liftingEyes[0].position).applyMatrix4(t).distanceTo(b.bays[0].liftingEyes[0].position), 0)
    near(vec(a.posts[1].brace.to).applyMatrix4(t).distanceTo(b.posts[1].brace.to), 0)
  })
  assert.throws(() => build({}, axis(8), { heightAt: () => -12 }), /shallower/)
  assert.throws(() => build({ rise: -.4 }), RangeError)
})
