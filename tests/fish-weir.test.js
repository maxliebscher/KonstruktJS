import test from 'node:test'
import assert from 'node:assert/strict'
import { axisLimits, buildStructure } from 'konstruktjs'
import { axis, checkSolids, instances, near, vec } from './river-geometry.js'

const river = { heightAt: (x, z) => -.52 + .046 * Math.cos(1.7 * x) + .067 * Math.sin(z + .245 * x), waterAt: 0 }
const build = (o, p = axis(7.6), site = river) => buildStructure('fishWeir', p, o, site)

test('the chutes converge into a single woven chamber with shared gate posts', () => {
  const full = build({}), low = build({ detail: 'low' })
  const a = full.plan.fishWeir, b = low.plan.fishWeir
  for (const key of ['waterY', 'highY', 'stakes', 'throat', 'chamber', 'downstream', 'clearWidth'])
    assert.deepEqual(a[key], b[key])
  assert.deepEqual(full.plan.footings, low.plan.footings)
  assert.ok(low.stats.triangles < full.stats.triangles / 8)
  for (const m of [full, low]) {
    const s = m.plan.fishWeir
    const [left, first, right, second, pound] = s.panels
    assert.equal(first.stakes[0], left.stakes.at(-1))
    assert.equal(second.stakes[0], right.stakes.at(-1))
    assert.equal(first.stakes[0], pound.stakes[0])
    assert.equal(second.stakes[0], pound.stakes.at(-1))
    assert.equal(new Set(s.panels.flatMap(p => p.stakes)).size, s.stakes.length)
    const ends = [first, second].map(p => s.stakes.find(q => q.id === p.stakes.at(-1)))
    near(vec(ends[0].waterline).distanceTo(ends[1].waterline) - ends[0].radius - ends[1].radius, s.clearWidth)
    near(vec(s.throat[0]).distanceTo(s.throat[1]), s.clearWidth)
    const ids = new Set(m.plan.parts.map(p => p.id))
    for (const panel of s.panels) {
      for (const row of panel.rows) {
        assert.ok(ids.has(row))
        const rod = m.plan.contacts.filter(c => c.member === row)
        assert.deepEqual(rod.map(c => c.support), panel.stakes)
        for (let k = 1; k < rod.length - 1; k++) {
          near(rod[k].gap, -.0015)
          if (k > 1) assert.equal(rod[k - 1].side, -rod[k].side)
        }
        assert.equal(rod[0].type, 'socket')
        assert.equal(rod.at(-1).type, 'socket')
        assert.ok(rod[0].gap < 0 && rod.at(-1).gap < 0)
      }
    }
    for (const post of s.stakes) {
      near(post.bedY, river.heightAt(post.foot.x, post.foot.z))
      assert.ok(post.bedY - post.foot.y > .45 && post.head.y > s.highY)
    }
    checkSolids(m)
    m.dispose()
  }
})

test('the throat, chamber and panel lines retain their coordinates on oblique plots and placements', () => {
  assert.deepEqual(axisLimits('fishWeir'), [3.6, 14])
  for (const [i, length] of axisLimits('fishWeir').entries()) {
    const p = [{x:72001,z:68100},{x:72001-length*.6,z:68100+length*.8}]
    const m = build({ spacing: i ? .33 : .55, height: i ? .82 : .22, throat: i ? .28 : .65 }, p,
      { waterAt: 864, heightAt: () => 863.39 })
    checkSolids(m)
    m.dispose()
  }
  instances('fishWeir', axis(7.6), {}, river, (p, q, t) => {
    const a = p.fishWeir, b = q.fishWeir
    near(b.highY, a.highY + 17)
    near(vec(a.downstream).transformDirection(t).distanceTo(b.downstream), 0)
    near(vec(a.panels[0].waterline[0]).applyMatrix4(t).distanceTo(b.panels[0].waterline[0]), 0)
    near(vec(a.throat[0]).applyMatrix4(t).distanceTo(b.throat[0]), 0)
  })
  assert.throws(() => build({}, axis(8), { heightAt: () => -3 }), /shallower/)
  assert.throws(() => build({ throat: .05 }), RangeError)
})
